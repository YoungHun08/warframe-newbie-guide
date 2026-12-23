import { esc, left } from "@web/lib/format";
// 메인 창: 주기적으로 월드 상태를 조회하고, 설정에 맞으면 알림을 보낸다.
// 창을 닫아도(트레이로 숨겨도) 이 스크립트는 계속 돌아간다.

import { fetch } from "@tauri-apps/plugin-http";
import { load, type Store } from "@tauri-apps/plugin-store";
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { register, unregisterAll } from "@tauri-apps/plugin-global-shortcut";
import { enable as enableAutostart, disable as disableAutostart, isEnabled as autostartEnabled } from "@tauri-apps/plugin-autostart";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";

import { showGuide } from "./guide";
import { startUpdates } from "./update";
import { singleFlight } from "./lib/single-flight";
import { deliverNew, evaluate, matches, type AlertNotice } from "./lib/rules";
import { DEFAULT_SETTINGS, joinWatch, mergeSettings, MISSION_CHOICES, splitWatch, WATCH_CHOICES, type CycleWorld, type Settings } from "./lib/settings";
import { fromOfficial, OFFICIAL_URL } from "@web/lib/official";
import { fetchLatest, source, tennoTools, warframeStat } from "@web/lib/sources";
import { dataAge, isOver, rewardNames, type WorldState } from "@web/lib/worldstate";
import { itemKo, missionKo, stateKo, tierKo, TIERS, WORLD_KO } from "@web/lib/names";

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

let store: Store;
let settings: Settings = structuredClone(DEFAULT_SETTINGS);
let sent: Record<string, number> = {};
let log: { at: number; title: string; body: string }[] = [];
let timer: number | undefined;
let lastState: WorldState | undefined;

// ---------- 유틸 ----------

const timeFmt = new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });

// ---------- 알림 ----------

/** 맥·윈도우 앱이면 true. 플러그인 대신 직접 만든 명령으로 알림을 보낸다 (src-tauri/src/native_notify.rs). */
let nativeNotify = false;
/** 알림 허용 창에 답하기를 기다리는 중 */
let asking = false;

/** 알림을 보내도 되는지 확인하고, 꺼져 있으면 화면에 알려 준다. */
async function ensurePermission(): Promise<boolean> {
  const ok = await askPermission();
  $("#perm").hidden = ok;
  return ok;
}

async function askPermission(): Promise<boolean> {
  // 알림 플러그인은 데스크톱에서 항상 '허용됨'이라고 답하므로 운영체제에 직접 물어본다.
  const os = await invoke<"granted" | "denied" | "default" | "unknown">("notification_permission");
  nativeNotify = os !== "unknown";
  if (os === "default" && !asking) {
    // 답을 기다리는 동안에도 화면과 조회는 계속 돌아가야 해서 여기서 기다리지 않는다.
    asking = true;
    void invoke<boolean>("request_notification_permission")
      .then(async (ok) => {
        if (ok && (await ensurePermission())) await announce();
      })
      .catch((e) => console.warn("permission", e))
      .finally(() => (asking = false));
  }
  if (nativeNotify) return os === "granted";
  if (await isPermissionGranted()) return true;
  return (await requestPermission()) === "granted";
}

/** 알림을 보내고 기록에 남긴다. 권한이 없으면 보내지 않고 false. */
async function notify(n: Pick<AlertNotice, "title" | "body">, allowed?: boolean): Promise<boolean> {
  if (!(allowed ?? (await ensurePermission()))) return false;
  if (nativeNotify) await invoke("send_native_notification", { title: n.title, body: n.body });
  else sendNotification({ title: n.title, body: n.body });
  log.unshift({ at: Date.now(), title: n.title, body: n.body });
  log = log.slice(0, 30);
  try {
    await store.set("log", log);
  } catch (e) {
    // 알림은 이미 보냈다. 기록 저장 실패 때문에 같은 알림을 다시 보내지 않게 한다.
    console.warn("log", e);
  }
  return true;
}

// ---------- 조회 ----------

/** 게임사가 공개하는 정보를 먼저 쓰고, 안 되면 커뮤니티 서비스에서 받는다. */
const SOURCES = [source(OFFICIAL_URL, fromOfficial, { "User-Agent": "wf-newbie-alert/0.1 (desktop app)" }), tennoTools, warframeStat];

/** 마지막으로 받은 정보에서 지금 보낼 알림을 찾아 보낸다. 조회와 시계가 함께 부르므로 겹쳐 돌지 않게 한다. */
const announce = singleFlight(async () => {
  const now = Date.now();
  if (!lastState || !evaluate(lastState, settings, now).some((n) => !(sent[n.id] > now))) return;
  const allowed = await ensurePermission();
  if (!allowed) return;
  // 실제로 보낸 알림만 '보냄'으로 기록된다.
  sent = await deliverNew(evaluate(lastState, settings, now), sent, now, (n) => notify(n, allowed));
  renderLog();
  try {
    await store.set("sent", sent);
    await store.save();
  } catch (e) {
    console.warn("sent", e);
  }
});

let lastTry = 0;
const poll = singleFlight(async () => {
  const err = $("#error");
  lastTry = Date.now();
  try {
    const ws = await fetchLatest(fetch, SOURCES);
    $("#last-check").textContent = `마지막 조회: ${timeFmt.format(new Date())} · ${settings.pollMinutes}분마다 자동 조회`;
    render(ws);
    lastState = ws;
    err.hidden = true;
    await ensurePermission();
    await announce();
  } catch (e) {
    err.textContent = `조회에 실패했어요. 인터넷 연결을 확인하거나 잠시 뒤 다시 시도해 주세요. (${e instanceof Error ? e.message : e})`;
    err.hidden = false;
  }
});

function schedule() {
  if (timer) clearInterval(timer);
  timer = window.setInterval(poll, settings.pollMinutes * 60_000);
}

const TICK = 30_000;
let lastTick = Date.now();
/**
 * 30초마다: 남은 시간을 다시 그리고, 조회 간격과 상관없이 제때 알린다.
 * 컴퓨터가 잠들었다 깼거나 낮밤이 바뀌어 새 정보가 필요하면 바로 조회한다.
 */
function tick() {
  const now = Date.now();
  const slept = now - lastTick > 3 * TICK;
  lastTick = now;
  const ws = lastState;
  if (ws) {
    render(ws);
    void announce();
  }
  const turned = !!ws && [ws.cetusCycle, ws.vallisCycle, ws.cambionCycle].some((c) => c && isOver(c.expiry, now));
  if (slept || (turned && now - lastTry > 2 * 60_000)) void poll();
}

// ---------- 화면 그리기 ----------

function li(html: string, cls = "") {
  return `<li class="${cls}">${html}</li>`;
}

const isWatched = (name: string) => matches(name, settings.watchItems);

function rewardHtml(names: string[]) {
  if (!names.length) return '<span class="muted">보상 없음</span>';
  return names.map((n) => `<span class="${isWatched(n) ? "hit" : ""}">${esc(itemKo(n))}</span>`).join(", ");
}

function render(ws: WorldState) {
  const age = dataAge(ws);
  $("#stale").hidden = !age?.stale;
  if (age?.stale) $("#stale").textContent = `정보를 주는 서버가 늦어지고 있어요. ${age.minutes}분 전 정보라서 지금 게임과 다르고, 알림이 늦거나 빠질 수 있어요.`;

  const vt = ws.voidTrader;
  if (!vt || isOver(vt.expiry)) {
    $("#baro").innerHTML = `<p class="muted">새 방문 정보를 기다리는 중이에요.</p>`;
  } else {
    const here = Date.now() >= Date.parse(vt.activation);
    $("#baro").innerHTML = here
      ? `<p class="hit">지금 <b>${esc(vt.location)}</b>에 있어요!</p><p class="muted">${left(vt.expiry)} 뒤 떠나요.</p>`
      : `<p>${left(vt.activation)} 뒤 도착</p><p class="muted">${timeFmt.format(new Date(vt.activation))} · ${esc(vt.location)}</p>`;
  }

  const cycles: [CycleWorld, WorldState["cetusCycle"]][] = [
    ["cetus", ws.cetusCycle],
    ["vallis", ws.vallisCycle],
    ["cambion", ws.cambionCycle],
  ];
  $("#cycles").innerHTML = cycles
    .filter(([, c]) => c)
    .map(([w, c]) =>
      li(`<b>${WORLD_KO[w]}</b>: ${isOver(c!.expiry) ? '<span class="muted">새 정보를 기다리는 중</span>' : `지금 ${esc(stateKo(c!.state))} · ${left(c!.expiry)} 남음`}`),
    )
    .join("");

  const invs = ws.invasions.filter((i) => !i.completed);
  $("#invasions").innerHTML =
    invs
      .map((i) => {
        const names = [...rewardNames(i.attacker.reward), ...rewardNames(i.defender.reward)];
        return li(`<b>${esc(i.node)}</b> ${esc(i.desc)} — ${rewardHtml(names)}`, names.some(isWatched) ? "watched" : "");
      })
      .join("") || li("진행 중인 침공이 없어요.", "muted");

  const alerts = ws.alerts.filter((a) => Date.parse(a.expiry) > Date.now());
  $("#alerts").innerHTML =
    alerts
      .map((a) =>
        li(`<b>${esc(a.mission.node)}</b> ${esc(missionKo(a.mission.type))} — ${rewardHtml(rewardNames(a.mission.reward))} <span class="muted">(${left(a.expiry)})</span>`),
      )
      .join("") || li("지금 알럿이 없어요.", "muted");

  const f = settings.fissures;
  const fis = ws.fissures.filter(
    (x) =>
      Date.parse(x.expiry) > Date.now() &&
      (!x.isHard || f.steelPath) &&
      (!x.isStorm || f.storms) &&
      (!f.tiers.length || f.tiers.includes(x.tier)) &&
      (!f.missionTypes.length || f.missionTypes.includes(x.missionType)),
  );
  $("#fissures").innerHTML =
    fis
      .map((x) => li(`${esc(tierKo(x.tier))} ${esc(missionKo(x.missionType))} — ${esc(x.node)}${x.isHard ? " (강철의 길)" : ""} <span class="muted">(${left(x.expiry)})</span>`))
      .join("") || li("조건에 맞는 균열이 없어요.", "muted");

  renderLog();
}

function renderLog() {
  $("#log").innerHTML =
    log.map((l) => li(`<span class="muted">${timeFmt.format(new Date(l.at))}</span> <b>${esc(l.title)}</b> ${esc(l.body)}`)).join("") ||
    li("아직 보낸 알림이 없어요.", "muted");
}

// ---------- 설정 폼 ----------

function fillForm(s: Settings) {
  const f = $<HTMLFormElement>("#settings-form");
  const el = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
  el("pollMinutes").value = String(s.pollMinutes);
  el("autostart").checked = s.autostart;
  el("priceShortcut").value = s.priceShortcut;
  el("invasions").checked = s.invasions;
  el("alerts").checked = s.alerts;
  fillWatch(s.watchItems);
  el("baro").checked = s.baro;
  el("baroLeadMinutes").value = String(s.baroLeadMinutes);
  for (const w of ["cetus", "vallis", "cambion"] as CycleWorld[]) el(`cycle-${w}`).value = s.cycles[w];
  el("cycleLeadMinutes").value = String(s.cycleLeadMinutes);
  el("fis-enabled").checked = s.fissures.enabled;
  // 목록에 없는 종류를 예전에 직접 적어 뒀으면 그것도 보여 준다.
  $("#mission-checks").innerHTML = [...new Set([...MISSION_CHOICES, ...s.fissures.missionTypes])]
    .map((t) => check("mission", t, missionKo(t), s.fissures.missionTypes.includes(t)))
    .join("");
  el("fis-steel").checked = s.fissures.steelPath;
  el("fis-storms").checked = s.fissures.storms;
  $("#tier-checks").innerHTML = TIERS.map((t) => check("tier", t, tierKo(t), s.fissures.tiers.includes(t))).join("");
}

const check = (name: string, value: string, text: string, on: boolean) =>
  `<label class="check"><input type="checkbox" name="${name}" value="${esc(value)}" ${on ? "checked" : ""}/> ${esc(text)}</label>`;

function fillWatch(words: string[]) {
  const { picked, extra } = splitWatch(words);
  $("#watch-checks").innerHTML = WATCH_CHOICES.map(([en, ko]) => check("watch", en, ko, picked.includes(en))).join("");
  $<HTMLTextAreaElement>("#watch-extra").value = extra.join("\n");
}

function readForm(): Settings {
  const f = $<HTMLFormElement>("#settings-form");
  const el = (n: string) => f.elements.namedItem(n) as HTMLInputElement;
  const num = (n: string, d: number) => (Number.isFinite(+el(n).value) ? +el(n).value : d);
  const checked = (name: string) => [...f.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`)].map((x) => x.value);
  return mergeSettings({
    pollMinutes: num("pollMinutes", DEFAULT_SETTINGS.pollMinutes),
    autostart: el("autostart").checked,
    priceShortcut: el("priceShortcut").value.trim() || DEFAULT_SETTINGS.priceShortcut,
    invasions: el("invasions").checked,
    alerts: el("alerts").checked,
    watchItems: joinWatch(checked("watch"), $<HTMLTextAreaElement>("#watch-extra").value),
    baro: el("baro").checked,
    baroLeadMinutes: num("baroLeadMinutes", 60),
    cycles: { cetus: el("cycle-cetus").value, vallis: el("cycle-vallis").value, cambion: el("cycle-cambion").value },
    cycleLeadMinutes: num("cycleLeadMinutes", 5),
    fissures: {
      enabled: el("fis-enabled").checked,
      tiers: checked("tier"),
      missionTypes: checked("mission"),
      steelPath: el("fis-steel").checked,
      storms: el("fis-storms").checked,
    },
  });
}

/** 지금 실제로 등록돼 있는 단축키 */
let shortcut = "";
const bindShortcut = async (keys: string) => {
  await unregisterAll();
  shortcut = "";
  await register(keys, (ev) => {
    if (ev.state === "Pressed") void showPrice();
  });
  shortcut = keys;
};

/** 자동 실행과 단축키를 컴퓨터에 적용하고, 안 된 것이 있으면 그 설명을 돌려준다. */
async function applySystemSettings(): Promise<string[]> {
  const failed: string[] = [];
  try {
    if (settings.autostart !== (await autostartEnabled())) await (settings.autostart ? enableAutostart() : disableAutostart());
    if (settings.autostart !== (await autostartEnabled())) throw new Error("적용되지 않음");
  } catch (e) {
    console.warn("autostart", e);
    failed.push(`자동 실행을 ${settings.autostart ? "켜지" : "끄지"} 못했어요.`);
  }
  if (settings.priceShortcut !== shortcut) {
    const before = shortcut;
    try {
      await bindShortcut(settings.priceShortcut);
    } catch (e) {
      console.warn("shortcut", e);
      const back = !!before && (await bindShortcut(before).then(() => true, () => false));
      failed.push(`단축키 ${settings.priceShortcut}를 쓸 수 없어요. 잘못 적었거나 다른 프로그램이 쓰고 있을 수 있어요.${back ? ` 지금은 ${before}를 그대로 써요.` : ""}`);
    }
  }
  return failed;
}

function showSaved(text: string, failed: string[] = []) {
  const el = $("#saved");
  el.textContent = [text, ...failed].filter(Boolean).join(" ");
  el.className = failed.length ? "error" : "muted";
}

async function showPrice() {
  const w = await WebviewWindow.getByLabel("price");
  if (!w) return;
  await w.unminimize();
  await w.show();
  await w.setFocus();
}

// ---------- 시작 ----------

async function init() {
  store = await load("settings.json", { autoSave: false, defaults: {} });
  settings = mergeSettings((await store.get<Partial<Settings>>("settings")) ?? null);
  sent = (await store.get<Record<string, number>>("sent")) ?? {};
  log = (await store.get<typeof log>("log")) ?? [];

  document.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((x) => {
        x.classList.toggle("active", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      });
      document.querySelectorAll<HTMLElement>(".tab-panel").forEach((p) => (p.hidden = p.id !== `tab-${b.dataset.tab}`));
      const guide = b.dataset.tab === "guide";
      document.body.classList.toggle("guide-open", guide);
      if (guide) showGuide($<HTMLIFrameElement>("#guide"));
    }),
  );
  $("#refresh").addEventListener("click", () => void poll());
  $("#open-price").addEventListener("click", () => void showPrice());
  $("#preset").addEventListener("click", () => {
    fillWatch(DEFAULT_SETTINGS.watchItems);
    showSaved("추천 목록을 골랐어요. 저장을 눌러야 적용돼요.");
  });
  $("#test-notify").addEventListener("click", async () => {
    const ok = await notify({ title: "테스트 알림", body: "알림이 잘 보이면 설정 완료예요." }).catch((e) => {
      console.warn("test notify", e);
      return undefined;
    });
    if (ok) showSaved("테스트 알림을 보냈어요.");
    else showSaved("", [ok === undefined ? "알림을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요." : "알림이 꺼져 있어서 보내지 못했어요."]);
    if (ok) renderLog();
  });
  // 설정에서 알림을 켜고 돌아오면 안내를 지우고, 그동안 못 보낸 알림을 바로 보낸다.
  void getCurrentWindow().onFocusChanged(async ({ payload }) => {
    if (payload && !$("#perm").hidden && (await ensurePermission())) void poll();
  });
  $("#settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    settings = readForm();
    try {
      await store.set("settings", settings);
      await store.save();
    } catch (err) {
      console.warn("settings", err);
      return showSaved("", ["설정을 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요."]);
    }
    fillForm(settings);
    const failed = await applySystemSettings();
    showSaved(failed.length ? "나머지 설정은 저장했어요." : "저장했어요.", failed);
    schedule();
    if (lastState) render(lastState);
    void poll();
  });

  fillForm(settings);
  renderLog();
  showSaved("", await applySystemSettings());
  // 길잡이 탭의 '지금 게임'이 따로 조회하지 않고 같은 정보를 보여 주게 한다 (src/lib/in-app.ts).
  window.wfLatestState = () => lastState;
  lastTick = Date.now();
  window.setInterval(tick, TICK);
  schedule();
  void startUpdates(store).catch((e) => console.warn("updates", e));
  await poll();
}

void init();

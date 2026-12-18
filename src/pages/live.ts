// 지금 게임 현황: warframestat.us 월드 상태 API (브라우저에서 바로 호출 가능).
import { itemKo } from "../lib/items";
import { missionKo, stateKo, tierKo, WORLD_KO } from "../lib/names";
import { fetchWorldState, rewardNames, type Platform, type WorldState } from "../lib/worldstate";
import { icon } from "../icons";
import { latestOnly } from "../lib/latest";
import { getItem, setItem } from "../lib/storage";
import { $, esc } from "../ui";

/** 뉴비에게 특히 가치 있는 보상 (부분 일치) */
const VALUABLE = ["Orokin Reactor", "Orokin Catalyst", "Forma", "Exilus", "Nitain", "Wraith", "Vandal", "Riven"];
const isValuable = (n: string) => VALUABLE.some((v) => n.toLowerCase().includes(v.toLowerCase()));

const timeFmt = new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });

function left(iso: string): string {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "곧";
  const m = Math.round(ms / 60000);
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return [d && `${d}일`, h && `${h}시간`, `${mm}분`].filter(Boolean).join(" ");
}

const TIER_COLOR: Record<string, string> = { Lith: "#b48a5a", Meso: "#9aa6b5", Neo: "#d6b24a", Axi: "#7fd6e0", Requiem: "#d0643d", Omnia: "#a786e8" };
const NIGHT = new Set(["night", "cold", "vome"]);

function cycleRow(w: keyof typeof WORLD_KO, c: NonNullable<WorldState["cetusCycle"]>): string {
  const end = Date.parse(c.expiry);
  const start = c.activation ? Date.parse(c.activation) : NaN;
  const pct = Number.isFinite(start) && end > start ? Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100)) : 0;
  const night = NIGHT.has(c.state);
  return `<div class="cycle ${night ? "night" : "day"}">${icon(night ? "moon" : "sun", "big")}
    <div><b>${WORLD_KO[w]}</b><div class="row between small"><span>지금 <b>${esc(stateKo(c.state))}</b></span><span class="muted">${left(c.expiry)} 남음</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div></div></div>`;
}

function invasionBar(i: WorldState["invasions"][number]): string {
  const p = typeof i.completion === "number" ? Math.max(0, Math.min(100, i.completion)) : 50;
  return `<div class="inv-bar" title="진행도"><i style="width:${p}%"></i></div>`;
}

const rewards = (names: string[]) =>
  names.length ? names.map((n) => `<span class="${isValuable(n) ? "hit" : ""}">${esc(itemKo(n))}</span>`).join(", ") : '<span class="muted">-</span>';

const FACTION_KO: Record<string, string> = { Grineer: "그리니어", Corpus: "코퍼스", Infested: "인페스티드", Orokin: "오로킨", Corrupted: "커럽티드", Sentient: "센티언트", Narmer: "나르메르", Murmur: "머머", Scaldra: "스칼드라", Techrot: "테크롯" };
const factionKo = (f: string) => FACTION_KO[f] ?? f;

function invasionSides(i: WorldState["invasions"][number]): string {
  return [i.attacker, i.defender]
    .map((side) => ({ side, names: rewardNames(side.reward) }))
    .filter((x) => x.names.length)
    .map((x) => `${esc(factionKo(x.side.faction))} 편: ${rewards(x.names)}`)
    .join(" · ");
}

let timer: number | undefined;

const PLATFORM_KEY = "wfng-platform";
const PLATFORMS: Platform[] = ["pc", "ps4", "xb1", "swi"];

/** 화면을 그리고, 다른 화면으로 갈 때 부를 정리 함수를 돌려준다 (진행 중인 요청 취소, 타이머 정지). */
export function renderLive(root: HTMLElement): () => void {
  // 저장소가 막혀 있어도 화면은 PC 기준으로 뜬다. 이상한 저장값도 무시한다.
  const savedPlatform = getItem(PLATFORM_KEY);
  const platform: Platform = PLATFORMS.includes(savedPlatform as Platform) ? (savedPlatform as Platform) : "pc";
  root.innerHTML = `
    <div class="row between">
      <h1>지금 게임 현황</h1>
      <select id="plat">
        <option value="pc">PC</option><option value="ps4">PlayStation</option><option value="xb1">Xbox</option><option value="swi">Switch</option>
      </select>
    </div>
    <p id="status" class="muted">불러오는 중...</p>
    <p class="muted small"><span class="hit">초록색</span> 보상은 뉴비에게 특히 가치 있는 것 (오로킨 반응로/촉매, 포르마, 엑실러스, 니타인 등)이에요. 1분마다 시간이 갱신되고 5분마다 새로 불러와요.</p>
    <div class="grid" id="live"></div>`;
  const sel = $<HTMLSelectElement>("#plat", root);
  sel.value = platform;
  sel.addEventListener("change", () => {
    setItem(PLATFORM_KEY, sel.value); // 실패해도 이번 화면에서는 고른 플랫폼으로 보여 준다
    void load(sel.value as Platform);
  });

  let ws: WorldState | undefined;
  // 플랫폼을 빠르게 바꾸면 느린 이전 요청이 나중에 도착할 수 있다. 마지막 요청의 응답만 쓴다.
  const requests = latestOnly();
  const load = async (p: Platform) => {
    const req = requests.start();
    try {
      const next = await fetchWorldState(p, (u, i) => fetch(u, { ...i, signal: req.signal }));
      if (!req.isCurrent()) return;
      ws = next;
      $("#status", root).textContent = `마지막 갱신: ${timeFmt.format(new Date())}`;
      draw();
    } catch (e) {
      if (!req.isCurrent()) return; // 취소됐거나 더 새 요청이 있음
      $("#status", root).textContent =
        `실시간 정보를 불러오지 못했어요. 인터넷 연결을 확인하거나 잠시 후 다시 시도해 주세요. ` +
        `(미리보기 화면에서는 외부 연결이 막혀 있어서 이 탭이 비어 보일 수 있어요.)`;
      console.warn(e);
    }
  };

  const draw = () => {
    if (!ws || !document.body.contains(root)) return;
    const vt = ws.voidTrader;
    const baro = vt
      ? Date.now() >= Date.parse(vt.activation)
        ? `<div class="big-count hit">${icon("trader", "big")}<div><small>지금 와 있어요!</small><b>${left(vt.expiry)}</b><small>뒤 떠나요 · ${esc(vt.location)}</small></div></div>`
        : `<div class="big-count">${icon("trader", "big")}<div><small>도착까지</small><b>${left(vt.activation)}</b><small>${timeFmt.format(new Date(vt.activation))} · ${esc(vt.location)}</small></div></div>`
      : `<p class="muted">정보 없음</p>`;
    const cycles = (
      [
        ["cetus", ws.cetusCycle],
        ["vallis", ws.vallisCycle],
        ["cambion", ws.cambionCycle],
      ] as const
    )
      .filter(([, c]) => c)
      .map(([w, c]) => cycleRow(w, c!))
      .join("");
    const invs = ws.invasions.filter((i) => !i.completed);
    const alerts = ws.alerts.filter((a) => Date.parse(a.expiry) > Date.now());
    const fis = ws.fissures
      .filter((f) => Date.parse(f.expiry) > Date.now() && !f.isStorm)
      .sort((a, b) => Number(a.isHard) - Number(b.isHard) || ["Lith", "Meso", "Neo", "Axi", "Requiem", "Omnia"].indexOf(a.tier) - ["Lith", "Meso", "Neo", "Axi", "Requiem", "Omnia"].indexOf(b.tier));
    const sp = ws.steelPath?.currentReward;

    $("#live", root).innerHTML = `
      <section class="card"><h2>${icon("trader")} 바로 키티어</h2>${baro}<p class="muted small">2주마다 오는 상인. 두캇과 크레딧으로 희귀 모드와 장식을 팔아요.</p></section>
      <section class="card"><h2>${icon("sun")} 오픈 월드 시간</h2><div class="cycles">${cycles}</div><p class="muted small">시터스 밤에는 에이돌론 사냥, 일부 생물/물고기는 특정 시간에만 나와요.</p></section>
      <section class="card wide"><h2>${icon("swords")} 침공 (${invs.length})</h2><p class="muted small">한쪽 편을 들어 3번 이기면 보상을 받아요.</p>
        <ul class="plain">${invs.map((i) => `<li class="${[...rewardNames(i.attacker.reward), ...rewardNames(i.defender.reward)].some(isValuable) ? "watched" : ""}"><b>${esc(i.node)}</b> <span class="muted">${esc(i.desc)}</span>${invasionBar(i)}${invasionSides(i)}</li>`).join("") || '<li class="muted">진행 중인 침공이 없어요.</li>'}</ul></section>
      <section class="card"><h2>${icon("warn")} 알럿 (${alerts.length})</h2><ul class="plain">${alerts.map((a) => `<li><b>${esc(a.mission.node)}</b> ${esc(missionKo(a.mission.type))}<br/>${rewards(rewardNames(a.mission.reward))} <span class="muted">(${left(a.expiry)})</span></li>`).join("") || '<li class="muted">지금 알럿이 없어요.</li>'}</ul></section>
      <section class="card"><h2>${icon("star")} 스틸 패스 보상</h2>${sp ? `<p>이번 주: <b>${esc(itemKo(sp.name))}</b> (스틸 에센스 ${esc(String(sp.cost))}개)</p>` : '<p class="muted">정보 없음</p>'}<p class="muted small">스틸 패스는 모든 노드를 클리어한 뒤 열리는 고난도 모드예요.</p></section>
      <section class="card wide"><h2>${icon("relic")} 보이드 균열 (${fis.length})</h2><p class="muted small">성유물을 열 수 있는 미션. 같은 등급(리스, 메소 등)의 성유물을 장착하고 가세요.</p>
        <table class="fis"><tbody>${fis.map((f) => `<tr><td><span class="tier-dot" style="--c:${TIER_COLOR[f.tier] ?? "#888"}">${icon("relic")}${esc(tierKo(f.tier))}</span>${f.isHard ? ' <span class="tag warn">스틸 패스</span>' : ""}</td><td>${esc(missionKo(f.missionType))}</td><td>${esc(f.node)}</td><td class="muted">${left(f.expiry)}</td></tr>`).join("")}</tbody></table></section>`;
  };

  if (timer) clearInterval(timer);
  let ticks = 0;
  timer = window.setInterval(() => {
    if (!document.body.contains(root) || !root.querySelector("#live")) return clearInterval(timer);
    ticks++;
    if (ticks % 5 === 0) void load(sel.value as Platform);
    else draw();
  }, 60_000);
  void load(platform);

  return () => {
    requests.cancel();
    clearInterval(timer);
    timer = undefined;
  };
}

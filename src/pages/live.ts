import { left, duration } from "../lib/format";
// 지금 게임 현황: tenno.tools에서 받고, 안 되면 warframestat.us에서 받는다 (둘 다 브라우저에서 바로 호출 가능).
import { itemKo } from "../lib/items";
import { missionKo, stateKo, tierKo, WORLD_KO } from "../lib/names";
import { appState, IN_APP } from "../lib/in-app";
import { fetchLatest, tennoTools, warframeStat } from "../lib/sources";
import { dataAge, isOver, rewardNames, type WorldState } from "../lib/worldstate";
import { icon } from "../icons";
import { latestOnly } from "../lib/latest";
import { $, esc } from "../ui";

/** 뉴비에게 특히 가치 있는 보상 (부분 일치) */
const VALUABLE = ["Orokin Reactor", "Orokin Catalyst", "Forma", "Exilus", "Nitain", "Wraith", "Vandal", "Riven"];
const isValuable = (n: string) => VALUABLE.some((v) => n.toLowerCase().includes(v.toLowerCase()));

const timeFmt = new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });

const TIER_COLOR: Record<string, string> = { Lith: "#b48a5a", Meso: "#9aa6b5", Neo: "#d6b24a", Axi: "#7fd6e0", Requiem: "#e07a52", Omnia: "#a786e8" };
const NIGHT = new Set(["night", "cold", "vome"]);

function cycleRow(w: keyof typeof WORLD_KO, c: NonNullable<WorldState["cetusCycle"]>): string {
  if (isOver(c.expiry))
    return `<div class="cycle unknown">${icon("warn", "big")}
      <div><b>${WORLD_KO[w]}</b><p class="muted small">새 정보를 기다리는 중이에요. 지금 상태는 게임에서 확인해 주세요.</p></div></div>`;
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

/** 화면을 그리고, 다른 화면으로 갈 때 부를 정리 함수를 돌려준다 (진행 중인 요청 취소, 타이머 정지). */
export function renderLive(root: HTMLElement): () => void {
  root.innerHTML = `
    <h1>지금 게임 현황</h1>
    <p id="status" class="muted">불러오는 중...</p>
    <p id="stale" class="note warn" hidden></p>
    <div id="live-error" class="row pf-msg error" hidden><span role="alert"></span><button type="button" class="btn ghost" id="retry">다시 시도</button></div>
    <p class="muted small"><span class="hit">초록색</span> 보상은 뉴비에게 특히 가치 있는 것 (오로킨 반응로/촉매, 포르마, 엑실러스, 니타인 등)이에요. 남은 시간은 1분마다 다시 계산하고, 정보는 2분마다 새로 불러와요. PC 서버 정보예요. 출처: ${IN_APP ? "게임사 공개 정보, " : ""}<a href="https://tenno.tools" target="_blank" rel="noreferrer">tenno.tools</a>, warframestat.us</p>
    <div class="grid" id="live"></div>`;
  const errorBox = $("#live-error", root);
  const retry = $<HTMLButtonElement>("#retry", root);
  retry.addEventListener("click", () => void load());

  let ws: WorldState | undefined;
  // 다시 시도를 누르면 느린 이전 요청이 나중에 도착할 수 있다. 마지막 요청의 응답만 쓴다.
  const requests = latestOnly();
  const load = async () => {
    const req = requests.start();
    retry.disabled = true;
    try {
      // 앱 안에서는 앱이 이미 받은 정보를 쓴다. 두 화면이 다른 말을 하거나 따로 또 조회하지 않게.
      const next = appState() ?? await fetchLatest((u, i) => fetch(u, { ...i, signal: req.signal }), [tennoTools, warframeStat]);
      if (!req.isCurrent()) return;
      const prev = ws;
      ws = next;
      try {
        draw();
      } catch (e) {
        ws = prev; // 그릴 수 없는 정보면 전에 받은 정보로 되돌린다
        draw();
        throw e;
      }
      errorBox.hidden = true;
    } catch (e) {
      if (!req.isCurrent()) return; // 취소됐거나 더 새 요청이 있음
      errorBox.hidden = false;
      $("span", errorBox).textContent = ws
        ? "새 정보를 불러오지 못해서 전에 받은 정보를 보여 주고 있어요."
        : "실시간 정보를 불러오지 못했어요. 인터넷 연결을 확인하거나 잠시 뒤 다시 시도해 주세요.";
      if (!ws) $("#status", root).textContent = "";
      console.warn(e);
    } finally {
      if (req.isCurrent()) retry.disabled = false;
    }
  };

  const draw = () => {
    if (!ws || !document.body.contains(root)) return;
    const age = dataAge(ws);
    $("#status", root).textContent = age
      ? `게임 정보 기준 시각: ${timeFmt.format(new Date(age.at))} (${age.minutes < 1 ? "방금" : `${duration(age.minutes)} 전`})`
      : "게임 정보의 기준 시각을 알 수 없어요.";
    const stale = $("#stale", root);
    stale.hidden = !age?.stale;
    stale.innerHTML = age?.stale
      ? `${icon("warn")}<span>정보를 주는 서버가 늦어지고 있어요. <b>${duration(age.minutes)} 전</b> 정보라서 지금 게임과 다를 수 있어요.</span>`
      : "";
    const vt = ws.voidTrader && !isOver(ws.voidTrader.expiry) ? ws.voidTrader : undefined;
    const baro = vt
      ? Date.now() >= Date.parse(vt.activation)
        ? `<div class="big-count hit">${icon("trader", "big")}<div><small>지금 와 있어요!</small><b>${left(vt.expiry)}</b><small>뒤 떠나요 · ${esc(vt.location)}</small></div></div>`
        : `<div class="big-count">${icon("trader", "big")}<div><small>도착까지</small><b>${left(vt.activation)}</b><small>${timeFmt.format(new Date(vt.activation))} · ${esc(vt.location)}</small></div></div>`
      : `<p class="muted">새 방문 정보를 기다리는 중이에요.</p>`;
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
    const sp = ws.steelPath && !isOver(ws.steelPath.expiry) ? ws.steelPath.currentReward : undefined;

    $("#live", root).innerHTML = `
      <section class="card"><h2>${icon("trader")} 바로 키티어</h2>${baro}<p class="muted small">2주마다 오는 상인. 두캇과 크레딧으로 희귀 모드와 장식을 팔아요.</p></section>
      <section class="card"><h2>${icon("sun")} 오픈 월드 시간</h2><div class="cycles">${cycles}</div><p class="muted small">시터스 밤에는 에이돌론 사냥, 일부 생물/물고기는 특정 시간에만 나와요.</p></section>
      <section class="card wide"><h2>${icon("swords")} 침공 (${invs.length})</h2><p class="muted small">한쪽 편을 들어 3번 이기면 보상을 받아요.</p>
        <ul class="plain">${invs.map((i) => `<li class="${[...rewardNames(i.attacker.reward), ...rewardNames(i.defender.reward)].some(isValuable) ? "watched" : ""}"><b>${esc(i.node)}</b> <span class="muted">${esc(i.desc)}</span>${invasionBar(i)}${invasionSides(i)}</li>`).join("") || '<li class="muted">진행 중인 침공이 없어요.</li>'}</ul></section>
      <section class="card"><h2>${icon("warn")} 알럿 (${alerts.length})</h2><ul class="plain">${alerts.map((a) => `<li><b>${esc(a.mission.node)}</b> ${esc(missionKo(a.mission.type))}<br/>${rewards(rewardNames(a.mission.reward))} <span class="muted">(${left(a.expiry)})</span></li>`).join("") || '<li class="muted">지금 알럿이 없어요.</li>'}</ul></section>
      <section class="card"><h2>${icon("star")} 강철의 길 보상</h2>${sp ? `<p>이번 주: <b>${esc(itemKo(sp.name))}</b> (스틸 에센스 ${esc(String(sp.cost))}개)</p>` : '<p class="muted">정보 없음</p>'}<p class="muted small">강철의 길(스틸 패스)은 필요한 노드를 모두 깬 뒤 열리는 어려운 모드예요. <a href="#nodes">필요한 노드 보기 →</a></p></section>
      <section class="card wide"><h2>${icon("relic")} 보이드 균열 (${fis.length})</h2><p class="muted small">성유물을 열 수 있는 미션. 같은 등급(리스, 메소 등)의 성유물을 장착하고 가세요. 레일잭 보이드 폭풍은 빼고 보여 줘요.</p>
        <table class="fis"><tbody>${fis.map((f) => `<tr><td><span class="tier-dot" style="--c:${TIER_COLOR[f.tier] ?? "#888"}">${icon("relic")}${esc(tierKo(f.tier))}</span>${f.isHard ? ' <span class="tag warn">강철의 길</span>' : ""}</td><td>${esc(missionKo(f.missionType))}</td><td>${esc(f.node)}</td><td class="muted">${left(f.expiry)}</td></tr>`).join("")}</tbody></table></section>`;
  };

  if (timer) clearInterval(timer);
  let ticks = 0;
  timer = window.setInterval(() => {
    if (!document.body.contains(root) || !root.querySelector("#live")) return clearInterval(timer);
    ticks++;
    if (ticks % 2 === 0) void load();
    else draw();
  }, 60_000);
  void load();

  return () => {
    requests.cancel();
    clearInterval(timer);
    timer = undefined;
  };
}

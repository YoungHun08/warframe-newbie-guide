import { weaponMarketUrl } from "../lib/items";
// 무기 성장: 언제 바꿀까 / 랭크별 추천 / 지금 강한 무기.
// MR 슬라이더를 움직여도 화면 전체를 다시 그리지 않고, 숫자·잠금·강조만 바꾼다 (열어 둔 상세와 필터 유지).
import {
  LIFECYCLE,
  RELATED_GUIDES,
  STAGES,
  STRONG,
  STRONG_REVIEWED,
  STRONG_SOURCES,
  SWITCH_SIGNS,
  SWITCH_TIPS,
  type Ease,
  type Pick,
  type Slot,
} from "../content/weapon-guide";
import { findGuide, type Guide } from "../lib/guides";
import { getManualMr, getMr, getProfile, setMr } from "../lib/progress";
import { rankLabel } from "../lib/profile";
import { fmtXp, weaponPaths } from "../lib/profile-items";
import { STAT_MAX, stageForMr, weaponByName, weaponCounts, type Weapon } from "../lib/weapons";
import { icon } from "../icons";
import { esc, focusOn, guideLi, pic, showSaveFailed } from "../ui";

const SLOTS: { id: Slot; label: string; icon: string }[] = [
  { id: "primary", label: "주무기", icon: "rifle" },
  { id: "secondary", label: "보조무기", icon: "pistol" },
  { id: "melee", label: "근접무기", icon: "swords" },
];
const SLOT_LABEL = Object.fromEntries(SLOTS.map((s) => [s.id, s.label])) as Record<Slot, string>;
const EASE_ORDER: Record<Ease, number> = { 쉬움: 0, 보통: 1, 어려움: 2 };
const EASE_CLS: Record<Ease, string> = { 쉬움: "easy", 보통: "mid", 어려움: "hard" };

const pct = (v: number) => `${Math.round(v * 100)}%`;

function statRow(label: string, v: number, max: number, text: string, cls: string): string {
  const w = max ? Math.max(4, (v / max) * 100) : 0;
  return `<div class="stat-row w-stat"><span>${label}</span><div class="bar"><i class="${cls}" style="width:${w}%"></i></div><b>${text}</b></div>`;
}

/** '내 진행도'에 저장한 장비 경험치 (경로 → 경험치) */
let savedXp = new Map<string, number>();
function myXp(en: string): number {
  return Math.max(0, ...weaponPaths(en).map((u) => savedXp.get(u) ?? 0));
}

/** 랭크별 추천과 지금 강한 무기가 함께 쓰는 무기 카드. */
function weaponCard(p: Pick & { ease?: Ease }, w: Weapon, showSlot: boolean): string {
  const market = weaponMarketUrl(w);
  const how = p.how
    ? `<p class="w-how">${icon("tag")}<span>${esc(p.how)}</span></p>`
    : w.wiki
      ? `<p class="w-how"><a href="${esc(w.wiki)}" target="_blank" rel="noreferrer">공식 위키에서 얻는 법 보기 →</a></p>`
      : "";
  return `<details class="w-card" data-mr="${w.mr}" data-slot="${w.slot}">
    <summary>
      ${pic(w.img, "pic w-pic", SLOTS.find((s) => s.id === w.slot)?.icon)}
      <div class="w-main">
        <b class="w-name">${esc(w.ko)}</b>
        <div class="w-badges">
          ${showSlot ? `<span class="w-badge">${SLOT_LABEL[w.slot]}</span>` : ""}
          <span class="w-badge mr">MR ${w.mr}</span>
          ${p.tag ? `<span class="w-badge kind">${esc(p.tag)}</span>` : ""}
          ${p.ease ? `<span class="w-badge ease ${EASE_CLS[p.ease]}">얻기 ${p.ease}</span>` : ""}
          ${myXp(w.en) ? `<span class="w-badge xp" title="내 진행도에서 불러온 경험치 기록이에요. 지금 갖고 있는지는 알 수 없어요.">내 경험치 ${fmtXp(myXp(w.en))}</span>` : ""}
        </div>
        <p class="w-why">${esc(p.why)}</p>
        ${how}
      </div>
      <div class="w-side">
        <span class="w-lock">🔒 MR ${w.mr} 필요</span>
        <span class="w-arrow" aria-hidden="true">▾</span>
      </div>
    </summary>
    <div class="w-detail">
      ${w.desc ? `<p class="w-desc">${esc(w.desc)}</p>` : ""}
      ${statRow("치명타 확률", w.crit, STAT_MAX.crit, pct(w.crit), "c-ar")}
      ${statRow("치명타 배율", w.critMult, STAT_MAX.critMult, `×${w.critMult}`, "c-en")}
      ${statRow("상태이상 확률", w.status, STAT_MAX.status, pct(w.status), "c-sh")}
      <div class="w-links">
        ${w.wiki ? `<a href="${esc(w.wiki)}" target="_blank" rel="noreferrer">공식 위키 →</a>` : ""}
        ${market ? `<a href="${esc(market)}" target="_blank" rel="noreferrer">시세 보기 →</a>` : ""}
      </div>
    </div>
  </details>`;
}

function card(p: Pick & { ease?: Ease }, showSlot = false): string {
  const w = weaponByName(p.en);
  return w ? weaponCard(p, w, showSlot) : "";
}

function stageHtml(s: (typeof STAGES)[number], i: number): string {
  return `<section class="tl-item w-stage-item" data-stage="${s.id}">
    <div class="tl-node"><span class="w-node">${i + 1}</span></div>
    <div class="card tl-card">
      <div class="w-stage-head">
        <h3>${esc(s.title)}</h3>
        <span class="w-badge mr">${esc(s.mr)}</span>
        <span class="w-here">지금 여기</span>
      </div>
      <p class="w-where">${icon("planet")}<span>${esc(s.where)}</span></p>
      <p class="muted">${esc(s.note)}</p>
      <details class="w-picks"><summary>추천 무기 ${SLOTS.reduce((n, x) => n + s.picks[x.id].length, 0)}개</summary>
      <div class="w-cols">${SLOTS.map(
        (slot) => `<div class="w-col"><h4>${icon(slot.icon)}${slot.label}</h4>${s.picks[slot.id].map((p) => card(p)).join("")}</div>`,
      ).join("")}</div>
      </details>
    </div>
  </section>`;
}

const strongList = () =>
  SLOTS.flatMap((s) => STRONG[s.id])
    .map((p) => ({ p, w: weaponByName(p.en) }))
    .filter((x): x is { p: (typeof STRONG)[Slot][number]; w: Weapon } => !!x.w)
    .sort((a, b) => EASE_ORDER[a.p.ease] - EASE_ORDER[b.p.ease] || a.w.mr - b.w.mr);

export function renderWeapons(root: HTMLElement) {
  let mr = getMr();
  let saved = true;
  const prof = getProfile();
  savedXp = new Map((prof?.xp ?? []).map((x) => [x.u, x.xp]));
  const fromProfile = () => {
    const p = getProfile();
    return p?.applyRank && p.rank !== undefined ? p.rank : undefined;
  };
  let slotFilter: Slot | "all" = "all";
  let onlyMine = false;
  let openStage = "";
  const guides = RELATED_GUIDES.map((t) => findGuide(t)).filter((g): g is Guide => !!g);

  root.innerHTML = `
    <div class="page-head"><h1 class="w-title">${icon("swords")} 무기 성장</h1><a class="pf-link" href="#profile">${icon("user")}내 진행도 →</a></div>
    <p class="muted">언제 바꾸고, 랭크마다 뭘 쓰면 좋은지 정리했어요.</p>

    <section class="card w-mr">
      <div class="w-mr-num"><small>내 마스터리 랭크</small><b>MR <span id="w-mr-val">${mr}</span></b></div>
      <div class="w-mr-ctl">
        <input id="w-mr" type="range" min="0" max="30" step="1" value="${mr}" aria-label="내 마스터리 랭크"/>
        <div class="w-ticks" aria-hidden="true">${[0, 5, 10, 15, 20, 25, 30].map((n) => `<span>${n}</span>`).join("")}</div>
        <p class="w-from" id="w-from" hidden></p>
        <p class="w-sum"><span>지금 쓸 수 있는 추천 무기 <b class="hit" id="w-avail">0</b>개</span><span class="w-dot">·</span><span>다음 랭크에서 열리는 무기 <b class="gold" id="w-next">0</b>개</span></p>
      </div>
    </section>
    <nav class="w-jump">
      <a class="chip" href="#w-when">언제 바꿀까</a>
      <a class="chip" href="#w-stage">랭크별 추천</a>
      <a class="chip" href="#w-strong">지금 강한 무기</a>
    </nav>

    <section class="w-sec" id="w-when">
      <h2>언제 바꿀까</h2>
      <div class="flow w-flow">${LIFECYCLE.map(
        (f, i) => `${i ? '<span class="flow-arrow">→</span>' : ""}<div class="flow-box">${icon(f.icon)}<b>${esc(f.title)}</b><small>${esc(f.sub)}</small></div>`,
      ).join("")}</div>
      <div class="w-signs">${SWITCH_SIGNS.map(
        (s) => `<div class="card w-sign"><span class="w-sign-ic">${icon(s.icon)}</span><div><b>${esc(s.title)}</b><p>${esc(s.text)}</p></div></div>`,
      ).join("")}</div>
      <div class="w-tips">${SWITCH_TIPS.map((t, i) => {
        const extra =
          i === 2 ? `<a class="btn ghost" href="#tools">재료 무기 확인 →</a>` : i === 3 ? `<a class="btn ghost" href="#w-strong">인카논 무기 보기</a>` : "";
        return `<div class="w-tip"><p class="note tip">${icon("bulb")}<span>${esc(t)}</span></p>${extra}</div>`;
      }).join("")}</div>
    </section>

    <section class="w-sec" id="w-stage">
      <h2>랭크별 추천</h2>
      <p class="muted">내 랭크에 맞는 단계가 금색으로 표시되고 펼쳐져 있어요. 다른 단계도 눌러서 볼 수 있어요. 잠긴 무기도 눌러서 정보를 볼 수 있어요.</p>
      <div class="timeline w-timeline">${STAGES.map(stageHtml).join("")}</div>
    </section>

    <section class="w-sec" id="w-strong">
      <h2>지금 강한 무기</h2>
      <p class="w-strong-lead">흔히 '사기무기'라고 부르는 무기들이에요. <small>${esc(STRONG_REVIEWED)} 기준 · 패치마다 바뀔 수 있어요</small></p>
      <div class="w-filters">
        <div class="chips" role="group" aria-label="슬롯">
          ${[{ id: "all", label: "전체" }, ...SLOTS]
            .map((s) => `<button type="button" class="chip${s.id === "all" ? " on" : ""}" data-slot="${s.id}" aria-pressed="${s.id === "all"}">${s.label}</button>`)
            .join("")}
        </div>
        <label class="w-only"><input type="checkbox" id="w-only"/> 내 랭크로 쓸 수 있는 것만</label>
      </div>
      <div class="w-grid" id="w-grid">${strongList().map(({ p, w }) => weaponCard(p, w, true)).join("")}</div>
      <p class="muted w-empty" id="w-empty" hidden>조건에 맞는 무기가 없어요. 슬롯이나 랭크를 바꿔 보세요.</p>
      <p class="w-sources">${STRONG_SOURCES.map((s) => `<a href="${esc(s.href)}" target="_blank" rel="noreferrer">${esc(s.label)} →</a>`).join("")}</p>
      ${guides.length ? `<div class="card"><h3>커뮤니티 공략</h3><ul class="guides">${guides.map((g) => guideLi(g)).join("")}</ul></div>` : ""}
    </section>`;

  const grid = root.querySelector<HTMLElement>("#w-grid")!;

  const applyFilters = () => {
    let shown = 0;
    grid.querySelectorAll<HTMLElement>(".w-card").forEach((c) => {
      const ok = (slotFilter === "all" || c.dataset.slot === slotFilter) && (!onlyMine || +c.dataset.mr! <= mr);
      c.hidden = !ok;
      if (ok) shown++;
    });
    root.querySelector<HTMLElement>("#w-empty")!.hidden = shown > 0;
  };

  const applyMr = () => {
    const slider = root.querySelector<HTMLInputElement>("#w-mr")!;
    slider.style.setProperty("--p", `${(mr / 30) * 100}%`);
    root.querySelector("#w-mr-val")!.textContent = String(mr);
    const c = weaponCounts(mr);
    root.querySelector("#w-avail")!.textContent = String(c.available);
    root.querySelector("#w-next")!.textContent = String(c.next);
    const stage = stageForMr(mr);
    root.querySelectorAll<HTMLElement>(".w-stage-item").forEach((s) => s.classList.toggle("current", s.dataset.stage === stage));
    // 내 단계만 펼친다. 같은 단계 안에서 랭크를 바꿀 때는 직접 펼치거나 접은 상태를 그대로 둔다.
    if (stage !== openStage) {
      openStage = stage;
      root.querySelectorAll<HTMLElement>(".w-stage-item").forEach((s) => (s.querySelector<HTMLDetailsElement>(".w-picks")!.open = s.dataset.stage === stage));
    }
    root.querySelectorAll<HTMLElement>(".w-card").forEach((c) => c.classList.toggle("locked", +c.dataset.mr! > mr));
    const from = root.querySelector<HTMLElement>("#w-from")!;
    const r = fromProfile();
    from.hidden = r === undefined && prof?.rank === undefined;
    from.innerHTML =
      r !== undefined
        ? `${icon("user")}<span>내 진행도에서 불러온 랭크 <b>${rankLabel(r)}</b> 기준이에요${r > 30 ? " (추천은 MR 30까지)" : ""}. 슬라이더를 움직이면 직접 고른 랭크가 우선돼요.</span>`
        : prof?.rank !== undefined
          ? `${icon("user")}<span>직접 고른 MR ${getManualMr()} 기준이에요. 불러온 랭크는 ${rankLabel(prof.rank)}예요.</span>`
          : "";
    applyFilters();
  };

  root.querySelector<HTMLInputElement>("#w-mr")!.addEventListener("input", (e) => {
    mr = +(e.target as HTMLInputElement).value;
    saved = setMr(mr);
    applyMr();
  });
  // 끄는 동안 화면이 밀리지 않게, 손을 뗐을 때만 저장 실패를 알린다.
  root.querySelector("#w-mr")!.addEventListener("change", () => {
    if (!saved) showSaveFailed(root);
  });
  root.querySelectorAll<HTMLButtonElement>(".w-filters [data-slot]").forEach((b) =>
    b.addEventListener("click", () => {
      slotFilter = b.dataset.slot as Slot | "all";
      root.querySelectorAll<HTMLButtonElement>(".w-filters [data-slot]").forEach((x) => {
        x.classList.toggle("on", x === b);
        x.setAttribute("aria-pressed", String(x === b));
      });
      applyFilters();
    }),
  );
  root.querySelector<HTMLInputElement>("#w-only")!.addEventListener("change", (e) => {
    onlyMine = (e.target as HTMLInputElement).checked;
    applyFilters();
  });
  // 같은 화면 안 바로가기: 주소(#weapons)는 그대로 두고 스크롤만 한다.
  root.querySelectorAll<HTMLAnchorElement>('a[href^="#w-"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const target = root.querySelector<HTMLElement>(a.getAttribute("href")!);
      if (!target) return;
      focusOn(target.querySelector<HTMLElement>("h2") ?? target);
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }),
  );
  applyMr();
}

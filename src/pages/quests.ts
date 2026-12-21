import quests from "../data/quests-official.json";
import { ARCS, FREE_SIDES, type QuestEntry } from "../content/quest-order";
import { GUIDES, type Guide } from "../lib/guides";
import { countDone, isDone, setDone } from "../lib/progress";
import { icon } from "../icons";
import { esc, guideLi, redrawInPlace, showSaveFailed } from "../ui";

const INFO = quests as { en: string; ko: string; desc: string }[];
const info = (en: string) => INFO.find((q) => q.en.toLowerCase() === en.toLowerCase());

/** 퀘스트 공략글 제목에서 퀘스트 한글 이름을 뽑는다. "(메인 퀘스트 - 새로운 전쟁 2)" -> "새로운 전쟁" */
function questLabel(g: Guide): string {
  const m = g.title.match(/\((?:튜토리얼|메인 퀘스트|사이드 퀘스트|교차점) - ([^)]+)\)/);
  if (m) return m[1].replace(/ \d+$/, "");
  const q = INFO.find((x) => g.title.startsWith(x.ko));
  return q ? q.ko : g.title;
}

const QUEST_GUIDES = GUIDES.filter((g) => g.tab.startsWith("뉴비") && (g.sub === "메인 퀘스트" || g.sub === "사이드 퀘스트"));
const JUNCTION_GUIDES = GUIDES.filter((g) => g.tab.startsWith("뉴비") && g.sub === "교차점");

export const nameOf = (q: QuestEntry) => q.ko ?? info(q.en)?.ko ?? q.en;

function guidesOf(q: QuestEntry): Guide[] {
  const names = [q, ...(q.parts ?? []).map((en) => ({ en }))].map(nameOf);
  return QUEST_GUIDES.filter((g) => names.includes(questLabel(g)));
}

/** 체크 기록 키. 공략글이 있으면 첫 공략글 주소를 써서 이전 버전 기록과 이어진다. */
export function questKey(q: QuestEntry): string {
  const g = guidesOf(q)[0];
  return g ? `q:${g.url}` : `q:en:${q.en}`;
}

const MAIN = ARCS.flatMap((a) => a.quests);
const allSides = (list: QuestEntry[]): QuestEntry[] => list.flatMap((q) => [...(q.sides ?? []), ...allSides(q.sides ?? [])]);
const SIDES = [...allSides(MAIN), ...FREE_SIDES];

/** 홈 화면용: 메인 퀘스트 진행도와 다음 메인 퀘스트. */
export function mainProgress() {
  const keys = MAIN.map(questKey);
  const next = MAIN.find((q) => !isDone(questKey(q)));
  return { done: countDone(keys), total: keys.length, next: next && nameOf(next) };
}

function check(q: QuestEntry): string {
  const k = questKey(q);
  return `<label class="q-check" title="완료 표시"><input type="checkbox" data-id="${esc(k)}" aria-label="${esc(nameOf(q))} 완료" ${isDone(k) ? "checked" : ""}/><i>${icon("check")}</i></label>`;
}

function detail(q: QuestEntry): string {
  const desc = info(q.en)?.desc;
  const parts = (q.parts ?? []).map((en) => info(en)).filter((x) => x);
  const guides = guidesOf(q);
  if (!desc && !parts.length && !guides.length) return "";
  return `<details class="q-more"><summary>게임 속 소개${guides.length ? ` · 공략 ${guides.length}개` : ""}</summary>
    ${desc ? `<p class="quest-desc">${esc(desc)}</p>` : ""}
    ${parts.map((p) => `<p class="quest-desc"><b>${esc(p!.ko)}</b> ${esc(p!.desc)}</p>`).join("")}
    ${guides.length ? `<ul class="guides">${guides.map((g) => guideLi(g)).join("")}</ul>` : ""}
  </details>`;
}

function meta(q: QuestEntry): string {
  return `${q.unlocks ? `<div class="q-unlock">${icon("star")}<span>${esc(q.unlocks)} 열림</span></div>` : ""}
    ${q.note ? `<p class="q-note">${esc(q.note)}</p>` : ""}`;
}

function sideCard(q: QuestEntry, parent?: string): string {
  return `<div class="q-side ${isDone(questKey(q)) ? "done" : ""}">
    ${check(q)}
    <div class="q-body">
      <div class="q-title"><span class="q-tag side">사이드</span><b>${esc(nameOf(q))}</b></div>
      ${parent ? `<p class="q-after">'${esc(parent)}' 끝내면 열림</p>` : ""}
      ${meta(q)}${detail(q)}
      ${(q.sides ?? []).map((s) => sideCard(s, nameOf(q))).join("")}
    </div>
  </div>`;
}

function mainCard(q: QuestEntry, n: number, isNext: boolean): string {
  const done = isDone(questKey(q));
  return `<li class="q-main ${done ? "done" : ""} ${isNext ? "next" : ""}">
    <div class="q-num">${done ? icon("check") : n}</div>
    <div class="q-card">
      <div class="q-head">
        <div class="q-title">${isNext ? `<span class="q-tag now">다음 차례</span>` : ""}<b>${esc(nameOf(q))}</b><small>${esc(q.en)}</small></div>
        ${check(q)}
      </div>
      ${meta(q)}${detail(q)}
      ${q.sides?.length ? `<div class="q-branch">${q.sides.map((s) => sideCard(s, nameOf(q))).join("")}</div>` : ""}
    </div>
  </li>`;
}

export function renderQuests(root: HTMLElement) {
  const draw = () => {
    const mainKeys = MAIN.map(questKey);
    const sideKeys = SIDES.map(questKey);
    const junctionKeys = JUNCTION_GUIDES.map((g) => `q:${g.url}`);
    const next = MAIN.find((q) => !isDone(questKey(q)));
    const mDone = countDone(mainKeys);
    let n = 0;
    root.innerHTML = `
      <div class="page-head"><h1>${icon("scroll")} 퀘스트 순서</h1><a class="pf-link" href="#profile">${icon("user")}내 진행도 →</a></div>
      <p class="muted">메인 퀘스트는 위에서부터 차례대로 하면 돼요. 앞 퀘스트를 끝내야 다음이 열려요.
      사이드 퀘스트는 메인 퀘스트 옆에 <b>언제 열리는지</b> 붙여 뒀어요. 끝낸 퀘스트는 오른쪽 동그라미를 눌러 표시하세요.</p>
      <div class="q-summary card">
        <div><small>메인 퀘스트</small><b>${mDone}/${mainKeys.length}</b><div class="bar"><i style="width:${(mDone / mainKeys.length) * 100}%"></i></div></div>
        <div><small>사이드 퀘스트</small><b>${countDone(sideKeys)}/${sideKeys.length}</b><div class="bar side"><i style="width:${(countDone(sideKeys) / sideKeys.length) * 100}%"></i></div></div>
        <div class="q-next">${next ? `<small>다음 메인 퀘스트</small><b>${esc(nameOf(next))}</b>` : `<small>메인 퀘스트</small><b>모두 완료!</b>`}</div>
      </div>
      <nav class="arc-nav">${ARCS.map((a, i) => `<a href="#arc-${i}">${esc(a.title)}</a>`).join("")}<a href="#arc-free">언제든 가능</a><a href="#arc-junction">교차점</a></nav>
      ${ARCS.map(
        (a, i) => `<section class="arc" id="arc-${i}">
          <h2>${esc(a.title)}</h2><p class="muted">${esc(a.summary)}</p>
          <ol class="q-line">${a.quests.map((q) => mainCard(q, ++n, q === next)).join("")}</ol>
        </section>`,
      ).join("")}
      <section class="arc" id="arc-free">
        <h2>언제든 할 수 있는 사이드 퀘스트</h2>
        <p class="muted">순서와 상관없어요. 대부분 워프레임 설계도를 주니까 갖고 싶은 워프레임이 있는 것부터 하세요.</p>
        <div class="q-free">${FREE_SIDES.map((q) => sideCard(q)).join("")}</div>
      </section>
      <section class="arc" id="arc-junction">
        <h2>교차점 공략</h2>
        <p class="muted">행성 사이 관문이에요. 메인 퀘스트 일부는 교차점을 지나야 열리니 막히면 여기부터 보세요.</p>
        <div class="card"><p class="muted">${countDone(junctionKeys)}/${junctionKeys.length} 완료</p>
        <ul class="guides checks">${JUNCTION_GUIDES.map(
          (g) => guideLi(g).replace('<li class="guide">', `<li class="guide"><input type="checkbox" data-id="${esc(`q:${g.url}`)}" aria-label="${esc(g.title)} 완료" ${isDone(`q:${g.url}`) ? "checked" : ""}/> `),
        ).join("")}</ul></div>
      </section>
      <p class="muted small">순서 출처: 공식 <a href="https://www.warframe.com/game/questguide" target="_blank" rel="noreferrer">퀘스트 가이드</a>와 공식 위키. 소개글은 게임 데이터(WFCD warframe-items) 기준이에요.</p>`;
    root.querySelectorAll<HTMLAnchorElement>('a[href^="#arc-"]').forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        root.querySelector(a.getAttribute("href")!)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }),
    );
    root.querySelectorAll<HTMLInputElement>("input[type=checkbox][data-id]").forEach((cb) =>
      cb.addEventListener("change", () => {
        const saved = setDone(cb.dataset.id!, cb.checked);
        redrawInPlace(root, () => {
          draw();
          if (!saved) showSaveFailed(root);
        });
      }),
    );
  };
  draw();
}

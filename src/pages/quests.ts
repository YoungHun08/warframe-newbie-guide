import { guidesOf, info, JUNCTION_GUIDES, MAIN, nameOf, questKey, SIDES } from "../lib/quests";
export { mainProgress, nameOf, questKey } from "../lib/quests";
import { ARCS, FREE_SIDES, type QuestEntry } from "../content/quest-order";
import { countDone, isDone, setDone } from "../lib/progress";
import { icon } from "../icons";
import { esc, guideLi, redrawInPlace, showSaveFailed } from "../ui";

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
      <p class="muted">메인은 위에서부터 차례로 진행하세요. 끝낸 퀘스트는 오른쪽 동그라미로 표시해요.</p>
      <div class="q-summary card">
        <div><small>메인 퀘스트</small><b>${mDone}/${mainKeys.length}</b><div class="bar"><i style="width:${(mDone / mainKeys.length) * 100}%"></i></div></div>
        <div><small>사이드 퀘스트</small><b>${countDone(sideKeys)}/${sideKeys.length}</b><div class="bar side"><i style="width:${(countDone(sideKeys) / sideKeys.length) * 100}%"></i></div></div>
        <div class="q-next">${next ? `<small>다음 메인 퀘스트</small><b>${esc(nameOf(next))}</b>` : `<small>메인 퀘스트</small><b>모두 완료!</b>`}</div>
      </div>
      ${ARCS.map((a, i) => {
        const done = countDone(a.quests.map(questKey));
        const total = a.quests.length;
        return `<details class="arc" id="arc-${i}" ${next && a.quests.includes(next) ? "open" : ""}>
          <summary>${esc(a.title)}
            <span class="bar"><i style="width:${done / total * 100}%"></i></span>${done}/${total}
          </summary>
          <p class="muted">${esc(a.summary)}</p>
          <ol class="q-line">${a.quests.map((q) => mainCard(q, ++n, q === next)).join("")}</ol>
        </details>`;
      }).join("")}
      <details class="arc" id="arc-free">
        <summary>언제든 가능한 사이드 퀘스트</summary>
        <p class="muted">순서와 상관없어요. 대부분 워프레임 설계도를 주니까 갖고 싶은 워프레임이 있는 것부터 하세요.</p>
        <div class="q-free">${FREE_SIDES.map((q) => sideCard(q)).join("")}</div>
      </details>
      <details class="arc" id="arc-junction">
        <summary>교차점 공략</summary>
        <p class="muted">행성 사이 관문이에요. 메인 퀘스트 일부는 교차점을 지나야 열리니 막히면 여기부터 보세요.</p>
        <div class="card"><p class="muted">${countDone(junctionKeys)}/${junctionKeys.length} 완료</p>
        <ul class="guides checks">${JUNCTION_GUIDES.map(
          (g) => guideLi(g).replace('<li class="guide">', `<li class="guide"><input type="checkbox" data-id="${esc(`q:${g.url}`)}" aria-label="${esc(g.title)} 완료" ${isDone(`q:${g.url}`) ? "checked" : ""}/> `),
        ).join("")}</ul></div>
      </details>
      <p class="muted small">순서 출처: 공식 <a href="https://www.warframe.com/game/questguide" target="_blank" rel="noreferrer">퀘스트 가이드</a>와 공식 위키. 소개글은 게임 데이터(WFCD warframe-items) 기준이에요.</p>`;
    root.querySelectorAll<HTMLInputElement>("input[type=checkbox][data-id]").forEach((cb) =>
      cb.addEventListener("change", () => {
        const arc = cb.closest<HTMLDetailsElement>(".arc");
        const keep = arc && !arc.querySelector(".q-main.next") ? arc.id : "";
        const saved = setDone(cb.dataset.id!, cb.checked);
        redrawInPlace(root, () => {
          draw();
          if (keep) root.querySelector<HTMLDetailsElement>("#" + keep)!.open = true;
          if (!saved) showSaveFailed(root);
        });
        const upcoming = root.querySelector<HTMLElement>(".q-main.next");
        if (arc && !keep && upcoming && upcoming.closest(".arc")?.id !== arc.id) {
          // 장을 끝내면 그 장이 접히므로 다음 장의 첫 퀘스트로 옮겨 준다
          upcoming.scrollIntoView({ block: "center" });
          upcoming.querySelector<HTMLInputElement>("input[data-id]")?.focus({ preventScroll: true });
        }
      }),
    );
  };
  draw();
}

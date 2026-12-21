import type { Guide } from "../lib/guides";
import type { Step } from "../content/steps";
import { countDone, getMr, getProfile, isDone, setDone } from "../lib/progress";
import { icon } from "../icons";
import { esc, guideLi, redrawInPlace, showSaveFailed } from "../ui";

declare const __HOME__: {
  steps: (Omit<Step, "guides"> & { guides: Guide[]; article: string })[];
  quests: { key: string; name: string }[];
  ranks: number[];
};
const { steps: STEPS, quests, ranks } = __HOME__;

function stepHtml(s: typeof STEPS[number], i: number, current: number): string {
  const guides = s.guides;
  const done = isDone(s.id);
  const state = done ? "done" : i === current ? "current" : "";
  return `<section class="tl-item ${state}" id="${s.id}">
    <div class="tl-node">${done ? icon("check") : icon(s.icon)}</div>
    <div class="card tl-card">
      <div class="tl-head">
        <h2><button class="step-toggle" aria-expanded="${i === current}" aria-controls="${s.id}-body">
          ${esc(s.title.replace(/^\d+\.\s*/, ""))}
        </button></h2>
        <label class="done-toggle"><input type="checkbox" data-id="${s.id}" aria-label="${esc(s.title.replace(/^\d+\.\s*/, ""))} 완료" ${done ? "checked" : ""}/> 완료</label>
      </div>
      <div id="${s.id}-body" ${i === current ? "" : "hidden"}>
        <p>${esc(s.why)}</p>
        <div class="todo-chips">${s.todo.map((t) => `<span class="todo-chip">${icon("check")}${esc(t)}</span>`).join("")}</div>
        <div class="row">
          <a class="btn" href="#read-${s.read}">${icon("book")} ${esc(s.article)} 읽기</a>
          ${s.link ? `<a class="btn ghost" href="${s.link.href}">${esc(s.link.label)} →</a>` : ""}
        </div>
        ${guides.length ? `<details><summary>커뮤니티 공략 ${guides.length}개</summary><ul class="guides">${guides.map((g) => guideLi(g)).join("")}</ul></details>` : ""}
      </div>
    </div>
  </section>`;
}

function ring(done: number, total: number): string {
  const r = 52, c = 2 * Math.PI * r, pct = total ? done / total : 0;
  return `<svg class="ring" viewBox="0 0 120 120" aria-label="진행률 ${Math.round(pct * 100)}%">
    <circle cx="60" cy="60" r="${r}" class="ring-bg"/>
    <circle cx="60" cy="60" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 60 60)"/>
    <text x="60" y="58" text-anchor="middle" class="ring-num">${Math.round(pct * 100)}%</text>
    <text x="60" y="78" text-anchor="middle" class="ring-sub">${done}/${total} 단계</text></svg>`;
}

export function renderHome(root: HTMLElement) {
  const stepIds = STEPS.map((s) => s.id);

  const draw = () => {
    const current = STEPS.findIndex((x) => !isDone(x.id));
    const next = STEPS[current];
    const qp = { done: countDone(quests.map(q => q.key)), total: quests.length, next: quests.find(q => !isDone(q.key))?.name };
    const mr = getMr();
    root.innerHTML = `
      <section class="hero">
        <div class="hero-text">
          <h1>처음 시작하는<br/>워프레임</h1>
          <p>6단계로 배우는 첫 모험</p>
          ${next ? `<a class="next-card" href="#${next.id}">${icon(next.icon, "big")}<span><small>다음 할 일 · STEP ${current + 1}</small><b>${esc(next.title.replace(/^\d+\.\s*/, ""))}</b></span></a>`
            : `<div class="next-card">${icon("check", "big")}<span><small>로드맵 완료!</small><b>이제 원하는 콘텐츠를 즐기면서 강철의 길을 준비해 보세요</b></span></div>`}
        </div>
        <div class="hero-side">
          ${ring(countDone(stepIds), stepIds.length)}
          <a class="mini-bar" href="#quests"><span>메인 퀘스트</span><div class="bar"><i style="width:${(qp.done / qp.total) * 100}%"></i></div><b>${qp.done}/${qp.total}</b></a>
          <a class="pf-link" href="#profile">${icon("user")}${getProfile() ? "내 진행도 보기 →" : "내 계정 진행도 불러오기 →"}</a>
        </div>
      </section>
      <nav class="track">${STEPS.map(
        (x, i) => `<a href="#${x.id}" class="track-node ${isDone(x.id) ? "done" : i === current ? "current" : ""}">${isDone(x.id) ? icon("check") : icon(x.icon)}<span>${x.short}</span></a>`,
      ).join('<i class="track-line"></i>')}</nav>
      <div class="timeline">${STEPS.map((x, i) => stepHtml(x, i, current)).join("")}</div>
      <a class="card quest-link" href="#quests">
        ${icon("scroll", "big")}
        <span><b>퀘스트 순서 보기</b><small>메인 퀘스트 ${qp.done}/${qp.total} 완료${qp.next ? ` · 다음 차례: ${esc(qp.next)}` : ""}</small>
        <em>메인 스토리를 순서대로, 사이드 퀘스트는 열리는 시점에 맞춰 정리했어요.</em></span>
        <i>→</i>
      </a>
      <a class="card quest-link" href="#weapons">
        ${icon("swords", "big")}
        <span><b>무기 성장 가이드</b><small>내 랭크 MR ${mr} · 지금 쓸 수 있는 추천 무기 ${ranks.filter(rank => rank <= mr).length}개</small>
        <em>언제 바꾸고 뭘 쓰면 좋은지 한눈에 볼 수 있어요.</em></span>
        <i>→</i>
      </a>
      <a class="card quest-link" href="#nodes">
        ${icon("star", "big")}
        <span><b>강철의 길 준비</b><small>별자리 지도를 거의 다 깨면 열리는 어려운 모드</small>
        <em>깨야 할 노드를 행성별로 체크할 수 있어요.</em></span>
        <i>→</i>
      </a>`;
    root.querySelectorAll<HTMLButtonElement>(".step-toggle").forEach((button) => {
      const body = root.querySelector<HTMLElement>("#" + button.getAttribute("aria-controls"))!;
      button.onclick = () => {
        body.hidden = !body.hidden;
        button.setAttribute("aria-expanded", String(!body.hidden));
      };
    });
    // 단계 바로가기: 주소(#)를 바꾸지 않고 스크롤만 한다.
    root.querySelectorAll<HTMLAnchorElement>('a[href^="#step-"]').forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const step = root.querySelector(a.getAttribute("href")!);
        step?.querySelector<HTMLButtonElement>('.step-toggle[aria-expanded="false"]')?.click();
        step?.querySelector<HTMLElement>(".step-toggle")?.focus({ preventScroll: true });
        step?.scrollIntoView({ behavior: "smooth", block: "start" });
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

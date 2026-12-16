// 뉴비 가이드: 사이트에서 직접 쓴 설명 글 목록과 본문.
import { ARTICLES, articleById, type Block } from "../content/articles";
import { findGuide, type Guide } from "../lib/guides";
import { icon } from "../icons";
import { esc, guideLi } from "../ui";

function block(b: Block): string {
  if (typeof b === "string") return `<p>${esc(b)}</p>`;
  if ("list" in b) return `<ul class="todo">${b.list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if ("tip" in b) return `<p class="note tip">${icon("bulb")}<span>${esc(b.tip)}</span></p>`;
  if ("warn" in b) return `<p class="note warn">${icon("warn")}<span>${esc(b.warn)}</span></p>`;
  if ("flow" in b)
    return `<div class="flow">${b.flow
      .map((f) => `<div class="flow-box">${icon(f.icon)}<b>${esc(f.label)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ""}</div>`)
      .join('<span class="flow-arrow">→</span>')}</div>`;
  return VISUALS[b.visual]();
}

const PLANETS: [string, string][][] = [
  [["지구", "#4f8fd9"]],
  [["금성", "#e0b36a"], ["수성", "#a9a39a"]],
  [["화성", "#d0643d"], ["포보스", "#8a7e72"], ["세레스", "#7f8d9c"]],
  [["목성", "#d9a679"]],
  [["유로파", "#bcd8ea"], ["토성", "#e6cf8b"]],
  [["천왕성", "#7fd3d3"]],
  [["해왕성", "#4a6de0"]],
  [["명왕성", "#c8b8a8"], ["세드나", "#b6533f"], ["에리스", "#6f8f5a"]],
];

const VISUALS: Record<"planets" | "tiers" | "capacity", () => string> = {
  planets: () => `<div class="planets">${PLANETS.map(
    (group, i) => `<div class="planet-group"><span class="pg-no">${i + 1}</span>${group
      .map(([n, c]) => `<div class="planet"><i style="background:radial-gradient(circle at 35% 30%, #fff8, ${c} 45%, #0006)"></i><span>${n}</span></div>`)
      .join("")}</div>`,
  ).join('<span class="flow-arrow">→</span>')}</div><p class="muted small">같은 칸의 행성은 앞 칸을 열면 대체로 함께 열려요. 실제 연결은 별자리 지도에서 확인하세요.</p>`,
  tiers: () => `<div class="tiers">${[
    ["리스", "Lith", "#b48a5a", "초반"],
    ["메소", "Meso", "#9aa6b5", "중반"],
    ["네오", "Neo", "#d6b24a", "후반"],
    ["액시", "Axi", "#7fd6e0", "최고 등급"],
  ]
    .map(([k, e, c, d]) => `<div class="tier" style="--c:${c}">${icon("relic", "big")}<b>${k}</b><small>${e} · ${d}</small></div>`)
    .join('<span class="flow-arrow">→</span>')}</div>`,
  capacity: () => `<div class="cap">
      <div class="cap-row"><span>기본 (랭크 30)</span><div class="cap-bar"><i style="width:50%"></i></div><b>30</b></div>
      <div class="cap-row"><span>반응로·촉매 장착</span><div class="cap-bar"><i class="gold" style="width:100%"></i></div><b>60</b></div>
      <div class="cap-row"><span>극성 맞는 모드</span><div class="cap-bar"><i class="hit" style="width:25%"></i><i class="ghost" style="width:25%"></i></div><b>용량 절반만 차지</b></div>
    </div>`,
};

export function renderLearn(root: HTMLElement, id?: string) {
  const a = id ? articleById(id) : undefined;
  if (!a) {
    root.innerHTML = `
      <h1>뉴비 가이드</h1>
      <p class="muted">처음 시작할 때 꼭 알아야 할 내용을 짧게 정리했어요. 더 깊은 내용은 각 글 아래의 커뮤니티 공략으로 이어져요.</p>
      <div class="article-grid">${ARTICLES.map(
        (x, i) => `<a class="card article-card" href="#read-${x.id}"><div class="ac-icon">${icon(x.icon)}</div><span class="step-no">${i + 1}</span><h2>${esc(x.title)}</h2><p>${esc(x.summary)}</p></a>`,
      ).join("")}</div>`;
    return;
  }
  const idx = ARTICLES.indexOf(a);
  const prev = ARTICLES[idx - 1];
  const next = ARTICLES[idx + 1];
  const related = a.related.map((t) => findGuide(t)).filter((g): g is Guide => !!g);
  root.innerHTML = `
    <a href="#learn" class="muted">← 뉴비 가이드 목록</a>
    <article class="article">
      <header class="article-head"><div class="ac-icon big">${icon(a.icon)}</div><div><span class="step-no">뉴비 가이드 ${idx + 1}/${ARTICLES.length}</span><h1>${esc(a.title)}</h1><p class="lead">${esc(a.summary)}</p></div></header>
      ${a.sections.map((s) => `<section><h2>${esc(s.h)}</h2>${s.body.map(block).join("")}</section>`).join("")}
      ${a.links?.length ? `<p class="row">${a.links.map((l) => `<a class="btn ghost" href="${l.href}">${esc(l.label)} →</a>`).join("")}</p>` : ""}
    </article>
    ${related.length ? `<section class="card"><h2>더 자세히: 커뮤니티 공략</h2><ul class="guides">${related.map((g) => guideLi(g)).join("")}</ul></section>` : ""}
    <nav class="row between pager">
      ${prev ? `<a href="#read-${prev.id}">← ${esc(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a href="#read-${next.id}">${esc(next.title)} →</a>` : "<span></span>"}
    </nav>`;
}

// 뉴비 가이드: 사이트에서 직접 쓴 설명 글 목록과 본문.
import { ARTICLES, articleById, type Block } from "../content/articles";
import { findGuide, type Guide } from "../lib/guides";
import { esc, guideLi } from "../ui";

function block(b: Block): string {
  if (typeof b === "string") return `<p>${esc(b)}</p>`;
  if ("list" in b) return `<ul class="todo">${b.list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if ("tip" in b) return `<p class="note tip"><b>팁</b> ${esc(b.tip)}</p>`;
  return `<p class="note warn"><b>주의</b> ${esc(b.warn)}</p>`;
}

export function renderLearn(root: HTMLElement, id?: string) {
  const a = id ? articleById(id) : undefined;
  if (!a) {
    root.innerHTML = `
      <h1>뉴비 가이드</h1>
      <p class="muted">처음 시작할 때 꼭 알아야 할 내용을 짧게 정리했어요. 더 깊은 내용은 각 글 아래의 커뮤니티 공략으로 이어져요.</p>
      <div class="article-grid">${ARTICLES.map(
        (x, i) => `<a class="card article-card" href="#read-${x.id}"><span class="muted small">${i + 1}</span><h2>${esc(x.title)}</h2><p>${esc(x.summary)}</p></a>`,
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
      <h1>${esc(a.title)}</h1>
      <p class="lead">${esc(a.summary)}</p>
      ${a.sections.map((s) => `<section><h2>${esc(s.h)}</h2>${s.body.map(block).join("")}</section>`).join("")}
      ${a.links?.length ? `<p class="row">${a.links.map((l) => `<a class="btn ghost" href="${l.href}">${esc(l.label)} →</a>`).join("")}</p>` : ""}
    </article>
    ${related.length ? `<section class="card"><h2>더 자세히: 커뮤니티 공략</h2><ul class="guides">${related.map((g) => guideLi(g)).join("")}</ul></section>` : ""}
    <nav class="row between pager">
      ${prev ? `<a href="#read-${prev.id}">← ${esc(prev.title)}</a>` : "<span></span>"}
      ${next ? `<a href="#read-${next.id}">${esc(next.title)} →</a>` : "<span></span>"}
    </nav>`;
}

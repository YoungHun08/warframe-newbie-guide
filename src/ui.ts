// 아주 작은 화면 그리기 도우미들.
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T>(sel)!;

import { isOld, type Guide } from "./lib/guides";

/** 공략 링크 한 줄 */
export function guideLi(g: Guide, opts: { showWhere?: boolean } = {}): string {
  const where = opts.showWhere ? `<span class="tag">${esc(g.cat || g.tab)}${g.sub ? ` · ${esc(g.sub)}` : ""}</span>` : "";
  const old = isOld(g) ? `<span class="tag warn" title="2년 넘은 글이라 지금과 다를 수 있어요">오래된 글</span>` : "";
  return `<li class="guide"><a href="${esc(g.url)}" target="_blank" rel="noreferrer">${esc(g.title)}</a>
    <span class="meta">${g.date ? esc(g.date) : ""} ${old} ${where}</span></li>`;
}

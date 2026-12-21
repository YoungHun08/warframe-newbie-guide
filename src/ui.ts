import { esc } from "./lib/format";
export { esc };

export const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) =>
  root.querySelector<T>(sel)!;

import { HERE } from "./lib/in-app";
import { isOld } from "./lib/guide-date";
import type { Guide } from "./lib/guides";
import { icon, imgUrl } from "./icons";

/** 화면을 옮겼을 때 키보드·낭독기 위치도 새 제목으로 옮긴다. 스크롤은 건드리지 않는다. */
export function focusOn(el: HTMLElement | null) {
  if (!el) return;
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}

/** 체크 기록을 저장하지 못했을 때 화면 맨 위에 알린다 (다시 그려도 사라지지 않게 그린 뒤에 부른다). */
export function showSaveFailed(root: HTMLElement) {
  root.querySelector(".save-failed")?.remove();
  const p = document.createElement("p");
  p.className = "pf-msg error save-failed";
  p.setAttribute("role", "alert");
  p.textContent =
    `${HERE}에서 저장이 막혀 있어서 방금 바꾼 내용을 기록하지 못했어요. 시크릿 모드이거나 사이트 데이터 저장이 꺼져 있는지 확인해 주세요.`;
  root.prepend(p);
}

/**
 * 체크박스를 누른 뒤 화면을 다시 그릴 때, 보던 자리를 지킨다:
 * 스크롤 위치, 펼쳐 둔 설명·공략(<details>), 누르던 체크박스의 키보드 포커스.
 * 퀘스트 장(.arc)은 진행도에 따라 접히므로 화면 쪽에서 정한다.
 */
export function redrawInPlace(root: HTMLElement, draw: () => void) {
  const y = window.scrollY;
  const focused = (document.activeElement as HTMLElement | null)?.dataset?.id;
  const details = () => [...root.querySelectorAll<HTMLDetailsElement>("details:not(.arc)")];
  const open = details().map((d) => d.open);
  draw();
  details().forEach((d, i) => (d.open = open[i] ?? false));
  if (focused) [...root.querySelectorAll<HTMLElement>("[data-id]")].find((e) => e.dataset.id === focused)?.focus({ preventScroll: true });
  window.scrollTo(0, y);
}

/** 공략 링크 한 줄 */
export function guideLi(g: Guide, opts: { showWhere?: boolean } = {}): string {
  const where = opts.showWhere ? `<span class="tag">${esc(g.cat || g.tab)}${g.sub ? ` · ${esc(g.sub)}` : ""}</span>` : "";
  const old = isOld(g) ? `<span class="tag warn" title="2년 넘은 글이라 지금과 다를 수 있어요">오래된 글</span>` : "";
  return `<li class="guide"><a href="${esc(g.url)}" target="_blank" rel="noreferrer">${esc(g.title)}</a>
    <span class="meta">${g.date ? esc(g.date) : ""} ${old} ${where}</span></li>`;
}

/** 이미지가 없거나 로드에 실패하면 종류 아이콘을 표시한다. */
export function pic(img: string | undefined, cls = "pic", symbol = "helmet"): string {
  return `<div class="${cls}">${icon(symbol)}${img ? `<img src="${imgUrl(img)}" alt="" loading="lazy"/>` : ""}</div>`;
}

import { CAT_LABEL, fmtXp, matchItem, VARIANT_LABEL, type XpRow } from "../../lib/profile-items";
import { FRAMES } from "../../lib/frame-names";
import { icon } from "../../icons";
import { esc } from "../../ui";

export const fmt = (n: number) => n.toLocaleString("en-US");

export function junctionBadges(list: string[]): string {
  if (!list.length) return `<p class="muted small">통과한 교차점 기록이 없어요.</p>`;
  return `<div class="pf-junctions">${list.map((p) => `<span class="pf-jx">${icon("check")}${esc(p)}</span>`).join("")}</div>`;
}

/** 장비 목록. linkable이 false면(저장 전 확인 화면) 다른 화면으로 가는 링크를 만들지 않는다. */
export function equipList(rows: XpRow[], linkable: boolean): string {
  const li = (r: XpRow) => {
    const it = r.item!;
    const fi = it.c === "frame" ? FRAMES.indexOf(it.k) : -1;
    const name = linkable && fi >= 0 ? `<a href="#frame-${fi}">${esc(it.k)}</a>` : `<b>${esc(it.k)}</b>`;
    return `<li data-i="${rows.indexOf(r)}"><div class="pf-eq-name">${name}<small>${esc(it.e)} · ${CAT_LABEL[it.c]}${it.v ? ` · ${VARIANT_LABEL[it.v]}` : ""}</small></div><span class="pf-xp">${fmtXp(r.xp)}</span></li>`;
  };
  const frames = rows.filter((r) => r.item!.c === "frame");
  const weapons = rows.filter((r) => r.item!.c !== "frame");
  const col = (title: string, ic: string, list: XpRow[]) =>
    `<div class="pf-eq-col"><h3>${icon(ic)}${title} <small class="muted">${list.length}개</small></h3>
      <ul class="pf-eq">${list.map(li).join("") || '<li class="muted">기록이 없어요.</li>'}</ul></div>`;
  return `<input type="search" class="pf-search" placeholder="장비 이름 검색 (한국어·영어)" aria-label="장비 이름 검색"/>
    <p class="muted small pf-eq-none" hidden>검색 결과가 없어요.</p>
    <div class="pf-eq-cols">${col("워프레임", "helmet", frames)}${col("무기", "swords", weapons)}</div>`;
}

export function bindSearch(root: HTMLElement, rows: XpRow[]) {
  const input = root.querySelector<HTMLInputElement>(".pf-search");
  if (!input) return;
  input.addEventListener("input", () => {
    let shown = 0;
    root.querySelectorAll<HTMLElement>(".pf-eq li[data-i]").forEach((li) => {
      const ok = matchItem(rows[+li.dataset.i!], input.value);
      li.hidden = !ok;
      if (ok) shown++;
    });
    root.querySelector<HTMLElement>(".pf-eq-none")!.hidden = shown > 0;
  });
}

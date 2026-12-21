// 공략 찾기: 1,100여 개 공략 링크를 검색/분류별로 본다.
import { GUIDES, searchGuides, TABS, type GuideQuery } from "../lib/guides";
import { $, esc, guideLi } from "../ui";

const PAGE = 60;

// 검색 상태는 주소(#)에 넣지 않고 이 변수에 둔다. 다른 페이지에 다녀와도 유지된다.
const q: GuideQuery = { text: "", tab: "", cat: "", sort: "sheet" };

export function renderGuides(root: HTMLElement) {
  let shown = PAGE;

  root.innerHTML = `
    <h1>공략 찾기</h1>
    <div class="filters card">
      <input id="q" type="search" aria-label="공략 검색" placeholder="예: 크레딧, 니드, 리벤, 평원 낚시" value="${esc(q.text ?? "")}" autofocus />
      <div class="chips" id="tabs" role="group" aria-label="공략 종류"></div>
      <div class="row">
        <select id="cat" aria-label="분류"><option value="">모든 분류</option></select>
        <label class="inline"><input type="checkbox" id="newest" ${q.sort === "newest" ? "checked" : ""}/> 최신 글 먼저</label>
      </div>
    </div>
    <p id="count" class="muted" role="status"></p>
    <ul id="list" class="guides big"></ul>
    <button id="more" class="btn ghost" hidden>더 보기</button>`;

  const tabsEl = $("#tabs", root);
  const catEl = $<HTMLSelectElement>("#cat", root);

  const drawTabs = () => {
    tabsEl.innerHTML = ["", ...TABS]
      .map((t) => `<button class="chip ${t === q.tab ? "on" : ""}" data-tab="${esc(t)}" aria-pressed="${t === q.tab}">${t ? esc(t) : "전체"}</button>`)
      .join("");
    tabsEl.querySelectorAll<HTMLButtonElement>("button").forEach((b) =>
      b.addEventListener("click", () => {
        q.tab = b.dataset.tab!;
        q.cat = "";
        update();
        [...tabsEl.querySelectorAll("button")].find((x) => x.dataset.tab === q.tab)?.focus({ preventScroll: true });
      }),
    );
    const cats = [...new Set(GUIDES.filter((g) => !q.tab || g.tab === q.tab).map((g) => g.cat).filter(Boolean))];
    catEl.innerHTML = `<option value="">모든 분류</option>` + cats.map((c) => `<option ${c === q.cat ? "selected" : ""}>${esc(c)}</option>`).join("");
  };

  const drawList = () => {
    const found = searchGuides(GUIDES, q);
    $("#count", root).textContent = `${found.length.toLocaleString()}개 공략`;
    $("#list", root).innerHTML = found.slice(0, shown).map((g) => guideLi(g, { showWhere: true })).join("") ||
      `<li class="muted">찾는 공략이 없어요. 다른 단어로 검색해 보세요.</li>`;
    $("#more", root).hidden = found.length <= shown;
  };

  const update = () => {
    shown = PAGE;
    drawTabs();
    drawList();
  };

  $<HTMLInputElement>("#q", root).addEventListener("input", (e) => {
    q.text = (e.target as HTMLInputElement).value;
    update();
  });
  catEl.addEventListener("change", () => {
    q.cat = catEl.value;
    update();
  });
  $<HTMLInputElement>("#newest", root).addEventListener("change", (e) => {
    q.sort = (e.target as HTMLInputElement).checked ? "newest" : "sheet";
    drawList();
  });
  $("#more", root).addEventListener("click", () => {
    shown += PAGE;
    drawList();
  });
  drawTabs();
  drawList();
}

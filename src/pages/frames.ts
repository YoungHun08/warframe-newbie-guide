// 워프레임: 이름을 고르면 부품 획득처와 모딩글을 한 번에 보여준다.
import tables from "../data/tables.json";
import { GUIDES, norm } from "../lib/guides";
import { $, esc, guideLi } from "../ui";

interface FrameSource {
  name: string;
  blueprint: string | null;
  neuroptics: string | null;
  chassis: string | null;
  systems: string | null;
}
const SOURCES = tables.frames as FrameSource[];
const MOD_TAB = "워프레임 모딩";

/** 모딩글이 있거나 획득처가 있는 모든 워프레임 이름 */
function allFrames(): string[] {
  const names = new Set<string>(SOURCES.map((f) => f.name));
  for (const g of GUIDES) if (g.tab === MOD_TAB && g.cat && g.cat !== "기타 모딩") names.add(g.cat);
  return [...names].sort((a, b) => a.localeCompare(b, "ko"));
}

export const FRAMES = allFrames();

export function renderFrames(root: HTMLElement, index?: number) {
  const frames = FRAMES;
  const name = index === undefined ? undefined : frames[index];
  if (!name) {
    root.innerHTML = `
      <h1>워프레임</h1>
      <p class="muted">워프레임을 누르면 부품(설계도, 뉴로옵틱스, 섀시, 시스템)을 어디서 얻는지와 커뮤니티 모딩글을 볼 수 있어요.</p>
      <input id="ff" type="search" placeholder="워프레임 이름 검색" class="card" />
      <div class="frame-grid" id="grid"></div>`;
    const draw = (f: string) => {
      $("#grid", root).innerHTML = frames
        .filter((n) => norm(n).includes(norm(f)))
        .map((n) => `<a class="frame" href="#frame-${frames.indexOf(n)}">${esc(n)}</a>`)
        .join("");
    };
    $<HTMLInputElement>("#ff", root).addEventListener("input", (e) => draw((e.target as HTMLInputElement).value));
    draw("");
    return;
  }

  const src = SOURCES.find((f) => f.name === name);
  const all = GUIDES.filter((g) => g.tab === MOD_TAB && g.cat === name);
  const wiki = all.find((g) => g.sub === "공식 위키");
  const builds = all.filter((g) => g.sub !== "공식 위키" && g.sub !== "주요 패치");
  // 다른 탭에서 이 워프레임 이름이 제목에 들어간 글 (공략, 연구 등)
  const related = GUIDES.filter((g) => g.tab !== MOD_TAB && norm(g.title).includes(norm(name))).slice(0, 15);

  const part = (label: string, v: string | null) => `<tr><th>${label}</th><td>${v ? esc(v) : '<span class="muted">정보 없음</span>'}</td></tr>`;
  root.innerHTML = `
    <a href="#frames" class="muted">← 워프레임 목록</a>
    <h1>${esc(name)}</h1>
    <div class="cols">
      <section class="card">
        <h2>얻는 곳 (일반 버전)</h2>
        ${src ? `<table class="parts">${part("설계도", src.blueprint)}${part("뉴로옵틱스", src.neuroptics)}${part("섀시", src.chassis)}${part("시스템", src.systems)}</table>`
          : `<p class="muted">획득처 정보가 아직 없어요.</p>`}
        ${wiki ? `<p><a href="${esc(wiki.url)}" target="_blank" rel="noreferrer">공식 위키에서 자세히 보기 →</a></p>` : ""}
      </section>
      <section class="card">
        <h2>모딩글 ${builds.length}개</h2>
        <p class="muted small">날짜가 최신일수록 지금 패치에 맞을 가능성이 높아요. 취향과 용도에 맞게 고르세요.</p>
        <ul class="guides">${builds.map((g) => guideLi(g)).join("") || '<li class="muted">모딩글이 없어요.</li>'}</ul>
      </section>
    </div>
    ${related.length ? `<section class="card"><h2>관련 글</h2><ul class="guides">${related.map((g) => guideLi(g, { showWhere: true })).join("")}</ul></section>` : ""}`;
}

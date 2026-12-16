// 워프레임: 공식 한국어 설명·어빌리티·능력치·부품 드랍(공개 데이터)과 커뮤니티 획득처·모딩글을 한 화면에.
import official from "../data/frames-official.json";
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
interface Official {
  en: string;
  ko: string;
  prime: boolean;
  desc: string;
  passive: string;
  abilities: { name: string; desc: string }[];
  stats: { health: number; shield: number; armor: number; energy: number; sprint: number };
  mr: number;
  released: string;
  wiki: string;
  parts: { part: string; drops: { where: string; chance: number }[] }[];
}
const SOURCES = tables.frames as FrameSource[];
const OFFICIAL = official.frames as Official[];
const MOD_TAB = "워프레임 모딩";
const NOT_FRAME = new Set(["기타 모딩", "작성일자"]);

function allFrames(): string[] {
  const names = new Set<string>(OFFICIAL.map((f) => f.ko));
  for (const f of SOURCES) names.add(f.name);
  for (const g of GUIDES) if (g.tab === MOD_TAB && g.cat && !NOT_FRAME.has(g.cat)) names.add(g.cat);
  return [...names].sort((a, b) => a.localeCompare(b, "ko"));
}
export const FRAMES = allFrames();

let showPrimes = false;

export function renderFrames(root: HTMLElement, index?: number) {
  const name = index === undefined ? undefined : FRAMES[index];
  if (!name) return renderList(root);

  const off = OFFICIAL.find((f) => f.ko === name);
  const base = name.replace(/ 프라임$/, "");
  const src = SOURCES.find((f) => f.name === base);
  const all = GUIDES.filter((g) => g.tab === MOD_TAB && g.cat === base);
  const wiki = all.find((g) => g.sub === "공식 위키")?.url ?? off?.wiki;
  const builds = all.filter((g) => g.sub !== "공식 위키" && g.sub !== "주요 패치");
  const related = GUIDES.filter((g) => g.tab !== MOD_TAB && norm(g.title).includes(norm(base))).slice(0, 15);
  const primeIdx = FRAMES.indexOf(`${base} 프라임`);
  const baseIdx = FRAMES.indexOf(base);

  const part = (label: string, v: string | null) => `<tr><th>${label}</th><td>${v ? esc(v) : '<span class="muted">정보 없음</span>'}</td></tr>`;
  const stat = (label: string, v: number | string) => `<div><span class="muted small">${label}</span><strong>${esc(String(v))}</strong></div>`;

  root.innerHTML = `
    <a href="#frames" class="muted">← 워프레임 목록</a>
    <div class="row between">
      <h1>${esc(name)} ${off ? `<span class="muted small">${esc(off.en)}</span>` : ""}</h1>
      ${name !== base && baseIdx >= 0 ? `<a class="btn ghost" href="#frame-${baseIdx}">일반 ${esc(base)} 보기</a>` : primeIdx >= 0 ? `<a class="btn ghost" href="#frame-${primeIdx}">${esc(base)} 프라임 보기</a>` : ""}
    </div>
    ${off ? `
      <section class="card">
        <p class="lead">${esc(off.desc)}</p>
        <div class="stats">
          ${stat("체력", off.stats.health)}${stat("실드", off.stats.shield)}${stat("방어력", off.stats.armor)}${stat("에너지", off.stats.energy)}${stat("필요 마스터리", off.mr)}
        </div>
        ${off.passive ? `<p><b>패시브</b> ${esc(off.passive)}</p>` : ""}
        <ol class="abilities">${off.abilities.map((a) => `<li><b>${esc(a.name)}</b><br/><span>${esc(a.desc)}</span></li>`).join("")}</ol>
        <p class="muted small">설명과 능력치는 게임 데이터(WFCD warframe-items) 기준이에요.</p>
      </section>` : ""}
    <div class="cols">
      <section class="card">
        <h2>얻는 곳</h2>
        ${src && name === base ? `<table class="parts">${part("설계도", src.blueprint)}${part("뉴로옵틱스", src.neuroptics)}${part("섀시", src.chassis)}${part("시스템", src.systems)}</table>` : ""}
        ${off && off.parts.some((p) => p.drops.length) ? `<h3>부품 드랍 확률</h3><table class="parts">${off.parts
          .filter((p) => p.drops.length)
          .map((p) => `<tr><th>${esc(p.part)}</th><td>${p.drops.map((d) => `${esc(d.where)} <span class="muted">${d.chance}%</span>`).join("<br/>")}</td></tr>`)
          .join("")}</table>` : ""}
        ${!src && !(off && off.parts.some((p) => p.drops.length)) ? '<p class="muted">획득처 정보가 아직 없어요.</p>' : ""}
        ${wiki ? `<p><a href="${esc(wiki)}" target="_blank" rel="noreferrer">공식 위키에서 자세히 보기 →</a></p>` : ""}
      </section>
      <section class="card">
        <h2>커뮤니티 모딩글 ${builds.length}개</h2>
        <p class="muted small">날짜가 최신일수록 지금 패치에 맞을 가능성이 높아요. 원글로 연결돼요.</p>
        <ul class="guides">${builds.map((g) => guideLi(g)).join("") || '<li class="muted">모딩글이 없어요.</li>'}</ul>
      </section>
    </div>
    ${related.length ? `<section class="card"><h2>관련 글</h2><ul class="guides">${related.map((g) => guideLi(g, { showWhere: true })).join("")}</ul></section>` : ""}`;
}

function renderList(root: HTMLElement) {
  root.innerHTML = `
    <h1>워프레임</h1>
    <p class="muted">워프레임을 누르면 어빌리티, 능력치, 부품 얻는 곳, 커뮤니티 모딩글을 한 화면에서 볼 수 있어요.</p>
    <div class="row">
      <input id="ff" type="search" placeholder="워프레임 이름 검색" />
      <label class="inline"><input type="checkbox" id="primes" ${showPrimes ? "checked" : ""}/> 프라임도 보기</label>
    </div>
    <div class="frame-grid" id="grid"></div>`;
  const input = $<HTMLInputElement>("#ff", root);
  const draw = () => {
    const f = norm(input.value);
    $("#grid", root).innerHTML = FRAMES.map((n, i) => [n, i] as const)
      .filter(([n]) => (showPrimes || !n.endsWith(" 프라임")) && norm(n).includes(f))
      .map(([n, i]) => `<a class="frame" href="#frame-${i}">${esc(n)}</a>`)
      .join("");
  };
  input.addEventListener("input", draw);
  $<HTMLInputElement>("#primes", root).addEventListener("change", (e) => {
    showPrimes = (e.target as HTMLInputElement).checked;
    draw();
  });
  draw();
}

// 시작 로드맵: 뉴비가 순서대로 따라갈 단계와 퀘스트 체크리스트.
import quests from "../data/quests-official.json";
import { articleById } from "../content/articles";
import { findGuide, GUIDES, type Guide } from "../lib/guides";
import { countDone, isDone, setDone } from "../lib/progress";
import { icon } from "../icons";
import { esc, guideLi } from "../ui";

interface Step {
  id: string;
  title: string;
  why: string;
  todo: string[];
  /** 공략 제목 일부. 시트에서 찾지 못하면 건너뛴다. */
  guides: string[];
  link?: { href: string; label: string };
  /** 사이트 안 뉴비 가이드 글 id */
  read: string;
  icon: string;
  short: string;
}

const STEPS: Step[] = [
  {
    id: "step-tutorial",
    icon: "ship",
    short: "튜토리얼",
    read: "basics",
    title: "1. 튜토리얼과 첫 워프레임",
    why: "처음 받는 워프레임과 무기로 기본 조작, 함선(오비터) 메뉴, 별자리 지도를 익히는 단계예요.",
    todo: ["튜토리얼 '각성' 끝내기", "'보어의 전리품'까지 진행해서 지구로 가기", "용어가 헷갈리면 용어 정리 글 열어두기"],
    guides: ["튜토리얼 - 각성", "보어의 전리품", "게임 시스템 이해하기", "인포그래픽으로 배우는", "용어 및 줄임말 정리 (1)", "자주 묻는 뉴비 질문"],
  },
  {
    id: "step-junctions",
    icon: "planet",
    short: "교차점",
    read: "junctions",
    title: "2. 교차점을 뚫어서 별자리 지도 넓히기",
    why: "교차점(행성 사이의 관문)을 깨야 다음 행성이 열려요. 새 자원과 워프레임 부품도 행성마다 달라요.",
    todo: ["금성·수성 교차점", "화성·포보스·세레스", "목성 → 유로파·토성 → 천왕성 → 해왕성 → 명왕성·세드나"],
    guides: ["교차점 - 금성", "교차점 - 화성", "교차점 - 목성", "교차점 - 유로파", "교차점 - 천왕성", "교차점 - 해왕성", "교차점 - 명왕성", "맵 길 찾기 팁"],
  },
  {
    id: "step-modding",
    icon: "mod",
    short: "모딩",
    read: "modding",
    title: "3. 모딩 기초 익히기",
    why: "워프레임은 장비 레벨보다 '모드' 조합이 강함을 결정해요. 처음엔 범용 모드 몇 개만 잘 올려도 충분해요.",
    todo: ["체력·실드·방어력 모드 장착", "무기에 피해량·멀티샷 모드 장착", "엔도와 크레딧은 아껴서 핵심 모드에만 쓰기"],
    guides: ["뉴비는 모딩을 어떻게", "뉴비용 범용 모드 모음", "워프레임 모딩 가이드 - 워프레임", "주, 보조 무기 모딩 가이드", "뉴비를 위한 상위모드 투자", "속성에 대해 알아보자"],
  },
  {
    id: "step-resources",
    icon: "crystal",
    short: "자원",
    read: "resources",
    title: "4. 자원과 크레딧 모으기",
    why: "워프레임과 무기를 만들 때마다 자원이 필요해요. 어디서 무엇이 나오는지 알면 시간이 크게 줄어요.",
    todo: ["부족한 자원이 나오는 행성 확인", "크레딧·엔도 파밍 방법 하나 익히기", "초반에 만들기 쉬운 워프레임 하나 노리기"],
    guides: ["뉴비용 가이드 - 자원 파밍", "오픈월드 제외 성계 자원", "크레딧 파밍 종류 정리", "초반에 파밍 및 제작 쉬운 워프레임", "워프레임별 1줄 요약", "무기 선택"],
    link: { href: "#frames", label: "워프레임별 부품 획득처 보기" },
  },
  {
    id: "step-plat",
    icon: "coin",
    short: "플래티넘",
    read: "trading",
    title: "5. 플래티넘과 거래",
    why: "플래티넘은 다른 유저와 거래해서도 벌 수 있어요. 대신 나중에 재료로 쓰이는 무기를 팔면 다시 구해야 해요.",
    todo: ["팔기 전에 '재료 무기' 목록 확인", "마켓 규정 읽기", "현질한다면 효율표 보고 할인 쿠폰과 함께 사기"],
    guides: ["마켓 이용 가이드", "마켓 규정", "플래 벌기 가이드", "플래 효율적 소비 가이드", "플래 현질 효율표", "영어 울렁증"],
    link: { href: "#tools", label: "팔면 안 되는 재료 무기 확인" },
  },
  {
    id: "step-routine",
    icon: "calendar",
    short: "루틴",
    read: "routine",
    title: "6. 매일·매주 할 일 루틴 만들기",
    why: "매일 초기화되는 평판, 매주 보상이 있는 미션을 챙기면 성장이 빨라요.",
    todo: ["일간·주간 체크리스트 훑어보기", "신디케이트(평판) 하나 고르기", "강철의 길·중재 해금 조건 알아두기"],
    guides: ["주간/일간 체크리스트", "숙제 정리", "강철의 길, 중재 해금", "마스터리 랭크와 경험치"],
    link: { href: "#live", label: "지금 열린 침공·바로 키티어 보기" },
  },
];

const QUEST_SUBS = ["메인 퀘스트", "교차점", "사이드 퀘스트"];

function stepHtml(s: Step, i: number, current: number): string {
  const guides = s.guides.map((t) => findGuide(t)).filter((g): g is Guide => !!g);
  const done = isDone(s.id);
  const state = done ? "done" : i === current ? "current" : "";
  return `<section class="tl-item ${state}" id="${s.id}">
    <div class="tl-node">${done ? icon("check") : icon(s.icon)}</div>
    <div class="card tl-card">
      <div class="tl-head">
        <div><span class="step-no">STEP ${i + 1}</span><h2>${esc(s.title.replace(/^\d+\.\s*/, ""))}</h2></div>
        <label class="done-toggle"><input type="checkbox" data-id="${s.id}" ${done ? "checked" : ""}/> 완료</label>
      </div>
      <p>${esc(s.why)}</p>
      <div class="todo-chips">${s.todo.map((t) => `<span class="todo-chip">${icon("check")}${esc(t)}</span>`).join("")}</div>
      <div class="row">
        <a class="btn" href="#read-${s.read}">${icon("book")} ${esc(articleById(s.read)?.title ?? "")} 읽기</a>
        ${s.link ? `<a class="btn ghost" href="${s.link.href}">${esc(s.link.label)} →</a>` : ""}
      </div>
      ${guides.length ? `<details><summary>커뮤니티 공략 ${guides.length}개</summary><ul class="guides">${guides.map((g) => guideLi(g)).join("")}</ul></details>` : ""}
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

function questLabel(g: Guide): string {
  // "워프레임 뉴비 가이드 (메인 퀘스트 - 새로운 전쟁 2)" -> "새로운 전쟁"
  const m = g.title.match(/\((?:튜토리얼|메인 퀘스트|사이드 퀘스트|교차점) - ([^)]+)\)/);
  if (m) return m[1].replace(/ \d+$/, "");
  const q = QUEST_INFO.find((x) => g.title.startsWith(x.ko));
  return q ? q.ko : g.title;
}

const QUEST_INFO = quests as { en: string; ko: string; desc: string }[];

interface QuestItem {
  sub: string;
  name: string;
  desc?: string;
  guides: Guide[];
}

/** 시트의 퀘스트 공략 글을 퀘스트 단위로 묶고, 공식 퀘스트 설명을 붙인다. */
function questItems(list: Guide[]): QuestItem[] {
  const out: QuestItem[] = [];
  for (const g of list) {
    const name = questLabel(g);
    const prev = out.find((q) => q.sub === g.sub && q.name === name);
    if (prev) prev.guides.push(g);
    else out.push({ sub: g.sub, name, desc: QUEST_INFO.find((q) => q.ko === name)?.desc, guides: [g] });
  }
  return out;
}

export function renderHome(root: HTMLElement) {
  const items = questItems(GUIDES.filter((g) => QUEST_SUBS.includes(g.sub) && g.tab.startsWith("뉴비")));
  // 체크 기록 키는 첫 공략글 주소 (이전 버전과 호환)
  const questIds = items.map((q) => `q:${q.guides[0].url}`);
  const stepIds = STEPS.map((s) => s.id);

  const draw = () => {
    const current = STEPS.findIndex((x) => !isDone(x.id));
    const next = STEPS[current];
    const qDone = countDone(questIds);
    root.innerHTML = `
      <section class="hero">
        <div class="hero-text">
          <h1>처음 시작했다면<br/>여기부터 따라오세요</h1>
          <p>워프레임은 할 게 많아서 처음엔 막막해요. 6단계만 차례로 끝내면 혼자서도 길을 찾을 수 있어요.</p>
          ${next ? `<a class="next-card" href="#${next.id}">${icon(next.icon, "big")}<span><small>다음 할 일 · STEP ${current + 1}</small><b>${esc(next.title.replace(/^\d+\.\s*/, ""))}</b></span></a>`
            : `<div class="next-card">${icon("check", "big")}<span><small>로드맵 완료!</small><b>이제 스틸 패스와 원하는 콘텐츠를 즐겨보세요</b></span></div>`}
        </div>
        <div class="hero-side">
          ${ring(countDone(stepIds), stepIds.length)}
          <div class="mini-bar"><span>퀘스트</span><div class="bar"><i style="width:${(qDone / questIds.length) * 100}%"></i></div><b>${qDone}/${questIds.length}</b></div>
        </div>
      </section>
      <nav class="track">${STEPS.map(
        (x, i) => `<a href="#${x.id}" class="track-node ${isDone(x.id) ? "done" : i === current ? "current" : ""}">${isDone(x.id) ? icon("check") : icon(x.icon)}<span>${x.short}</span></a>`,
      ).join('<i class="track-line"></i>')}</nav>
      <div class="timeline">${STEPS.map((x, i) => stepHtml(x, i, current)).join("")}</div>
      <section class="card">
        <h2>퀘스트 순서 체크리스트</h2>
        <p class="muted">메인 퀘스트는 위에서부터 순서대로 진행돼요. 퀘스트 이름을 누르면 게임 속 소개와 공략글이 펼쳐져요.
        <a href="#read-quests">퀘스트 순서와 스토리 읽기</a></p>
        ${QUEST_SUBS.map((sub) => {
          const qs = items.filter((q) => q.sub === sub);
          return `<h3>${sub}</h3><ol class="quests">${qs
            .map((q) => {
              const id = `q:${q.guides[0].url}`;
              return `<li><details><summary><input type="checkbox" data-id="${esc(id)}" ${isDone(id) ? "checked" : ""}/> <b>${esc(q.name)}</b></summary>
                ${q.desc ? `<p class="quest-desc">${esc(q.desc)}</p>` : ""}
                <ul class="guides">${q.guides.map((g) => guideLi(g)).join("")}</ul></details></li>`;
            })
            .join("")}</ol>`;
        }).join("")}
      </section>`;
    // 단계 바로가기: 주소(#)를 바꾸지 않고 스크롤만 한다.
    root.querySelectorAll<HTMLAnchorElement>('a[href^="#step-"]').forEach((a) =>
      a.addEventListener("click", (e) => {
        e.preventDefault();
        root.querySelector(a.getAttribute("href")!)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }),
    );
    root.querySelectorAll<HTMLInputElement>("input[type=checkbox][data-id]").forEach((cb) =>
      cb.addEventListener("change", () => {
        setDone(cb.dataset.id!, cb.checked);
        const y = window.scrollY;
        draw();
        window.scrollTo(0, y);
      }),
    );
  };
  draw();
}

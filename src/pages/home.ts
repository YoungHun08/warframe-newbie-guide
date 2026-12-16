// 시작 로드맵: 뉴비가 순서대로 따라갈 단계와 퀘스트 체크리스트.
import quests from "../data/quests-official.json";
import { articleById } from "../content/articles";
import { findGuide, GUIDES, type Guide } from "../lib/guides";
import { countDone, isDone, setDone } from "../lib/progress";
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
}

const STEPS: Step[] = [
  {
    id: "step-tutorial",
    read: "basics",
    title: "1. 튜토리얼과 첫 워프레임",
    why: "처음 받는 워프레임과 무기로 기본 조작, 함선(오비터) 메뉴, 별자리 지도를 익히는 단계예요.",
    todo: ["튜토리얼 '각성' 끝내기", "'보어의 전리품'까지 진행해서 지구로 가기", "용어가 헷갈리면 용어 정리 글 열어두기"],
    guides: ["튜토리얼 - 각성", "보어의 전리품", "게임 시스템 이해하기", "인포그래픽으로 배우는", "용어 및 줄임말 정리 (1)", "자주 묻는 뉴비 질문"],
  },
  {
    id: "step-junctions",
    read: "junctions",
    title: "2. 교차점을 뚫어서 별자리 지도 넓히기",
    why: "교차점(행성 사이의 관문)을 깨야 다음 행성이 열려요. 새 자원과 워프레임 부품도 행성마다 달라요.",
    todo: ["금성·수성 교차점", "화성·포보스·세레스", "목성 → 유로파·토성 → 천왕성 → 해왕성 → 명왕성·세드나"],
    guides: ["교차점 - 금성", "교차점 - 화성", "교차점 - 목성", "교차점 - 유로파", "교차점 - 천왕성", "교차점 - 해왕성", "교차점 - 명왕성", "맵 길 찾기 팁"],
  },
  {
    id: "step-modding",
    read: "modding",
    title: "3. 모딩 기초 익히기",
    why: "워프레임은 장비 레벨보다 '모드' 조합이 강함을 결정해요. 처음엔 범용 모드 몇 개만 잘 올려도 충분해요.",
    todo: ["체력·실드·방어력 모드 장착", "무기에 피해량·멀티샷 모드 장착", "엔도와 크레딧은 아껴서 핵심 모드에만 쓰기"],
    guides: ["뉴비는 모딩을 어떻게", "뉴비용 범용 모드 모음", "워프레임 모딩 가이드 - 워프레임", "주, 보조 무기 모딩 가이드", "뉴비를 위한 상위모드 투자", "속성에 대해 알아보자"],
  },
  {
    id: "step-resources",
    read: "resources",
    title: "4. 자원과 크레딧 모으기",
    why: "워프레임과 무기를 만들 때마다 자원이 필요해요. 어디서 무엇이 나오는지 알면 시간이 크게 줄어요.",
    todo: ["부족한 자원이 나오는 행성 확인", "크레딧·엔도 파밍 방법 하나 익히기", "초반에 만들기 쉬운 워프레임 하나 노리기"],
    guides: ["뉴비용 가이드 - 자원 파밍", "오픈월드 제외 성계 자원", "크레딧 파밍 종류 정리", "초반에 파밍 및 제작 쉬운 워프레임", "워프레임별 1줄 요약", "무기 선택"],
    link: { href: "#frames", label: "워프레임별 부품 획득처 보기" },
  },
  {
    id: "step-plat",
    read: "trading",
    title: "5. 플래티넘과 거래",
    why: "플래티넘은 다른 유저와 거래해서도 벌 수 있어요. 대신 나중에 재료로 쓰이는 무기를 팔면 다시 구해야 해요.",
    todo: ["팔기 전에 '재료 무기' 목록 확인", "마켓 규정 읽기", "현질한다면 효율표 보고 할인 쿠폰과 함께 사기"],
    guides: ["마켓 이용 가이드", "마켓 규정", "플래 벌기 가이드", "플래 효율적 소비 가이드", "플래 현질 효율표", "영어 울렁증"],
    link: { href: "#tools", label: "팔면 안 되는 재료 무기 확인" },
  },
  {
    id: "step-routine",
    read: "routine",
    title: "6. 매일·매주 할 일 루틴 만들기",
    why: "매일 초기화되는 평판, 매주 보상이 있는 미션을 챙기면 성장이 빨라요.",
    todo: ["일간·주간 체크리스트 훑어보기", "신디케이트(평판) 하나 고르기", "강철의 길·중재 해금 조건 알아두기"],
    guides: ["주간/일간 체크리스트", "숙제 정리", "강철의 길, 중재 해금", "마스터리 랭크와 경험치"],
    link: { href: "#live", label: "지금 열린 침공·바로 키티어 보기" },
  },
];

const QUEST_SUBS = ["메인 퀘스트", "교차점", "사이드 퀘스트"];

function stepHtml(s: Step): string {
  const guides = s.guides.map((t) => findGuide(t)).filter((g): g is Guide => !!g);
  const done = isDone(s.id);
  return `<section class="card step ${done ? "done" : ""}">
    <label class="step-head"><input type="checkbox" data-id="${s.id}" ${done ? "checked" : ""}/> <h2>${esc(s.title)}</h2></label>
    <p>${esc(s.why)}</p>
    <ul class="todo">${s.todo.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
    ${guides.length ? `<details ${done ? "" : "open"}><summary>참고할 공략 ${guides.length}개</summary><ul class="guides">${guides.map((g) => guideLi(g)).join("")}</ul></details>` : ""}
    <p class="row"><a class="btn" href="#read-${s.read}">${esc(articleById(s.read)?.title ?? "")} 읽기</a>
    ${s.link ? `<a class="btn ghost" href="${s.link.href}">${esc(s.link.label)} →</a>` : ""}</p>
  </section>`;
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
    root.innerHTML = `
      <section class="hero">
        <h1>처음 시작했다면 여기부터</h1>
        <p>워프레임은 할 게 많아서 처음엔 막막해요. 아래 순서대로 따라가면서 다 한 단계는 체크해 두세요.
        체크 기록은 이 브라우저에만 저장돼요.</p>
        <p class="progress">로드맵 <b>${countDone(stepIds)}/${stepIds.length}</b> · 퀘스트 <b>${countDone(questIds)}/${questIds.length}</b></p>
      </section>
      <div class="steps">${STEPS.map(stepHtml).join("")}</div>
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

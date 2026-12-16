// 퀘스트 진행 순서.
// 메인 순서: 공식 퀘스트 가이드(warframe.com/game/questguide)의 "Critical Path" 순서.
// 장(Arc) 구분과 사이드 퀘스트가 열리는 시점: 공식 위키 Quests / Template:QuestNav (2026-12 확인).
// en 은 quests-official.json 의 영문 이름과 같아야 게임 속 소개글이 붙는다.

export interface QuestEntry {
  en: string;
  /** 한글 이름이 공식 데이터에 없을 때만 직접 적는다. */
  ko?: string;
  /** 이 퀘스트로 열리는 것 (짧게). */
  unlocks?: string;
  /** 따로 알아둘 점. */
  note?: string;
  /** 이 퀘스트를 끝내면 열리는 사이드 퀘스트. */
  sides?: QuestEntry[];
  /** 여러 짧은 퀘스트를 묶은 항목일 때 들어 있는 퀘스트들 (영문 이름). */
  parts?: string[];
}

export interface Arc {
  title: string;
  summary: string;
  quests: QuestEntry[];
}

export const ARCS: Arc[] = [
  {
    title: "1장 · 깨어남",
    summary: "게임의 기본을 배우고 오픈 월드 세 곳을 여는 구간이에요.",
    quests: [
      { en: "Awakening", note: "처음 접속하면 바로 시작되는 튜토리얼이에요." },
      { en: "Vor's Prize", unlocks: "함선 기능(제작실·모드 강화 등)" },
      { en: "The Teacher", ko: "스승" },
      {
        en: "Vox Solaris",
        unlocks: "포르투나·오브 협곡, 가루다·바루크·힐드린 설계도, K-드라이브",
        sides: [{ en: "The Waverider", unlocks: "야렐리 설계도" }],
      },
      { en: "Once Awake" },
      { en: "Heart Of Deimos", unlocks: "캠비온 드리프트(데이모스)와 엔트라티" },
      {
        en: "The Archwing",
        unlocks: "아크윙, 엠피리언 프록시마",
        sides: [
          { en: "Stolen Dreams" },
          { en: "The New Strange", unlocks: "크로마 설계도", note: "도둑맞은 꿈 다음에 열려요." },
        ],
      },
    ],
  },
  {
    title: "2장 · 내면의 전쟁",
    summary: "스토리의 큰 반전이 나오는 구간이에요. 여기부터는 스포일러를 조심하세요.",
    quests: [
      { en: "Natah" },
      {
        en: "The Second Dream",
        unlocks: "오퍼레이터와 포커스",
        note: "워프레임 스토리에서 가장 유명한 반전이 있어요.",
        sides: [{ en: "Octavia's Anthem", unlocks: "옥타비아 설계도" }, { en: "The Silver Grove", unlocks: "티타니아 설계도" }],
      },
      { en: "The War Within", sides: [{ en: "The Glast Gambit", unlocks: "나이더스 설계도" }] },
      { en: "Rising Tide", unlocks: "레일잭" },
      { en: "Chains Of Harrow" },
      { en: "Apostasy Prologue" },
      { en: "The Sacrifice" },
    ],
  },
  {
    title: "3장 · 새로운 전쟁",
    summary: "지금까지의 이야기가 하나로 모이는 큰 전쟁 구간이에요.",
    quests: [
      {
        en: "Prelude to War",
        ko: "새로운 전쟁의 서막",
        parts: ["Chimera Prologue", "Erra", "The Maker"],
        note: "키메라 프롤로그·에라·메이커 세 개의 짧은 퀘스트를 묶은 항목이에요.",
      },
      {
        en: "The New War",
        note: "길고 중요한 퀘스트예요. 시간을 넉넉히 잡고 시작하세요.",
        sides: [
          { en: "Angels Of The Zariman", unlocks: "자리만 호(지르콘 미션)" },
          { en: "Veilbreaker", unlocks: "아콘 사냥과 아콘 파편" },
          { en: "Jade Shadows", unlocks: "어센션 미션", sides: [{ en: "Jade Shadows: Constellations" }] },
        ],
      },
    ],
  },
  {
    title: "4장 · 보이드 전쟁",
    summary: "가장 최근 이야기예요. 앞 장을 다 끝낸 뒤에 진행돼요.",
    quests: [
      { en: "Whispers In The Walls", note: "데이모스의 심장과 새로운 전쟁을 끝내야 열려요." },
      { en: "The Duviri Paradox", unlocks: "두비리와 드리프터" },
      { en: "The Lotus Eaters" },
      { en: "The Hex", unlocks: "헥스 신디케이트" },
      { en: "The Old Peace", note: "연꽃을 먹는 자까지 모든 메인 퀘스트를 끝내야 열려요." },
      {
        en: "Prologue to Tau",
        ko: "타우 프롤로그",
        parts: ["Lua", "Vessel", "Eris Mortem"],
        note: "헥스와 옛 평화를 끝낸 뒤 열려요.",
      },
      { en: "Tau", note: "지금 공개된 이야기의 끝이에요." },
    ],
  },
];

/** 순서와 상관없이 언제든 할 수 있는 사이드 퀘스트. */
export const FREE_SIDES: QuestEntry[] = [
  { en: "Saya's Vigil", unlocks: "오스트론 신디케이트", note: "시터스의 콘주에게 받는 첫 현상금을 끝내면 열려요." },
  { en: "Howl Of The Kubrow", unlocks: "쿠브로 인큐베이터(동반자)" },
  { en: "Hidden Messages", unlocks: "미라지 설계도" },
  { en: "The Limbo Theorem", unlocks: "림보 설계도" },
  { en: "Patient Zero", unlocks: "메사 설계도" },
  { en: "Sands Of Inaros", unlocks: "이나로스 설계도" },
  { en: "Mask Of The Revenant", unlocks: "레버넌트 설계도" },
  { en: "The Deadlock Protocol", unlocks: "프로티아 설계도" },
  { en: "Call Of The Tempestarii", unlocks: "세바고스 설계도" },
  { en: "The Jordas Precept", unlocks: "아틀라스 설계도" },
  { en: "A Man Of Few Words" },
];

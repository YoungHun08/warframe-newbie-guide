// 공개 프로필에는 퀘스트 완료 목록이 없다. 대신 도전 과제·보상 칭호·오퍼레이터·신디케이트 랭크로
// "끝냈을 가능성이 높은" 퀘스트만 골라서 근거와 함께 보여 준다. 결과는 항상 사용자가 직접 확인한다.
//
// 지키는 규칙
// - 도전 과제는 progress가 정확히 1일 때만 쓴다.
// - EVCompleteQuest, JSCompleteQuest는 업데이트로 조건이 바뀐 적이 있어 쓰지 않는다.
// - 장비 사용 기록, 신디케이트 일일 평판 한도로는 판단하지 않는다.
// - 단서가 없다고 미완료로 보지 않고, 뒤 퀘스트가 확인돼도 앞 퀘스트를 자동으로 채우지 않는다.
// - The Hex는 '퀘스트 완료' 단서만 쓴다 (헥스 최종 결말과 다름).
import type { ParsedProfile } from "./profile";

export type SignalKind = "challenge" | "title" | "operator" | "syndicate";

export interface QuestSuggestion {
  /** quest-order.ts 의 영문 이름 */
  quest: string;
  kind: SignalKind;
  /** 화면에 보여 줄 근거 */
  reason: string;
}

/** 퀘스트 완료(또는 교차점 조건) 도전 과제 */
export const CHALLENGE_SIGNALS: Record<string, string> = {
  VMCompleteQuestVox: "Vox Solaris",
  EMCompleteQuest: "Once Awake",
  DJCompleteQuest: "Heart Of Deimos",
  UNCompleteQuest: "Natah",
  NPCompleteQuest: "The Second Dream",
  OctaviasAnthem: "Octavia's Anthem",
  TheWarWithin: "The War Within",
  PETheWarWithin: "The War Within",
  ESCompleteQuest: "Rising Tide",
  ChainsOfHarrow: "Chains Of Harrow",
  TheSacrifice: "The Sacrifice",
  SayasVigil: "Saya's Vigil",
};

/** 퀘스트 보상 칭호 도전 과제 */
export const TITLE_SIGNALS: Record<string, string> = {
  SecondDreamTitleChallenge: "The Second Dream",
  TheNewWarTitleChallenge: "The New War",
  JadeShadowsTitleChallenge: "Jade Shadows",
  JadeShadows2TitleChallenge: "Jade Shadows: Constellations",
  DuviriTitleChallenge: "The Duviri Paradox",
  LotusEatersTitleChallenge: "The Lotus Eaters",
  TheHexCompleteTitleChallenge: "The Hex",
  ClemTitleChallenge: "A Man Of Few Words",
};

/** 퀘스트를 끝내야 랭크를 올릴 수 있는 신디케이트 */
export const SYNDICATE_SIGNALS: Record<string, { quest: string; ko: string }> = {
  Quills: { quest: "The War Within", ko: "퀼" },
  "The Holdfasts": { quest: "Angels Of The Zariman", ko: "홀드패스트" },
  "Kahl's Garrison": { quest: "Veilbreaker", ko: "칼의 수비대" },
  Cavia: { quest: "Whispers In The Walls", ko: "카비아" },
  "The Hex": { quest: "The Hex", ko: "헥스" },
};

/** 조건이 바뀐 적이 있어 쓰지 않는 도전 과제 */
export const IGNORED_CHALLENGES = new Set(["EVCompleteQuest", "JSCompleteQuest"]);

/** 근거의 믿을 만한 정도 (작을수록 확실) */
const RANK: Record<SignalKind, number> = { challenge: 0, title: 1, operator: 2, syndicate: 3 };

/** 프로필에서 완료로 추정되는 퀘스트. 퀘스트마다 가장 확실한 근거 하나만 남긴다. */
export function suggestQuests(p: Pick<ParsedProfile, "challenges" | "unlockedOperator" | "syndicates">): QuestSuggestion[] {
  const out = new Map<string, QuestSuggestion>();
  const add = (s: QuestSuggestion) => {
    const old = out.get(s.quest);
    if (!old || RANK[s.kind] < RANK[old.kind]) out.set(s.quest, s);
  };
  for (const c of p.challenges) {
    if (c.progress !== 1 || IGNORED_CHALLENGES.has(c.name)) continue;
    const q = CHALLENGE_SIGNALS[c.name];
    if (q) add({ quest: q, kind: "challenge", reason: "퀘스트 완료 도전 과제를 달성했어요." });
    const t = TITLE_SIGNALS[c.name];
    if (t) add({ quest: t, kind: "title", reason: "이 퀘스트의 보상 칭호를 얻은 기록이 있어요." });
  }
  if (p.unlockedOperator === true) add({ quest: "The Second Dream", kind: "operator", reason: "오퍼레이터가 열려 있어요." });
  for (const s of p.syndicates) {
    const hit = SYNDICATE_SIGNALS[s.name];
    if (!hit || !Number.isInteger(s.title) || s.title < 1 || s.title > 5) continue;
    add({ quest: hit.quest, kind: "syndicate", reason: `${hit.ko} 신디케이트가 ${s.title}랭크예요.` });
  }
  return [...out.values()];
}

/** 이 파일이 알고 있는 퀘스트 전체 (테스트용) */
export const SIGNAL_QUESTS = [
  ...new Set([...Object.values(CHALLENGE_SIGNALS), ...Object.values(TITLE_SIGNALS), "The Second Dream", ...Object.values(SYNDICATE_SIGNALS).map((s) => s.quest)]),
];

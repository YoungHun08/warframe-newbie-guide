import quests from "../data/quests-official.json" with { type: "json" };
import { ARCS, FREE_SIDES, type QuestEntry } from "../content/quest-order.ts";
import { GUIDES, type Guide } from "../lib/guides.ts";
import { countDone, isDone } from "../lib/progress.ts";

const INFO = quests as { en: string; ko: string; desc: string }[];
export const info = (en: string) => INFO.find((q) => q.en.toLowerCase() === en.toLowerCase());

/** 퀘스트 공략글 제목에서 퀘스트 한글 이름을 뽑는다. "(메인 퀘스트 - 새로운 전쟁 2)" -> "새로운 전쟁" */
function questLabel(g: Guide): string {
  const m = g.title.match(/\((?:튜토리얼|메인 퀘스트|사이드 퀘스트|교차점) - ([^)]+)\)/);
  if (m) return m[1].replace(/ \d+$/, "");
  const q = INFO.find((x) => g.title.startsWith(x.ko));
  return q ? q.ko : g.title;
}

const QUEST_GUIDES = GUIDES.filter((g) => g.tab.startsWith("뉴비") && (g.sub === "메인 퀘스트" || g.sub === "사이드 퀘스트"));
export const JUNCTION_GUIDES = GUIDES.filter((g) => g.tab.startsWith("뉴비") && g.sub === "교차점");

export const nameOf = (q: QuestEntry) => q.ko ?? info(q.en)?.ko ?? q.en;

export function guidesOf(q: QuestEntry): Guide[] {
  const names = [q, ...(q.parts ?? []).map((en) => ({ en }))].map(nameOf);
  return QUEST_GUIDES.filter((g) => names.includes(questLabel(g)));
}

/** 체크 기록 키. 공략글이 있으면 첫 공략글 주소를 써서 이전 버전 기록과 이어진다. */
export function questKey(q: QuestEntry): string {
  const g = guidesOf(q)[0];
  return g ? `q:${g.url}` : `q:en:${q.en}`;
}

export const MAIN = ARCS.flatMap((a) => a.quests);
const allSides = (list: QuestEntry[]): QuestEntry[] => list.flatMap((q) => [...(q.sides ?? []), ...allSides(q.sides ?? [])]);
export const SIDES = [...allSides(MAIN), ...FREE_SIDES];

/** 홈 화면용: 메인 퀘스트 진행도와 다음 메인 퀘스트. */
export function mainProgress() {
  const keys = MAIN.map(questKey);
  const next = MAIN.find((q) => !isDone(questKey(q)));
  return { done: countDone(keys), total: keys.length, next: next && nameOf(next) };
}

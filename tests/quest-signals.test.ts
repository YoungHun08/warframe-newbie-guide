// 퀘스트 완료 추정 규칙. 모든 프로필은 가상의 값이에요.
import { describe, expect, it } from "vitest";
import { SIGNAL_QUESTS, suggestQuests } from "../src/lib/quest-signals";
import { questPicks } from "../src/pages/profile";
import { ARCS, FREE_SIDES, type QuestEntry } from "../src/content/quest-order";
import { nameOf, questKey } from "../src/pages/quests";

const empty = { challenges: [] as { name: string; progress: number }[], unlockedOperator: false, syndicates: [] as { name: string; title: number }[] };
const all = (l: QuestEntry[]): QuestEntry[] => l.flatMap((q) => [q, ...all(q.sides ?? [])]);
const QUESTS = [...all(ARCS.flatMap((a) => a.quests)), ...FREE_SIDES];

describe("quest signals", () => {
  it("단서로 쓰는 퀘스트가 모두 퀘스트 순서 화면에 있다 (21개)", () => {
    expect(SIGNAL_QUESTS).toHaveLength(21);
    for (const en of SIGNAL_QUESTS) expect(QUESTS.some((q) => q.en === en), en).toBe(true);
  });

  it("도전 과제는 progress가 정확히 1일 때만", () => {
    const s = suggestQuests({ ...empty, challenges: [{ name: "VMCompleteQuestVox", progress: 1 }, { name: "SayasVigil", progress: 0.5 }, { name: "EMCompleteQuest", progress: 2 }] });
    expect(s.map((x) => x.quest)).toEqual(["Vox Solaris"]);
  });

  it("조건이 바뀐 적 있는 도전 과제와 모르는 단서는 쓰지 않는다", () => {
    expect(suggestQuests({ ...empty, challenges: [{ name: "EVCompleteQuest", progress: 1 }, { name: "JSCompleteQuest", progress: 1 }, { name: "Whatever", progress: 1 }] })).toEqual([]);
  });

  it("보상 칭호, 오퍼레이터, 신디케이트 랭크", () => {
    const s = suggestQuests({
      challenges: [{ name: "TheNewWarTitleChallenge", progress: 1 }, { name: "TheHexCompleteTitleChallenge", progress: 1 }],
      unlockedOperator: true,
      syndicates: [{ name: "Cavia", title: 3 }, { name: "The Holdfasts", title: 1 }, { name: "Kahl's Garrison", title: 5 }],
    });
    const by = Object.fromEntries(s.map((x) => [x.quest, x.reason]));
    expect(by["The New War"]).toBe("이 퀘스트의 보상 칭호를 얻은 기록이 있어요.");
    expect(by["The Second Dream"]).toBe("오퍼레이터가 열려 있어요.");
    expect(by["Whispers In The Walls"]).toBe("카비아 신디케이트가 3랭크예요.");
    expect(by["Angels Of The Zariman"]).toBeTruthy();
    expect(by["Veilbreaker"]).toBeTruthy();
    expect(by["The Hex"]).toBeTruthy();
  });

  it("신디케이트 랭크는 정수 1~5만 (0, 음수, 소수, 6 이상 제외)", () => {
    for (const title of [0, -1, 2.5, 6]) expect(suggestQuests({ ...empty, syndicates: [{ name: "Cavia", title }] }), String(title)).toEqual([]);
  });

  it("여러 단서는 하나로, 가장 확실한 근거를 남긴다", () => {
    const s = suggestQuests({
      challenges: [
        { name: "SecondDreamTitleChallenge", progress: 1 },
        { name: "NPCompleteQuest", progress: 1 },
        { name: "TheWarWithin", progress: 1 },
        { name: "PETheWarWithin", progress: 1 },
      ],
      unlockedOperator: true,
      syndicates: [{ name: "Quills", title: 2 }],
    });
    expect(s).toHaveLength(2);
    expect(s.find((x) => x.quest === "The Second Dream")!.reason).toBe("퀘스트 완료 도전 과제를 달성했어요.");
    expect(s.find((x) => x.quest === "The War Within")!.kind).toBe("challenge");
  });

  it("뒤 퀘스트가 확인돼도 앞 퀘스트를 자동으로 채우지 않는다", () => {
    const s = suggestQuests({ ...empty, challenges: [{ name: "LotusEatersTitleChallenge", progress: 1 }] });
    expect(s.map((x) => x.quest)).toEqual(["The Lotus Eaters"]);
  });

  it("단서가 없으면 아무것도 제안하지 않는다 (미완료로 보지 않음)", () => {
    expect(suggestQuests(empty)).toEqual([]);
  });

  it("화면 항목: 퀘스트 순서대로, 기존 저장 키 형식, 이미 완료한 것은 빼고", () => {
    const p = { ...empty, unlockedOperator: true, challenges: [{ name: "SayasVigil", progress: 1 }, { name: "VMCompleteQuestVox", progress: 1 }] };
    const vox = QUESTS.find((q) => q.en === "Vox Solaris")!;
    const picks = questPicks(p, () => false);
    const order = ["Vox Solaris", "The Second Dream", "Saya's Vigil"].map((en) => nameOf(QUESTS.find((q) => q.en === en)!));
    expect(picks.map((x) => x.name)).toEqual(order);
    expect(picks[0].key).toBe(questKey(vox));
    expect(picks[0].key).toMatch(/^q:/);
    const without = questPicks(p, (k) => k === questKey(vox));
    expect(without.some((x) => x.key === questKey(vox))).toBe(false);
    expect(without).toHaveLength(2);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanText } from "../scripts/clean-text.mjs";
import official from "../src/data/frames-official.json";
import { clearProfile, getProfile, getRememberedId, isDone, rememberId, savedAccountRelation, saveProfile, setDone } from "../src/lib/progress";
import { dataAge, isOver } from "../src/lib/worldstate";
import { isPast, notMaterialMessage } from "../src/pages/tools";

const A = "a".repeat(24);
const B = "b".repeat(24);

describe("다른 계정 기록이 섞이지 않는다", () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("저장된 기록과의 관계를 구분하고, 알 수 없으면 unknown", () => {
    expect(savedAccountRelation(A)).toBe("none");
    saveProfile({ rank: { value: 5, apply: true } });
    expect(savedAccountRelation(A)).toBe("unknown");
    rememberId(A);
    expect(savedAccountRelation(A.toUpperCase())).toBe("same");
    expect(savedAccountRelation(B)).toBe("different");
    expect(savedAccountRelation("")).toBe("unknown");
    clearProfile();
    expect(savedAccountRelation(B)).toBe("none");
  });

  it("바꿔 저장하면 이전 계정의 미션·퀘스트·ID가 남지 않고, 직접 체크한 기록은 남는다", () => {
    setDone("q:manual", true);
    saveProfile({ rank: { value: 5, apply: true }, missions: { completed: 9, steelPath: 0, junctions: ["금성"] }, quests: ["q:a"] });
    rememberId(A);
    expect(saveProfile({ rank: { value: 20, apply: true } }, 1, true)).toBe(true);
    expect(getProfile()).toEqual({ v: 1, savedAt: 1, quests: [], rank: 20, applyRank: true });
    expect(getRememberedId()).toBe("");
    expect(isDone("q:a")).toBe(false);
    expect(isDone("q:manual")).toBe(true);
  });
});

describe("오래된 실시간 정보", () => {
  const now = Date.parse("2026-12-21T01:06:00Z");
  it("데이터가 만들어진 시각으로 나이를 잰다", () => {
    expect(dataAge({ timestamp: "2026-12-21T00:11:00Z" }, now)).toMatchObject({ minutes: 55, stale: true });
    expect(dataAge({ timestamp: "2026-12-21T01:03:00Z" }, now)).toMatchObject({ minutes: 3, stale: false });
    expect(dataAge({ timestamp: "" }, now)).toBeUndefined();
  });
  it("끝난 시각이 지났거나 모르면 끝난 것으로 본다", () => {
    expect(isOver("2026-12-21T01:01:00Z", now)).toBe(true);
    expect(isOver("2026-12-21T01:07:00Z", now)).toBe(false);
    expect(isOver("", now)).toBe(true);
  });
});

describe("팔기 전에 확인", () => {
  it("리서전스 교체 날짜가 지났는지", () => {
    expect(isPast("2026-12-11", Date.parse("2026-12-11T20:00:00Z"))).toBe(false);
    expect(isPast("2026-12-11", Date.parse("2026-12-21T00:00:00Z"))).toBe(true);
    expect(isPast(null)).toBe(false);
  });
  it("모르는 이름은 팔아도 된다는 뜻으로 읽히지 않게 안내한다", () => {
    expect(notMaterialMessage("없는무기")).toContain("찾지 못했어요");
    expect(notMaterialMessage("브래튼")).toContain("재료 무기 목록에는 없어요");
  });
});

describe("워프레임 설명", () => {
  it("아이콘 태그와 자리표시자를 정리한다", () => {
    expect(cleanText("<DT_FIRE_COLOR> 화염 피해 |VAL|%<br>다음")).toBe("화염 피해 ○%\n\n다음");
    expect(cleanText(undefined)).toBe("");
  });
  it("데이터에 태그나 자리표시자가 남아 있지 않다", () => {
    const texts = official.frames.flatMap((f) => [f.desc, f.passive, ...f.abilities.map((a) => a.desc)]);
    expect(texts.filter((t) => /<[^>]*>|\||(?<![A-Za-z])N(?=[%초배개m])/.test(t))).toEqual([]);
  });
});

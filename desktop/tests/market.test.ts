import { describe, expect, it } from "vitest";
import { searchItems, summarize, type Order } from "../src/lib/market";

const items = [
  { slug: "ash_prime_set", en: "Ash Prime Set", ko: "애쉬 프라임 세트" },
  { slug: "ash_prime_blueprint", en: "Ash Prime Blueprint", ko: "애쉬 프라임 설계도" },
  { slug: "trash", en: "Splash Mod", ko: "스플래시" },
];

describe("searchItems", () => {
  it("한글, 영어, 띄어쓰기 없는 검색", () => {
    expect(searchItems(items, "애쉬 프라임")[0].slug).toBe("ash_prime_set");
    expect(searchItems(items, "ash prime bl")[0].slug).toBe("ash_prime_blueprint");
    expect(searchItems(items, "애쉬프라임세트")[0].slug).toBe("ash_prime_set");
    expect(searchItems(items, "  ")).toEqual([]);
  });
});

describe("summarize", () => {
  const o = (p: number, status: string): Order => ({ platinum: p, quantity: 1, user: { ingameName: `u${p}`, status, reputation: 0 } });
  it("오프라인 판매자는 빼고 최저가 계산", () => {
    const s = summarize([o(10, "offline"), o(40, "online"), o(42, "ingame"), o(50, "ingame")]);
    expect(s.lowestIngame).toBe(42);
    expect(s.avgTop5).toBe(44);
    expect(s.sellers.map((x) => x.platinum)).toEqual([40, 42, 50]);
  });
  it("가격이 숫자가 아닌 주문은 버린다", () => {
    const bad = { ...o(1, "ingame"), platinum: "<img src=x>" as unknown as number };
    expect(summarize([bad, o(9, "ingame")]).sellers.map((x) => x.platinum)).toEqual([9]);
  });
});

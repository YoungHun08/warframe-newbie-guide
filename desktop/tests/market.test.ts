import { describe, expect, it } from "vitest";
import { polite, searchItems, summarize, tradeMedian, type Order } from "../src/lib/market";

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

it("거래량이 많은 시간대를 그만큼 세어 중앙값을 구한다", () => {
  expect(tradeMedian([{ median: 90, volume: 1 }, { median: 5, volume: 101 }, { median: 100, volume: 1 }])).toBe(5);
  expect(tradeMedian([])).toBeUndefined();
});

it("요청 간격을 지키고, 기다리다 취소된 요청은 보내지 않는다", async () => {
  const sent: { url: string; at: number }[] = [];
  const f = async (url: string) => {
    sent.push({ url, at: Date.now() });
    return new Response("{}");
  };
  const ctl = new AbortController();
  const a = polite(f, "a");
  const b = polite(f, "b", { signal: ctl.signal });
  const c = polite(f, "c");
  ctl.abort();
  await expect(b).rejects.toThrow();
  await Promise.all([a, c]);
  expect(sent.map((x) => x.url)).toEqual(["a", "c"]);
  expect(sent[1].at - sent[0].at).toBeGreaterThanOrEqual(330);
});

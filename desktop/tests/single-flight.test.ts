import { describe, expect, it } from "vitest";
import { singleFlight } from "../src/lib/single-flight";

describe("singleFlight", () => {
  it("겹쳐 부르면 동시에 돌지 않고, 끝난 뒤 한 번만 더 돈다", async () => {
    let active = 0, max = 0, runs = 0;
    const run = singleFlight(async () => {
      runs++;
      max = Math.max(max, ++active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
    });
    await Promise.all([run(), run(), run()]);
    expect({ max, runs }).toEqual({ max: 1, runs: 2 });
    await run();
    expect(runs).toBe(3);
  });

  it("실패해도 다음에 다시 돌 수 있다", async () => {
    let fail = true;
    const run = singleFlight(async () => {
      if (fail) throw new Error("x");
    });
    await expect(run()).rejects.toThrow("x");
    fail = false;
    await expect(run()).resolves.toBeUndefined();
  });
});

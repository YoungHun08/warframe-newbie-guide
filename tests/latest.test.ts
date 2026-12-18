import { describe, expect, it } from "vitest";
import { latestOnly } from "../src/lib/latest";

describe("latestOnly: 마지막 요청의 응답만 쓴다", () => {
  it("늦게 도착한 이전 요청은 버리고 취소한다", async () => {
    const r = latestOnly();
    const pc = r.start();
    const ps = r.start();
    expect(pc.signal.aborted).toBe(true);
    expect(pc.isCurrent()).toBe(false);
    expect(ps.isCurrent()).toBe(true);

    // 순서가 뒤바뀐 응답: PS가 먼저, PC가 나중에 와도 화면에는 PS만 남는다
    let shown = "";
    const deliver = async (name: string, t: typeof pc, ms: number) => {
      await new Promise((res) => setTimeout(res, ms));
      if (t.isCurrent()) shown = name;
    };
    await Promise.all([deliver("pc", pc, 20), deliver("ps", ps, 5)]);
    expect(shown).toBe("ps");
  });

  it("cancel() 뒤에는 진행 중이던 요청도 쓰지 않는다", () => {
    const r = latestOnly();
    const t = r.start();
    r.cancel();
    expect(t.signal.aborted).toBe(true);
    expect(t.isCurrent()).toBe(false);
  });
});

import { expect, test } from "vitest";
import { progressText } from "../src/lib/progress-text";

test("내려받는 정도를 보여 준다", () => {
  expect(progressText(0)).toBe("새 버전을 받는 중이에요.");
  expect(progressText(50, 200)).toContain("25%");
  expect(progressText(300, 200)).toContain("100%");
  expect(progressText(2_500_000)).toContain("2.5MB");
});

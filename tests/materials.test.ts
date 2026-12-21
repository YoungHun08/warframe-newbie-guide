import { expect, it } from "vitest";
import { materials, searchWeapons } from "../src/lib/materials";

it("모든 재료 무기는 정확한 이름 검색에서 보관 대상으로 먼저 표시한다", () => {
  for (const m of materials) expect(searchWeapons(m.material)[0]?.status).toBe("keep");
  expect(searchWeapons("Lato")[0]?.material?.targets).toContain("볼토");
});

it("미등록 검색어와 제작 경로에 있는 무기에는 판매를 권하지 않는다", () => {
  expect(searchWeapons("미등록무기")).toEqual([]);
  expect(searchWeapons("티페도")[0]?.status).toBe("check");
  expect(searchWeapons("브래튼")[0]?.status).toBe("sell");
  expect(searchWeapons("갈라틴")[0]?.material?.targets).toEqual(["파라세시스"]);
});

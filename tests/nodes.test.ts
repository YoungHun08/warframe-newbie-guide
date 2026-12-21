import { beforeEach, expect, it, vi } from "vitest";
import { NODE_NEEDS, PLANET_NEEDS } from "../src/content/steel-path";
import { ALL_NODES, completedNodeIds, PLANETS } from "../src/lib/nodes";
import { clearProfile, doneNodes, isDone, saveProfile, setDone, setNodesDone } from "../src/lib/progress";

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
});

const has = (id: string) => ALL_NODES.some((n) => n.id === id);

it("필요한 노드만 한 번씩 있고, 설명이 달린 노드와 행성도 모두 있다", () => {
  // 게임 업데이트로 조건이 바뀌면 목록을 확인하고 이 숫자도 함께 고친다
  expect(PLANETS.map((p) => p.nodes.length)).toEqual([18, 17, 11, 20, 11, 14, 18, 14, 16, 15, 14, 14, 12, 16, 13, 10, 10, 8]);
  expect(ALL_NODES).toHaveLength(251);
  expect(new Set(ALL_NODES.map((n) => n.id)).size).toBe(ALL_NODES.length);
  expect(ALL_NODES.filter((n) => n.type === "교차점")).toHaveLength(13);
  for (const id of Object.keys(NODE_NEEDS)) expect(has(id), id).toBe(true);
  for (const id of Object.keys(PLANET_NEEDS)) expect(PLANETS.some((p) => p.id === id), id).toBe(true);
  // 티아나 패스, 폴리의 사냥, 로팔로리스트, 사야의 환영은 조건에 있고, 브루투스·골렘·알라드 V·연구소·자리만은 없다
  for (const id of ["SolNode450", "SolNode239", "SolNode740", "SolNode451"]) expect(has(id), id).toBe(true);
  for (const id of ["SolNode723", "SolNode701", "SolNode705", "SolNode715", "SolNode230"]) expect(has(id), id).toBe(false);
});

it("프로필에서 완료한 필요한 노드만 가져온다", () => {
  const got = completedNodeIds([
    { key: "SolNode27", completes: 3 },
    { key: "SolNode27", completes: 1 },
    { key: "SolNode24", completes: 0 },
    { key: "SolNode230", completes: 5 },
    { key: "EarthToVenusJunction", completes: 1 },
  ]);
  expect(got).toEqual(["SolNode27", "EarthToVenusJunction"]);
  expect(completedNodeIds([{ key: "PlutoToSednaJunction", completes: 1 }, { key: "ErisToSednaJunction", completes: 1 }])).toEqual(["ErisToSednaJunction"]);
});

it("직접 체크와 불러온 기록을 합치고, 해제하면 양쪽에서 지운다", () => {
  saveProfile({ missions: { completed: 2, steelPath: 0, junctions: [], nodes: ["SolNode27", "SolNode15"] } });
  setDone("step-modding", true);
  expect(setNodesDone(["SolNode24"], true)).toBe(true);
  expect([...doneNodes()].sort()).toEqual(["SolNode15", "SolNode24", "SolNode27"]);
  setNodesDone(["SolNode27", "SolNode24"], false);
  expect([...doneNodes()]).toEqual(["SolNode15"]);
  expect(isDone("step-modding")).toBe(true);
  setNodesDone(["SolNode24"], true);
  clearProfile();
  expect([...doneNodes()]).toEqual(["SolNode24"]); // 직접 체크한 것은 남는다
});

it("해제하다 한쪽 저장에 실패하면 원래대로 둔다", () => {
  saveProfile({ missions: { completed: 1, steelPath: 0, junctions: [], nodes: ["SolNode27"] } });
  setNodesDone(["SolNode24"], true);
  const real = localStorage.setItem;
  localStorage.setItem = (k: string, v: string) => {
    if (k === "wfng-profile-v1") throw new Error("full");
    real(k, v);
  };
  expect(setNodesDone(["SolNode24", "SolNode27"], false)).toBe(false);
  expect([...doneNodes()].sort()).toEqual(["SolNode24", "SolNode27"]);
});

import { beforeEach, expect, it, vi } from "vitest";
import { canSync, syncNodes } from "../src/lib/node-sync";
import { ALL_NODES } from "../src/lib/nodes";
import { doneNodes, getProfile, rememberId, saveProfile, setNodesDone } from "../src/lib/progress";

const ID = "a".repeat(24);
const copy = (tags: string[] | undefined, id = ID) =>
  JSON.stringify({ Results: [{ AccountId: { $oid: id }, DisplayName: "A", PlayerLevel: 5, LoadOutInventory: { XPInfo: [] }, Missions: tags?.map((Tag) => ({ Tag, Completes: 1 })) }] });
const start = (nodes: string[]) => {
  saveProfile({ rank: { value: 7, apply: true }, quests: ["q:a"], missions: { completed: nodes.length, steelPath: 0, junctions: [], nodes } });
  rememberId(ID);
};

beforeEach(() => {
  const m = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
});

it("새로 깬 노드만 세고, 직접 체크한 노드와 랭크·퀘스트는 그대로 둔다", () => {
  start(["SolNode27"]);
  setNodesDone(["SolNode24", "SolNode15"], true);
  expect(syncNodes(copy(["SolNode27", "SolNode15", "SolNode26", "SolNode230"]))).toEqual({ ok: true, added: 1, left: ALL_NODES.length - 4 });
  expect([...doneNodes()].sort()).toEqual(["SolNode15", "SolNode24", "SolNode26", "SolNode27"]);
  expect(getProfile()).toMatchObject({ rank: 7, applyRank: true, quests: ["q:a"], missions: { completed: 4 } });
});

it("기억한 계정이나 저장된 기록이 없으면 바로 체크하지 않는다", () => {
  expect(canSync()).toBe(false);
  rememberId(ID);
  expect(syncNodes(copy(["SolNode27"]))).toEqual({ ok: false, reason: "setup" });
  expect(getProfile()).toBeNull();
});

it("다른 계정, 빈 기록, 더 적은 기록은 저장하지 않는다", () => {
  start(["SolNode27", "SolNode15"]);
  const before = JSON.stringify(getProfile());
  expect(() => syncNodes(copy(["SolNode27", "SolNode15"], "b".repeat(24)))).toThrow("mismatch");
  expect(() => syncNodes("아무 글자")).toThrow();
  expect(syncNodes(copy(undefined))).toEqual({ ok: false, reason: "no-missions" });
  expect(syncNodes(copy([]))).toEqual({ ok: false, reason: "no-missions" });
  expect(syncNodes(copy(["SolNode27", "SolNode26", "SolNode59"]))).toEqual({ ok: false, reason: "older" });
  expect(JSON.stringify(getProfile())).toBe(before);
  // 노드는 같아도 강철의 길 완료 수가 줄었으면 예전에 복사한 기록이다
  saveProfile({ missions: { completed: 2, steelPath: 1, junctions: [], nodes: ["SolNode27", "SolNode15"] } });
  expect(syncNodes(copy(["SolNode27", "SolNode15"]))).toEqual({ ok: false, reason: "older" });
});

it("노드 이름이 없던 예전 기록도 채우고, 저장에 실패하면 알린다", () => {
  saveProfile({ missions: { completed: 2, steelPath: 0, junctions: [] } });
  rememberId(ID);
  const real = localStorage.setItem;
  localStorage.setItem = () => {
    throw new Error("full");
  };
  expect(syncNodes(copy(["SolNode27", "SolNode15"]))).toEqual({ ok: false, reason: "storage" });
  localStorage.setItem = real;
  expect(syncNodes(copy(["SolNode27", "SolNode15"]))).toMatchObject({ ok: true, added: 2 });
});

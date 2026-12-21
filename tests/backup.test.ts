import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { doneNodes, exportBackup, getManualMr, getProfile, getRememberedId, hasRecords, isDone, parseBackup, rememberId, restoreBackup, saveProfile, setDone, setMr, setNodesDone } from "../src/lib/progress";
import { describeBackup } from "../src/pages/profile/transfer";

const ID = "0123456789abcdef01234567";
let m: Map<string, string>;
let failOn: (k: string, v: string) => boolean;
beforeEach(() => {
  m = new Map();
  failOn = () => false;
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failOn(k, v)) throw new Error("full");
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

function fill() {
  setDone("quest:a", true);
  setNodesDone(["n1", "n2"], true);
  setMr(7);
  saveProfile({ rank: { value: 12, apply: true }, xp: [{ u: "/x", xp: 5 }], missions: { completed: 3, steelPath: 0, junctions: [], nodes: ["n2", "n3"] }, quests: ["quest:b"] }, 1000);
  rememberId(ID);
}

it("내보낸 기록을 다른 곳에서 그대로 되살리고, 계정 ID는 옮기지 않는다", () => {
  fill();
  const text = exportBackup();
  expect(text).not.toContain(ID);
  const profile = getProfile();
  m.clear();
  expect(hasRecords()).toBe(false);
  const b = parseBackup(`\n${text}\n`)!;
  expect(describeBackup(b)).toBe("퀘스트·로드맵 2개, 깬 노드 3곳, 랭크 12, 장비 경험치 1개");
  expect(restoreBackup(b)).toBe(true);
  expect([isDone("quest:a"), isDone("quest:b"), getManualMr(), getRememberedId()]).toEqual([true, true, 7, ""]);
  expect([...doneNodes()].sort()).toEqual(["n1", "n2", "n3"]);
  expect(getProfile()).toEqual(profile);
});

it("다른 글이나 잘린 글은 받지 않는다", () => {
  fill();
  const text = exportBackup();
  for (const bad of ["", "{}", "[]", "null", text.slice(0, -5), '{"Results":[]}', JSON.stringify({ ...JSON.parse(text), v: 2 }), JSON.stringify({ ...JSON.parse(text), profile: { v: 9 } })])
    expect(parseBackup(bad)).toBeNull();
});

it("가져오다 저장에 실패하면 원래 기록과 계정 ID가 그대로 남는다", () => {
  fill();
  const other = parseBackup(JSON.stringify({ kind: "wfng-backup", v: 1, at: 1, progress: { z: true }, mr: 1, profile: { v: 1, savedAt: 1, quests: ["zz"] } }))!;
  const before = new Map(m);
  failOn = (_, v) => v.includes("zz");
  expect(restoreBackup(other)).toBe(false);
  expect(m).toEqual(before);
});

it("다른 계정 기록으로 바꾸다 실패하면 기억한 계정 ID를 잃지 않는다", () => {
  fill();
  failOn = (_, v) => v.includes("zz");
  expect(saveProfile({ quests: ["zz"] }, 1, true)).toBe(false);
  expect(getRememberedId()).toBe(ID);
  expect(getProfile()?.rank).toBe(12);
});

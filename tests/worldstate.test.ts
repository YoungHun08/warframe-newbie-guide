import { afterEach, expect, it, vi } from "vitest";
import { checkWorldState } from "../src/lib/worldstate";
import { getMr, saveProfile, setMr } from "../src/lib/progress";

afterEach(() => vi.unstubAllGlobals());
const ok = { timestamp: "2026-12-21T03:09:35.000Z", alerts: [], invasions: [], fissures: [] };

it("오류 응답이나 모양이 다른 응답은 '진행 중인 것 없음'으로 보지 않는다", () => {
  for (const bad of [null, "x", [], {}, { error: "unavailable" }, { ...ok, timestamp: "?" }, { ...ok, invasions: { a: 1 } }]) expect(() => checkWorldState(bad)).toThrow();
  expect(checkWorldState({ ...ok })).toEqual(ok);
  for (const key of ["alerts", "invasions", "fissures"]) expect(() => checkWorldState({ ...ok, [key]: undefined })).toThrow();
});

it("랭크 저장이 어느 쪽에서 실패해도 쓰던 랭크가 그대로다", () => {
  const m = new Map<string, string>();
  let block = "";
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (k === block) throw new Error("full");
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
  });
  saveProfile({ rank: { value: 12, apply: true } });
  for (block of ["wfng-mr", "wfng-profile-v1"]) {
    expect(setMr(8)).toBe(false);
    expect(getMr()).toBe(12);
    expect(m.has("wfng-mr")).toBe(false);
  }
  block = "";
  expect(setMr(8)).toBe(true);
  expect(getMr()).toBe(8);
});

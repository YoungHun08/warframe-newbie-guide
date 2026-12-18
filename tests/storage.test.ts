import { afterEach, describe, expect, it, vi } from "vitest";
import { getItem, removeItem, setItem } from "../src/lib/storage";

afterEach(() => vi.unstubAllGlobals());

describe("storage: 저장소가 막혀도 예외 없이 동작한다", () => {
  it("접근만 해도 예외가 나는 환경 (시크릿 모드 등)", () => {
    const boom = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    expect(getItem("wfng-platform")).toBeNull();
    expect(setItem("wfng-platform", "pc")).toBe(false);
    expect(removeItem("wfng-platform")).toBe(false);
  });

  it("localStorage 자체가 없는 환경", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(getItem("x")).toBeNull();
    expect(setItem("x", "1")).toBe(false);
  });

  it("정상 환경에서는 그대로 읽고 쓴다", () => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
    });
    expect(setItem("x", "1")).toBe(true);
    expect(getItem("x")).toBe("1");
    expect(removeItem("x")).toBe(true);
    expect(getItem("x")).toBeNull();
  });
});

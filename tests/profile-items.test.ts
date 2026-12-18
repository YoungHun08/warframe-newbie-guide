// 장비 이름표: 경로로 정확히 찾기, 일반판/프라임 구분, 추천 무기·워프레임 전체 연결, 경험치 정리.
import { describe, expect, it } from "vitest";
import { fmtXp, itemByPath, matchItem, PROFILE_ITEMS, weaponPaths, xpRows } from "../src/lib/profile-items";
import { guideWeaponNames } from "../src/lib/weapons";
import framesOfficial from "../src/data/frames-official.json";
import { FRAMES } from "../src/pages/frames";

describe("profile items", () => {
  it("필요한 분류만, 경로 중복 없이 약 760종", () => {
    expect(PROFILE_ITEMS.length).toBeGreaterThan(700);
    expect(new Set(PROFILE_ITEMS.map((i) => i.u)).size).toBe(PROFILE_ITEMS.length);
    expect(new Set(PROFILE_ITEMS.map((i) => i.c))).toEqual(new Set(["frame", "primary", "secondary", "melee", "archgun", "archmelee", "sentinel"]));
    expect(PROFILE_ITEMS.every((i) => i.k && i.e && i.u.startsWith("/Lotus/"))).toBe(true);
  });

  it("경로를 정확히 이름으로 바꾼다", () => {
    expect(itemByPath("/Lotus/Weapons/Tenno/Rifle/Rifle")).toMatchObject({ e: "Braton", k: "브래튼", c: "primary" });
    expect(itemByPath("/Lotus/Powersuits/AntiMatter/Anti")).toMatchObject({ e: "Nova", k: "노바", c: "frame" });
    expect(itemByPath("/Lotus/Powersuits/AntiMatter/NovaPrime")).toMatchObject({ e: "Nova Prime", k: "노바 프라임", v: "prime" });
    expect(itemByPath("/Lotus/Powersuits/AntiMatter")).toBeUndefined();
    expect(itemByPath("/lotus/weapons/tenno/rifle/rifle")).toBeUndefined();
  });

  it("일반판·프라임·쿠바·테넷을 구분한다", () => {
    expect(itemByPath("/Lotus/Powersuits/AntiMatter/Anti")!.v).toBeUndefined();
    expect(PROFILE_ITEMS.find((i) => i.e === "Braton Prime")?.v).toBe("prime");
    expect(PROFILE_ITEMS.some((i) => i.v === "kuva" && i.e.startsWith("Kuva "))).toBe(true);
    expect(PROFILE_ITEMS.some((i) => i.v === "tenet" && i.e.startsWith("Tenet "))).toBe(true);
  });

  it("특수 그리모어 경로는 뺀다", () => {
    expect(itemByPath("/Lotus/Weapons/Tenno/Grimoire/TnDoppelgangerGrimoire")).toBeUndefined();
    expect(PROFILE_ITEMS.filter((i) => i.e === "Grimoire")).toHaveLength(1);
  });

  it("무기 성장 화면의 추천 무기가 모두 연결된다", () => {
    for (const en of guideWeaponNames()) expect(weaponPaths(en).length, en).toBeGreaterThan(0);
  });

  it("워프레임 상세 데이터의 워프레임이 모두 연결되고(숙련 대상이 아닌 헬민스 제외), 워프레임 화면으로 갈 수 있다", () => {
    const frameKo = new Set(PROFILE_ITEMS.filter((i) => i.c === "frame").map((i) => i.k));
    for (const f of framesOfficial.frames.filter((x) => x.en !== "Helminth")) expect(frameKo.has(f.ko), f.en).toBe(true);
    for (const i of PROFILE_ITEMS.filter((x) => x.c === "frame" && framesOfficial.frames.some((f) => f.ko === x.k))) expect(FRAMES).toContain(i.k);
  });

  it("경험치: 0 제외, 중복 합치기(큰 값), 높은 순, 모르는 경로는 이름 없이", () => {
    const rows = xpRows([
      { path: "/Lotus/Weapons/Tenno/Rifle/Rifle", xp: 100 },
      { path: "/Lotus/Weapons/Tenno/Rifle/Rifle", xp: 450000 },
      { path: "/Lotus/Powersuits/AntiMatter/Anti", xp: 900000 },
      { path: "/Lotus/Weapons/Tenno/Pistol/Pistol", xp: 0 },
      { path: "/Lotus/Unknown/Thing", xp: 5 },
      { path: "/Lotus/Bad", xp: NaN },
    ]);
    expect(rows.map((r) => [r.path, r.xp])).toEqual([
      ["/Lotus/Powersuits/AntiMatter/Anti", 900000],
      ["/Lotus/Weapons/Tenno/Rifle/Rifle", 450000],
      ["/Lotus/Unknown/Thing", 5],
    ]);
    expect(rows[2].item).toBeUndefined();
  });

  it("한국어·영어 검색과 천 단위 쉼표", () => {
    const [row] = xpRows([{ path: "/Lotus/Powersuits/AntiMatter/NovaPrime", xp: 1234567 }]);
    expect(matchItem(row, "노바")).toBe(true);
    expect(matchItem(row, "노바프라임")).toBe(true);
    expect(matchItem(row, "nova prime")).toBe(true);
    expect(matchItem(row, "엑스칼")).toBe(false);
    expect(fmtXp(1234567)).toBe("1,234,567 XP");
  });
});

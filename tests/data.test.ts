import { STEPS } from "../src/content/steps";
import { describe, expect, it } from "vitest";
import { findGuide, GUIDES, isOld, searchGuides } from "../src/lib/guides";
import tables from "../src/data/tables.json";
import { readFileSync } from "node:fs";

describe("guides data", () => {
  it("공략 링크가 모두 http 주소", () => {
    expect(GUIDES.length).toBeGreaterThan(1000);
    expect(GUIDES.every((g) => /^https?:\/\//.test(g.url))).toBe(true);
    expect(GUIDES.every((g) => g.cat)).toBe(true);
  });

  it("로드맵에 적은 공략 제목이 전부 실제로 찾아진다", () => {
    const titles = STEPS.flatMap((s) => s.guides);
    expect(titles.length).toBeGreaterThan(20);
    const missing = titles.filter((t) => !findGuide(t));
    expect(missing).toEqual([]);
  });

  it("검색은 띄어쓰기와 대소문자를 무시하고 여러 단어를 모두 포함", () => {
    const r = searchGuides(GUIDES, { text: "크레딧 파밍" });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((g) => (g.title + g.cat + g.sub).replace(/\s/g, "").includes("크레딧"))).toBe(true);
    expect(searchGuides(GUIDES, { text: "교차점금성" }).length).toBeGreaterThan(0);
  });

  it("최신순 정렬과 오래된 글 표시", () => {
    const r = searchGuides(GUIDES, { tab: "워프레임 모딩", sort: "newest" }).filter((g) => g.date);
    expect(r[0].date >= r[r.length - 1].date).toBe(true);
    expect(isOld({ tab: "", cat: "", sub: "", title: "", url: "", date: "2020.01.01" }, Date.UTC(2026, 11, 16))).toBe(true);
    expect(isOld({ tab: "", cat: "", sub: "", title: "", url: "", date: "2026.01.01" }, Date.UTC(2026, 11, 16))).toBe(false);
  });
});

describe("tables", () => {
  it("재료 무기, 워프레임 획득처, 프라임 현황이 채워져 있다", () => {
    expect(tables.materials.length).toBeGreaterThan(20);
    expect(tables.frames.find((f) => f.name === "가라")?.blueprint).toBe("사야의 기도");
    expect(tables.primes.groups.some((g) => g.status === "영구 미단종" && g.items.length)).toBe(true);
    const all = tables.primes.groups.flatMap((g) => g.items);
    expect(new Set(all).size).toBe(all.length); // 한 프라임은 한 분류에만
    expect(Date.parse(tables.primes.checked)).toBeLessThan(Date.parse(tables.primes.nextResurgence));
  });
});

import { ARTICLES } from "../src/content/articles";

describe("articles", () => {
  it("직접 쓴 가이드의 '더 자세히' 공략 제목이 전부 실제로 찾아진다", () => {
    const missing = ARTICLES.flatMap((a) => a.related.filter((t) => !findGuide(t)).map((t) => `${a.id}: ${t}`));
    expect(missing).toEqual([]);
  });
  it("가이드 id는 주소에 쓸 수 있는 영문", () => {
    expect(ARTICLES.every((a) => /^[a-z0-9-]+$/.test(a.id))).toBe(true);
  });
});

import { ARCS, FREE_SIDES, type QuestEntry } from "../src/content/quest-order";
import questsOfficial from "../src/data/quests-official.json";

describe("quest order", () => {
  const all = (l: QuestEntry[]): QuestEntry[] => l.flatMap((q) => [q, ...all(q.sides ?? [])]);
  const entries = [...all(ARCS.flatMap((a) => a.quests)), ...FREE_SIDES];
  it("every quest has a Korean name", () => {
    const ko = new Set((questsOfficial as { en: string }[]).map((q) => q.en.toLowerCase()));
    for (const q of entries) expect(q.ko || ko.has(q.en.toLowerCase()), q.en).toBeTruthy();
  });
  it("no quest listed twice", () => {
    const names = entries.map((q) => q.en);
    expect(new Set(names).size).toBe(names.length);
  });
});

import weaponsOfficial from "../src/data/weapons-official.json";
import { RELATED_GUIDES, STAGES, STRONG, type Slot } from "../src/content/weapon-guide";
import { guideWeaponNames, stageForMr, weaponByName, weaponCounts, WEAPONS } from "../src/lib/weapons";

describe("weapon progression", () => {
  const slots: Slot[] = ["primary", "secondary", "melee"];
  const listed: { en: string; slot: Slot }[] = [
    ...STAGES.flatMap((s) => slots.flatMap((slot) => s.picks[slot].map((p) => ({ en: p.en, slot })))),
    ...slots.flatMap((slot) => STRONG[slot].map((p) => ({ en: p.en, slot }))),
  ];

  it("every listed weapon is in the official data with the same slot", () => {
    for (const { en, slot } of listed) {
      const w = weaponByName(en);
      expect(w, en).toBeTruthy();
      expect(w!.slot, en).toBe(slot);
    }
  });

  it("official data has Korean name, numeric MR, valid slot, stats, desc and wiki", () => {
    for (const w of weaponsOfficial.weapons) {
      expect(w.ko, w.en).toMatch(/[가-힣]/);
      expect(Number.isInteger(w.mr) && w.mr >= 0 && w.mr <= 30, w.en).toBe(true);
      expect(slots).toContain(w.slot);
      for (const k of ["crit", "critMult", "status"] as const) expect(typeof w[k] === "number" && w[k] >= 0, `${w.en} ${k}`).toBe(true);
      expect(w.critMult, w.en).toBeGreaterThan(0);
      expect(w.desc.length, w.en).toBeGreaterThan(0);
      expect(w.wiki, w.en).toMatch(/^https:\/\/wiki\.warframe\.com\//);
    }
  });

  it("official data holds exactly the listed weapons, no duplicates", () => {
    const names = weaponsOfficial.weapons.map((w) => w.en);
    expect(new Set(names).size).toBe(names.length);
    expect([...names].sort()).toEqual([...new Set(listed.map((l) => l.en))].sort());
  });

  it("has 4 stages, each with at least one weapon per slot", () => {
    expect(STAGES).toHaveLength(4);
    for (const s of STAGES) for (const slot of slots) expect(s.picks[slot].length, `${s.id} ${slot}`).toBeGreaterThan(0);
  });

  it("related community guides exist", () => {
    for (const t of RELATED_GUIDES) expect(findGuide(t), t).toBeTruthy();
  });

  it("maps MR to stage at the boundaries", () => {
    const want: [number, string][] = [[0, "s1"], [3, "s1"], [4, "s2"], [7, "s2"], [8, "s3"], [12, "s3"], [13, "s4"], [30, "s4"]];
    for (const [mr, id] of want) expect(stageForMr(mr), String(mr)).toBe(id);
  });

  it("recommends only weapons usable within the stage's rank range, without repeats in a slot", () => {
    const max: Record<string, number> = { s1: 3, s2: 7, s3: 12, s4: 30 };
    for (const s of STAGES)
      for (const [slot, list] of Object.entries(s.picks)) {
        expect(list.length, `${s.id} ${slot}`).toBeGreaterThanOrEqual(4);
        expect(new Set(list.map((p) => p.en)).size, `${s.id} ${slot}`).toBe(list.length);
        for (const p of list) expect(weaponByName(p.en)!.mr, `${s.id} ${p.en}`).toBeLessThanOrEqual(max[s.id]);
      }
  });

  it("counts each weapon once even when listed in several places", () => {
    const unique = guideWeaponNames();
    expect(unique.length).toBeLessThan(listed.length); // 일부 무기는 두 곳 이상에 나온다
    expect(weaponCounts(30).available).toBe(unique.length);
    for (const mr of [0, 5, 15]) {
      const expected = unique.filter((en) => weaponByName(en)!.mr <= mr).length;
      expect(weaponCounts(mr).available).toBe(expected);
      expect(weaponCounts(mr).next).toBe(unique.filter((en) => weaponByName(en)!.mr === mr + 1).length);
    }
    expect(WEAPONS.length).toBe(unique.length);
  });
});

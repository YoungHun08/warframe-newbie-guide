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
    const src = readFileSync(new URL("../src/pages/home.ts", import.meta.url), "utf8");
    const block = src.slice(src.indexOf("const STEPS"), src.indexOf("const QUEST_SUBS"));
    const titles = [...block.matchAll(/guides: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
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

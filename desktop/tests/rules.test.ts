import { describe, expect, it } from "vitest";
import { deliverNew, evaluate, type AlertNotice } from "../src/lib/rules";
import { DEFAULT_SETTINGS, joinWatch, mergeSettings, MISSION_CHOICES, splitWatch } from "../src/lib/settings";
import { itemKo, missionKo } from "@web/lib/names";
import type { WorldState } from "@web/lib/worldstate";

const NOW = Date.parse("2026-12-16T06:00:00Z");
const iso = (minFromNow: number) => new Date(NOW + minFromNow * 60_000).toISOString();
const reward = (...types: string[]) => ({ items: [], credits: 0, countedItems: types.map((type) => ({ type, count: 1 })) });

function ws(over: Partial<WorldState> = {}): WorldState {
  return { timestamp: iso(0), alerts: [], invasions: [], fissures: [], ...over };
}

describe("evaluate", () => {
  const s = mergeSettings({});

  it("관심 보상이 있는 침공을 알린다", () => {
    const out = evaluate(
      ws({
        invasions: [
          { id: "a", node: "Bode (Ceres)", desc: "Corpus Siege", completed: false, attacker: { faction: "Corpus", reward: reward("Fieldron") }, defender: { faction: "Grineer", reward: reward("Orokin Reactor Blueprint") } },
          { id: "b", node: "X", desc: "", completed: true, attacker: { faction: "Corpus", reward: reward("Forma Blueprint") }, defender: { faction: "Grineer" } },
        ],
      }),
      s,
      NOW,
    );
    expect(out).toHaveLength(1);
    expect(out[0].title).toBe("침공 보상: 오로킨 반응로 설계도");
    expect(out[0].body).toContain("Grineer");
  });

  it("만료된 알럿은 무시한다", () => {
    const mk = (id: string, exp: number) => ({ id, expiry: iso(exp), mission: { node: "N", type: "Defense", faction: "Grineer", reward: reward("Forma Blueprint") } });
    const out = evaluate(ws({ alerts: [mk("live", 30), mk("dead", -1)] }), s, NOW);
    expect(out.map((o) => o.id)).toEqual(["alert:live:Forma Blueprint"]);
  });

  it("바로 키티어 도착 전/도착 후를 구분한다", () => {
    const vt = (act: number) => ({ id: "v", activation: iso(act), expiry: iso(act + 2880), location: "Kronia Relay (Saturn)", inventory: [] });
    expect(evaluate(ws({ voidTrader: vt(30) }), s, NOW)[0].id).toMatch(/^baro:soon/);
    expect(evaluate(ws({ voidTrader: vt(-10) }), s, NOW)[0].id).toMatch(/^baro:arrived/);
    expect(evaluate(ws({ voidTrader: vt(600) }), s, NOW)).toHaveLength(0);
  });

  it("시터스 밤이 곧 시작되면 알린다", () => {
    const soon = evaluate(ws({ cetusCycle: { id: "c", state: "day", expiry: iso(4) } }), s, NOW);
    expect(soon[0].title).toContain("곧 밤");
    expect(soon[0].body).toBe("4분 뒤 밤이 시작돼요.");
    expect(evaluate(ws({ cetusCycle: { id: "c", state: "day", expiry: iso(30) } }), s, NOW)).toHaveLength(0);
    expect(evaluate(ws({ cetusCycle: { id: "c", state: "night", expiry: iso(4) } }), s, NOW)).toHaveLength(0);
  });

  it("균열은 켜져 있을 때 조건에 맞는 것만 알린다", () => {
    const fis = [
      { id: "1", expiry: iso(20), node: "A", missionType: "Capture", enemy: "", tier: "Lith", isStorm: false, isHard: false },
      { id: "2", expiry: iso(20), node: "B", missionType: "Capture", enemy: "", tier: "Lith", isStorm: false, isHard: true },
      { id: "3", expiry: iso(20), node: "C", missionType: "Survival", enemy: "", tier: "Lith", isStorm: false, isHard: false },
      { id: "4", expiry: iso(20), node: "D", missionType: "Capture", enemy: "", tier: "Axi", isStorm: false, isHard: false },
    ];
    expect(evaluate(ws({ fissures: fis }), s, NOW)).toHaveLength(0);
    const on = mergeSettings({ fissures: { ...DEFAULT_SETTINGS.fissures, enabled: true } });
    expect(evaluate(ws({ fissures: fis }), on, NOW).map((o) => o.id)).toEqual(["fis:1"]);
  });
});

describe("deliverNew", () => {
  const n = (id: string): AlertNotice => ({ id, title: id, body: "", expiresAt: NOW + 1000 });

  it("같은 알림은 한 번만, 만료 기록은 정리", async () => {
    const got: string[] = [];
    const send = async (x: AlertNotice) => (got.push(x.id), true);
    const first = await deliverNew([n("x")], { old: NOW - 1 }, NOW, send);
    expect(first).toEqual({ x: NOW + 1000 });
    await deliverNew([n("x")], first, NOW, send);
    expect(got).toEqual(["x"]);
  });

  it("권한이 없어 못 보낸 알림은 기록하지 않고, 나중에 권한을 주면 보낸다", async () => {
    const denied = await deliverNew([n("x")], {}, NOW, async () => false);
    expect(denied).toEqual({});
    const got: string[] = [];
    const granted = await deliverNew([n("x")], denied, NOW, async (x) => (got.push(x.id), true));
    expect(got).toEqual(["x"]);
    expect(granted).toEqual({ x: NOW + 1000 });
  });

  it("일부만 실패하면 보낸 것만 기록한다", async () => {
    const sent = await deliverNew([n("a"), n("b"), n("c")], {}, NOW, async (x) => {
      if (x.id === "b") throw new Error("os error");
      return true;
    });
    expect(Object.keys(sent).sort()).toEqual(["a", "c"]);
  });
});

describe("names", () => {
  it("개수가 붙은 이름도 번역", () => {
    expect(itemKo("3x Forma Blueprint")).toBe("포르마 설계도 x3");
    expect(itemKo("Unknown Thing")).toBe("Unknown Thing");
  });
});

it("끝나는 시각이 잘못된 정보는 알리지 않는다", () => {
  const s = mergeSettings({ fissures: { ...DEFAULT_SETTINGS.fissures, enabled: true, tiers: [] } });
  const bad = ws({
    alerts: [{ id: "x", expiry: "?", mission: { node: "N", type: "Capture", faction: "G", reward: reward("Orokin Reactor Blueprint") } }],
    fissures: [{ id: "f", expiry: "?", node: "N", missionType: "Capture", enemy: "G", tier: "Lith", isStorm: false, isHard: false }],
    voidTrader: { id: "b", activation: iso(1), expiry: "?", location: "R", inventory: [] },
  });
  expect(evaluate(bad, s, NOW)).toEqual([]);
});

it("하루가 넘게 남으면 일 단위로 보여 준다", () => {
  const at = (min: number) =>
    evaluate(ws({ alerts: [{ id: "a", expiry: iso(min), mission: { node: "N", type: "Capture", faction: "G", reward: reward("Orokin Reactor Blueprint") } }] }), DEFAULT_SETTINGS, NOW)[0].body;
  expect(at(129.5 * 60)).toContain("5일 9시간 30분 남음");
  expect(at(120)).toContain("2시간 남음");
});

it("미리 알리지 못했으면 시작된 직후에 알리고, 둘 중 하나만 간다", () => {
  const s = mergeSettings({});
  const before = evaluate(ws({ cetusCycle: { id: "c", state: "day", activation: iso(-98), expiry: iso(2) } }), s, NOW);
  const night = { id: "c", state: "night", activation: iso(2), expiry: iso(52) };
  const after = evaluate(ws({ cetusCycle: night }), s, NOW + 6 * 60_000);
  expect(after[0].title).toContain("지금 밤");
  expect(after[0].body).toBe("밤이 시작됐어요. 46분 남았어요.");
  expect(after[0].id).toBe(before[0].id);
  expect(evaluate(ws({ cetusCycle: night }), s, NOW + 20 * 60_000)).toHaveLength(0);
});

it("오래된 정보로는 침공을 알리지 않는다", () => {
  const inv = [{ id: "a", node: "N", desc: "", completed: false, attacker: { faction: "Corpus", reward: reward("Forma") }, defender: { faction: "Grineer" } }];
  expect(evaluate(ws({ invasions: inv }), DEFAULT_SETTINGS, NOW)).toHaveLength(1);
  expect(evaluate(ws({ timestamp: iso(-120), invasions: inv }), DEFAULT_SETTINGS, NOW)).toHaveLength(0);
});

it("보상 단어는 한글로 적어도 찾고, 체크 목록과 직접 적은 것을 나눴다 합쳐도 같다", () => {
  const inv = [{ id: "a", node: "N", desc: "", completed: false, attacker: { faction: "Corpus", reward: reward("Orokin Cell") }, defender: { faction: "Grineer" } }];
  expect(evaluate(ws({ invasions: inv }), mergeSettings({ watchItems: ["오로킨 셀"] }), NOW)).toHaveLength(1);
  const words = [...DEFAULT_SETTINGS.watchItems, "Kavat"];
  const { picked, extra } = splitWatch(words);
  expect(extra).toEqual(["Kavat"]);
  expect(joinWatch(picked, extra.join("\n"))).toEqual(words);
});

it("고를 수 있는 미션은 모두 한글 이름이 있다", () => {
  expect(MISSION_CHOICES.filter((m) => missionKo(m) === m)).toEqual([]);
});

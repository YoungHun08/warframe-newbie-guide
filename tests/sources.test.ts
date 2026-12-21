import { describe, expect, it } from "vitest";
import { fromOfficial, itemName } from "../src/lib/official";
import { fetchLatest, type Source } from "../src/lib/sources";
import { fromTennoTools } from "../src/lib/tenno-tools";
import { cycles, steelPath } from "../src/lib/worldstate-common";
import type { WorldState } from "../src/lib/worldstate";

const NOW = Date.parse("2026-12-21T07:26:32Z");
const S = NOW / 1000;
const t = (sec: number) => ({ $date: { $numberLong: String(sec * 1000) } });
const span = (id: string, start: number, end: number) => ({ _id: { $oid: id }, Activation: t(start), Expiry: t(end) });
const counted = (ItemType: string, ItemCount = 1) => ({ countedItems: [{ ItemType, ItemCount }] });

// 2026-12-21에 두 곳에서 실제로 받은 같은 내용을 줄인 것.
const official = () => ({
  Time: S,
  Alerts: [{ ...span("a1", 1797609600, 1798300800), MissionInfo: { location: "SolNode30", missionType: "MT_ARTIFACT", faction: "FC_GRINEER", missionReward: { credits: 10000, ...counted("/Lotus/Types/Items/MiscItems/FormaUmbra") } } }],
  Invasions: [
    { _id: { $oid: "i1" }, Node: "SolNode131", Faction: "FC_CORPUS", DefenderFaction: "FC_GRINEER", Count: 10000, Goal: 40000, LocTag: "/Lotus/Language/Menu/CorpusInvasionGeneric", Completed: false, AttackerReward: counted("/Lotus/Types/Items/Research/EnergyComponent", 3), DefenderReward: counted("/Lotus/Types/Items/Research/ChemComponent", 3) },
    { _id: { $oid: "i2" }, Node: "SolNode210", Faction: "FC_INFESTATION", DefenderFaction: "FC_CORPUS", Count: -15000, Goal: 30000, LocTag: "/Lotus/Language/Menu/InfestedInvasionGeneric", Completed: false, AttackerReward: [], DefenderReward: counted("/Lotus/Types/Items/MiscItems/InfestedAladCoordinate") },
  ],
  ActiveMissions: [
    { ...span("f1", S - 600, S + 600), Node: "SolNode217", MissionType: "MT_EXTERMINATION", Modifier: "VoidT3", Hard: true },
    { ...span("f2", S + 60, S + 6000), Node: "SolNode217", MissionType: "MT_RESCUE", Modifier: "VoidT1" },
  ],
  VoidStorms: [{ ...span("s1", S - 60, S + 600), Node: "CrewBattleNode536", ActiveMissionTier: "VoidT4" }],
  VoidTraders: [{ ...span("b", 1798207200, 1798380000), Node: "SaturnHUB" }],
  SyndicateMissions: [{ Tag: "CetusSyndicate", Expiry: t(1797841903.342) }],
});
const tenno = () => ({
  time: S,
  alerts: { data: [{ id: "a1", start: 1797609600, end: 1798300800, location: "Mars/Olympus", missionType: "Disruption", faction: "Grineer", rewards: { credits: 10000, items: [{ name: "Umbra Forma", count: 1 }] } }] },
  invasions: {
    data: [
      { id: "i1", location: "Ceres/Pallas", score: 10000, endScore: 40000, factionAttacker: "Corpus", factionDefender: "Grineer", rewardsAttacker: { items: [{ name: "Fieldron", count: 3 }] }, rewardsDefender: { items: [{ name: "Detonite Injector", count: 3 }] } },
      { id: "i2", location: "Europa/Naamah", score: -15000, endScore: 30000, factionAttacker: "Infestation", factionDefender: "Corpus", rewardsDefender: { items: [{ name: "Mutalist Alad V Nav Coordinate", count: 1 }] } },
    ],
  },
  fissures: { data: [
    { id: "f1", start: S - 600, end: S + 600, location: "Europa/Orias", missionType: "Exterminate", faction: "Corpus", tier: "Neo", hard: true },
    { id: "f2", start: S + 60, end: S + 6000, location: "Europa/Orias", missionType: "Rescue", faction: "Corpus", tier: "Lith" },
  ] },
  voidstorms: { data: [{ id: "s1", start: S - 60, end: S + 600, location: "Pluto/Peregrine Axis", missionType: "Spy", faction: "Corpus", tier: "Axi" }] },
  voidtraders: { data: [{ id: "b", start: 1798207200, end: 1798380000, location: "Saturn/Kronia Relay" }] },
  bounties: { data: [{ end: 0 }, { end: 1797841903 }] },
});

describe("실시간 정보 바꾸기", () => {
  it("게임사 정보와 tenno.tools가 같은 결과가 된다", () => {
    const a = fromOfficial(official(), NOW);
    expect(a).toEqual(fromTennoTools(tenno(), NOW));
    expect(a.alerts[0].mission).toMatchObject({ node: "Olympus (Mars)", type: "Disruption", reward: { countedItems: [{ type: "Umbra Forma", count: 1 }] } });
    expect(a.invasions.map((i) => i.completion)).toEqual([62.5, 50]);
    expect(a.fissures.map((f) => [f.id, f.tier, f.missionType, f.isStorm, f.isHard])).toEqual([["f1", "Neo", "Extermination", false, true], ["s1", "Axi", "Spy", true, false]]);
    expect(a.voidTrader?.location).toBe("Kronia Relay (Saturn)");
  });

  it("목록이 빠진 응답은 오류로 본다", () => {
    for (const bad of [null, {}, { error: "x" }, { ...official(), ActiveMissions: undefined }]) expect(() => fromOfficial(bad, NOW)).toThrow();
    for (const bad of [null, {}, { ...tenno(), fissures: {} }]) expect(() => fromTennoTools(bad, NOW)).toThrow();
  });

  it("모르는 아이템 코드는 띄어 써서 보여 준다", () => {
    expect(itemName("/Lotus/Types/Gameplay/NewEvent/Resources/NewEventShinyToken")).toBe("New Event Shiny Token");
  });
});

describe("시각 계산", () => {
  const end = 1797841903_342;
  it("시터스 밤은 현상금이 바뀌기 전 50분이다", () => {
    expect(cycles(end, NOW).cetusCycle).toMatchObject({ state: "day", expiry: "2026-12-21T07:41:43.000Z" });
    expect(cycles(end, NOW + 20 * 60_000).cetusCycle).toMatchObject({ state: "night", activation: "2026-12-21T07:41:43.000Z", expiry: "2026-12-21T08:31:43.000Z" });
    expect(cycles(undefined, NOW).cetusCycle).toBeUndefined();
  });
  it("오브 협곡은 26분 40초마다 되풀이된다", () => {
    expect(cycles(end, Date.parse("2026-12-21T06:10:00Z")).vallisCycle).toMatchObject({ state: "cold", activation: "2026-12-21T06:06:48.000Z", expiry: "2026-12-21T06:26:48.000Z" });
    expect(cycles(end, Date.parse("2026-12-21T06:27:00Z")).vallisCycle).toMatchObject({ state: "warm", expiry: "2026-12-21T06:33:28.000Z" });
  });
  it("강철의 길 보상은 월요일 0시(UTC)에 바뀐다", () => {
    expect(steelPath(NOW)).toEqual({ currentReward: { name: "Rifle Riven Mod", cost: 75 }, expiry: "2026-12-28T00:00:00.000Z" });
  });
});

describe("받을 곳 고르기", () => {
  const ws = (minutesAgo: number) => ({ timestamp: new Date(Date.now() - minutesAgo * 60_000).toISOString(), alerts: [], invasions: [], fissures: [] }) as WorldState;
  const f = async () => new Response("");
  const ok = (w: WorldState): Source => async () => w;
  const fail = (m: string): Source => async () => { throw new Error(m); };

  it("새 정보를 주는 첫 번째 곳에서 멈춘다", async () => {
    const a = ws(1);
    expect(await fetchLatest(f, [ok(a), fail("부르면 안 됨")])).toBe(a);
  });
  it("실패하거나 늦으면 다음으로 넘어가고, 모두 오래됐으면 가장 새 것을 쓴다", async () => {
    const [b, c] = [ws(30), ws(70)];
    expect(await fetchLatest(f, [fail("x"), ok(c), ok(b)])).toBe(b);
    expect(await fetchLatest(f, [() => new Promise(() => {}), ok(b)], 20)).toBe(b);
  });
  it("모두 실패하면 첫 오류를 알린다", async () => {
    await expect(fetchLatest(f, [fail("처음"), fail("둘째")])).rejects.toThrow("처음");
  });
});

// 데스크톱 앱(desktop/)만 쓴다. 이름표가 커서 웹사이트에서는 가져오지 않는다.
// 게임사(DE)가 공개하는 월드 상태 -> WorldState. 게임과 1분 안쪽으로 같다.
// 이 주소는 CORS를 허용하지 않아서 브라우저(웹사이트)에서는 읽을 수 없다.
import names from "../data/worldstate-names.json";
import { checkWorldState, type Reward, type WorldState } from "./worldstate";
import { completion, cycles, iso, steelPath } from "./worldstate-common";

export const OFFICIAL_URL = "https://api.warframe.com/cdn/worldState.php";

type Time = { $date: { $numberLong: string } };
interface Timed { _id: { $oid: string }; Activation: Time; Expiry: Time; Node: string }
interface RawReward { credits?: number; items?: string[]; countedItems?: { ItemType: string; ItemCount: number }[] }
interface Raw {
  Time: number;
  Alerts: (Timed & { MissionInfo: { location: string; missionType: string; faction: string; missionReward?: RawReward } })[];
  Invasions: { _id: { $oid: string }; Node: string; Faction: string; DefenderFaction: string; Count: number; Goal: number; LocTag: string; Completed: boolean; AttackerReward?: RawReward; DefenderReward?: RawReward }[];
  ActiveMissions: (Timed & { MissionType: string; Modifier: string; Hard?: boolean })[];
  VoidStorms: (Timed & { ActiveMissionTier: string })[];
  VoidTraders?: Timed[];
  SyndicateMissions?: { Tag: string; Expiry: Time }[];
}

const NODES = names.nodes as unknown as Record<string, [string, string, string] | undefined>;
const MISSIONS = names.missions as Record<string, string | undefined>;
const FACTIONS = names.factions as Record<string, string | undefined>;
const ITEMS = names.items as Record<string, string | undefined>;
const TIERS: Record<string, string> = { VoidT1: "Lith", VoidT2: "Meso", VoidT3: "Neo", VoidT4: "Axi", VoidT5: "Requiem", VoidT6: "Omnia" };
const INVASIONS: Record<string, string> = {
  CorpusInvasionGeneric: "Corpus Siege", GrineerInvasionGeneric: "Grineer Offensive", InfestedInvasionGeneric: "Infested Outbreak", InfestedInvasionBoss: "Phorid Manifestation",
};
/** 이름표에 없는 보상 중 이름이 코드와 다른 것. */
const EXTRA: Record<string, string> = { TauFornaxDogTagAce: "Fornax Alliance Ace Card", TauFornaxResourceChips: "Chips", WeaponPrimaryArcaneUnlocker: "Primary Arcane Adapter", WeaponSecondaryArcaneUnlocker: "Secondary Arcane Adapter" };

const ms = (t: Time) => {
  const n = Number(t?.$date?.$numberLong);
  if (!Number.isFinite(n)) throw new Error("게임사 정보의 시각이 예상과 달라요");
  return n;
};
const last = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const node = (code: string) => NODES[code]?.[0] ?? code;
/** 모르는 아이템은 코드를 띄어 써서 보여 준다: ".../NewEventToken" -> "New Event Token" */
export const itemName = (path: string) =>
  ITEMS[path.toLowerCase().replace("/lotus/storeitems/", "/lotus/").replace("/lotus/types/", "")] ?? EXTRA[last(path)] ?? last(path).replace(/([a-z0-9])([A-Z])/g, "$1 $2");
const reward = (r?: RawReward): Reward => ({
  credits: r?.credits ?? 0,
  items: (r?.items ?? []).map(itemName),
  countedItems: (r?.countedItems ?? []).map((c) => ({ type: itemName(c.ItemType), count: c.ItemCount })),
});

export function fromOfficial(raw: unknown, now: number): WorldState {
  const r = raw as Raw;
  for (const k of ["Alerts", "Invasions", "ActiveMissions", "VoidStorms"] as const) if (!Array.isArray(r?.[k])) throw new Error(`게임사 정보의 ${k} 항목이 예상과 달라요`);
  const started = (x: Timed) => ms(x.Activation) <= now;
  const vt = r.VoidTraders?.filter((v) => ms(v.Expiry) > now).sort((a, b) => ms(a.Activation) - ms(b.Activation))[0];
  const bounty = r.SyndicateMissions?.find((s) => s.Tag === "CetusSyndicate");
  const bountyEnd = bounty && ms(bounty.Expiry);
  return checkWorldState({
    timestamp: iso(r.Time * 1000),
    alerts: r.Alerts.filter(started).map(({ _id, Expiry, MissionInfo: m }) => ({
      id: _id.$oid, expiry: iso(ms(Expiry)),
      mission: { node: node(m.location), type: MISSIONS[m.missionType] ?? m.missionType, faction: FACTIONS[m.faction] ?? m.faction, reward: reward(m.missionReward) },
    })),
    invasions: r.Invasions.map((i) => {
      const vsInfestation = i.Faction === "FC_INFESTATION";
      return {
        id: i._id.$oid, node: node(i.Node), desc: INVASIONS[last(i.LocTag ?? "")] ?? "", completed: i.Completed,
        completion: completion(i.Count, i.Goal, vsInfestation), vsInfestation,
        attacker: { faction: FACTIONS[i.Faction] ?? i.Faction, reward: reward(i.AttackerReward) },
        defender: { faction: FACTIONS[i.DefenderFaction] ?? i.DefenderFaction, reward: reward(i.DefenderReward) },
      };
    }),
    fissures: [
      ...r.ActiveMissions.filter(started).map((f) => ({
        id: f._id.$oid, expiry: iso(ms(f.Expiry)), node: node(f.Node), missionType: MISSIONS[f.MissionType] ?? f.MissionType,
        enemy: NODES[f.Node]?.[1] ?? "", tier: TIERS[f.Modifier] ?? f.Modifier, isStorm: false, isHard: !!f.Hard,
      })),
      ...r.VoidStorms.filter(started).map((f) => ({
        id: f._id.$oid, expiry: iso(ms(f.Expiry)), node: node(f.Node), missionType: NODES[f.Node]?.[2] ?? "",
        enemy: NODES[f.Node]?.[1] ?? "", tier: TIERS[f.ActiveMissionTier] ?? f.ActiveMissionTier, isStorm: true, isHard: false,
      })),
    ],
    voidTrader: vt && { id: vt._id.$oid, activation: iso(ms(vt.Activation)), expiry: iso(ms(vt.Expiry)), location: node(vt.Node), inventory: [] },
    ...cycles(bountyEnd !== undefined && bountyEnd > now ? bountyEnd : undefined, now),
    steelPath: steelPath(now),
  } satisfies WorldState);
}

// 데스크톱 앱(desktop/)도 이 파일을 그대로 가져다 쓴다. 바꿀 때는 desktop 테스트도 함께 돌려 주세요.
// tenno.tools 공개 API -> WorldState. 브라우저에서 바로 읽을 수 있고 게임보다 1~3분쯤 늦다.
import { checkWorldState, type Reward, type WorldState } from "./worldstate";
import { completion, cycles, iso, steelPath } from "./worldstate-common";

export const TENNO_TOOLS_URL = "https://api.tenno.tools/worldstate/pc/alerts,invasions,fissures,voidstorms,voidtraders,bounties";

interface Timed { id: string; start: number; end: number; location: string }
interface Rewards { items?: { name: string; count: number }[]; credits?: number }
interface Mission extends Timed { missionType: string; faction: string }
interface Raw {
  time: number;
  alerts: { data: (Mission & { rewards?: Rewards })[] };
  invasions: {
    data: { id: string; location: string; score: number; endScore: number; factionAttacker: string; factionDefender: string; rewardsAttacker?: Rewards; rewardsDefender?: Rewards }[];
  };
  fissures: { data: (Mission & { tier: string; hard?: boolean })[] };
  voidstorms: { data: (Mission & { tier: string; hard?: boolean })[] };
  voidtraders?: { data: Timed[] };
  bounties?: { data: { end: number }[] };
}

/** "Mars/Olympus" -> "Olympus (Mars)" */
const node = (l: string) => {
  const i = l.indexOf("/");
  return i < 0 ? l : `${l.slice(i + 1)} (${l.slice(0, i)})`;
};
const mission = (t: string) => (t === "Exterminate" ? "Extermination" : t);
const faction = (f: string) => (f === "Infestation" ? "Infested" : f);
const reward = (r?: Rewards): Reward => ({ items: [], credits: r?.credits ?? 0, countedItems: (r?.items ?? []).map((i) => ({ type: i.name, count: i.count })) });
const INVASION: Record<string, string> = { Grineer: "Grineer Offensive", Corpus: "Corpus Siege", Infested: "Infested Outbreak" };

export function fromTennoTools(raw: unknown, now: number): WorldState {
  const r = raw as Raw;
  // 목록이 통째로 빠진 응답을 '진행 중인 것이 없다'로 보여 주지 않는다.
  for (const k of ["alerts", "invasions", "fissures", "voidstorms"] as const) if (!Array.isArray(r?.[k]?.data)) throw new Error(`tenno.tools의 ${k} 항목이 예상과 달라요`);
  const started = (x: Timed) => x.start * 1000 <= now;
  const fissure = (isStorm: boolean) => (f: Raw["fissures"]["data"][number]) => ({
    id: f.id, expiry: iso(f.end * 1000), node: node(f.location), missionType: mission(f.missionType), enemy: faction(f.faction), tier: f.tier, isStorm, isHard: !!f.hard,
  });
  const vt = r.voidtraders?.data.filter((v) => v.end * 1000 > now).sort((a, b) => a.start - b.start)[0];
  const ends = (r.bounties?.data ?? []).map((b) => b.end * 1000).filter((e) => e > now);
  return checkWorldState({
    timestamp: iso(r.time * 1000),
    alerts: r.alerts.data.filter(started).map((a) => ({
      id: a.id, expiry: iso(a.end * 1000), mission: { node: node(a.location), type: mission(a.missionType), faction: faction(a.faction), reward: reward(a.rewards) },
    })),
    invasions: r.invasions.data.map((i) => {
      const [attacker, defender] = [faction(i.factionAttacker), faction(i.factionDefender)];
      const vsInfestation = attacker === "Infested";
      return {
        id: i.id, node: node(i.location), desc: INVASION[attacker] ?? "", completed: Math.abs(i.score) >= i.endScore,
        completion: completion(i.score, i.endScore, vsInfestation), vsInfestation,
        attacker: { faction: attacker, reward: reward(i.rewardsAttacker) }, defender: { faction: defender, reward: reward(i.rewardsDefender) },
      };
    }),
    fissures: [...r.fissures.data.filter(started).map(fissure(false)), ...r.voidstorms.data.filter(started).map(fissure(true))],
    voidTrader: vt && { id: vt.id, activation: iso(vt.start * 1000), expiry: iso(vt.end * 1000), location: node(vt.location), inventory: [] },
    ...cycles(ends.length ? Math.min(...ends) : undefined, now),
    steelPath: steelPath(now),
  } satisfies WorldState);
}

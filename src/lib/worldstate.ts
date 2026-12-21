// 데스크톱 앱(desktop/)도 이 파일을 그대로 가져다 쓴다. 바꿀 때는 desktop 테스트도 함께 돌려 주세요.
// 월드 상태에서 필요한 부분만 정의한 타입과, 예비로 쓰는 warframestat.us 조회 함수. 받는 순서는 sources.ts에서 정한다.
// 문서: https://docs.warframestat.us

export interface CountedItem {
  type: string;
  key?: string;
  count: number;
}

export interface Reward {
  items: string[];
  countedItems: CountedItem[];
  credits: number;
  thumbnail?: string;
}

export interface Invasion {
  id: string;
  node: string;
  desc: string;
  completed: boolean;
  completion?: number;
  vsInfestation?: boolean;
  attacker: { reward?: Reward; faction: string };
  defender: { reward?: Reward; faction: string };
}

export interface Alert {
  id: string;
  expiry: string;
  mission: { node: string; type: string; faction: string; reward: Reward };
}

export interface Fissure {
  id: string;
  expiry: string;
  node: string;
  missionType: string;
  enemy: string;
  tier: string;
  isStorm: boolean;
  isHard: boolean;
  expired?: boolean;
}

export interface VoidTrader {
  id: string;
  activation: string;
  expiry: string;
  location: string;
  inventory: { item: string; ducats: number; credits: number }[];
}

export interface Cycle {
  id: string;
  activation?: string;
  expiry: string;
  state: string;
}

export interface WorldState {
  timestamp: string;
  alerts: Alert[];
  invasions: Invasion[];
  fissures: Fissure[];
  voidTrader?: VoidTrader;
  cetusCycle?: Cycle;
  vallisCycle?: Cycle;
  cambionCycle?: Cycle;
  steelPath?: { currentReward?: { name: string; cost: number }; expiry: string };
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** 오류 응답이나 모양이 다른 응답을 '진행 중인 것이 없다'로 보여 주지 않게 거른다. */
export function checkWorldState(v: unknown): WorldState {
  const data = v as WorldState;
  if (!data || typeof data !== "object" || !Number.isFinite(Date.parse(data.timestamp))) throw new Error("월드 상태 응답이 예상과 달라요");
  for (const key of ["alerts", "invasions", "fissures"] as const) {
    data[key] ??= [];
    if (!Array.isArray(data[key])) throw new Error(`월드 상태의 ${key} 항목이 예상과 달라요`);
  }
  return data;
}

/** 이 API는 콘솔 주소로 물어도 모두 PC 데이터로 넘겨줘서, 플랫폼을 고르지 않는다. */
export async function fetchWorldState(fetchFn: FetchLike): Promise<WorldState> {
  const res = await fetchFn(`https://api.warframestat.us/pc/?language=en`, {
    headers: { Accept: "application/json", "User-Agent": "wf-newbie-alert/0.1 (desktop app)" },
  });
  if (!res.ok) throw new Error(`월드 상태 조회 실패 (HTTP ${res.status})`);
  return checkWorldState(await res.json());
}

/** 이만큼 지난 데이터는 '오래됐다'고 알린다. API가 보통 몇 분마다 갱신된다. */
const STALE_MIN = 10;

/** 게임 데이터가 만들어진 지 몇 분 됐는지와 오래됐는지. 시각을 알 수 없으면 undefined. */
export function dataAge(ws: Pick<WorldState, "timestamp">, now = Date.now()): { at: number; minutes: number; stale: boolean } | undefined {
  const at = Date.parse(ws.timestamp);
  if (!Number.isFinite(at)) return undefined;
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  return { at, minutes, stale: minutes >= STALE_MIN };
}

/** 끝난 시각이 지났거나 시각을 알 수 없으면, 그 상태를 '지금'이라고 말할 수 없다. */
export const isOver = (expiry: string, now = Date.now()) => !(Date.parse(expiry) > now);

/** 보상에 들어 있는 아이템 이름들 (영어 원문). */
export function rewardNames(r: Reward | undefined): string[] {
  if (!r) return [];
  return [...(r.items ?? []), ...(r.countedItems ?? []).map((c) => c.type)];
}

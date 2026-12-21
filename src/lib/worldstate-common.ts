// 데스크톱 앱(desktop/)도 이 파일을 그대로 가져다 쓴다. 바꿀 때는 desktop 테스트도 함께 돌려 주세요.
// 여러 곳에서 받은 월드 상태를 같은 모양으로 바꿀 때 함께 쓰는 계산.
import type { Cycle, WorldState } from "./worldstate";

export const iso = (ms: number) => new Date(ms).toISOString();

/** 침공 진행도(%). 인페스티드 침공은 한쪽으로만, 나머지는 가운데에서 양쪽으로 움직인다. */
export const completion = (count: number, goal: number, infested: boolean) => (1 + count / goal) * (infested ? 100 : 50);

const MIN = 60_000;
const NIGHT = 50 * MIN;
const DAY = 100 * MIN;
/** 따뜻함이 시작된 기준 시각 (WFCD warframe-worldstate-parser와 같은 값). */
const VALLIS_START = Date.parse("2026-02-04T19:46:48Z");
const VALLIS_LOOP = 1600_000;
const VALLIS_WARM = 400_000;

/** 시터스와 캠비온은 현상금이 바뀌는 때에 밤(보메)이 끝난다. 밤은 그 전 50분이다. */
function bountyCycle(id: string, end: number, now: number, day: string, night: string): Cycle {
  const dark = end - now <= NIGHT;
  const expiry = dark ? end : end - NIGHT;
  return { id: `${id}${expiry}`, activation: iso(expiry - (dark ? NIGHT : DAY)), expiry: iso(expiry), state: dark ? night : day };
}

export function cycles(bountyEnd: number | undefined, now: number): Pick<WorldState, "cetusCycle" | "vallisCycle" | "cambionCycle"> {
  const at = (now - VALLIS_START) % VALLIS_LOOP;
  const start = now - at;
  const warm = at < VALLIS_WARM;
  const expiry = start + (warm ? VALLIS_WARM : VALLIS_LOOP);
  const end = bountyEnd === undefined ? undefined : Math.floor(bountyEnd / 1000) * 1000;
  return {
    cetusCycle: end === undefined ? undefined : bountyCycle("cetus", end, now, "day", "night"),
    cambionCycle: end === undefined ? undefined : bountyCycle("cambion", end, now, "fass", "vome"),
    vallisCycle: { id: `vallis${expiry}`, activation: iso(warm ? start : start + VALLIS_WARM), expiry: iso(expiry), state: warm ? "warm" : "cold" },
  };
}

const WEEK = 7 * 24 * 60 * MIN;
const STEEL_START = Date.parse("2020-11-16T00:00:00Z");
/** 8주마다 되풀이되는 강철의 길 상점 보상 (WFCD warframe-worldstate-data, MIT). */
const STEEL_REWARDS = [
  { name: "Umbra Forma Blueprint", cost: 150 },
  { name: "50,000 Kuva", cost: 55 },
  { name: "Kitgun Riven Mod", cost: 75 },
  { name: "3x Forma", cost: 75 },
  { name: "Zaw Riven Mod", cost: 75 },
  { name: "30,000 Endo", cost: 150 },
  { name: "Rifle Riven Mod", cost: 75 },
  { name: "Shotgun Riven Mod", cost: 75 },
];

export function steelPath(now: number): NonNullable<WorldState["steelPath"]> {
  const week = Math.floor((now - STEEL_START) / WEEK);
  return { currentReward: STEEL_REWARDS[week % STEEL_REWARDS.length], expiry: iso(STEEL_START + (week + 1) * WEEK) };
}

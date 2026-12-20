// 무기 성장 화면의 공통 계산. 무기 정보(MR 등)는 공식 데이터(weapons-official.json)에서만 읽는다.
import data from "../data/weapons-official.json" with { type: "json" };
import { STAGES, STRONG, type Slot } from "../content/weapon-guide.ts";
import { ITEMS, marketUrl } from "./items.ts";

export interface Weapon {
  en: string;
  ko: string;
  slot: Slot;
  mr: number;
  img: string;
  crit: number;
  critMult: number;
  status: number;
  desc: string;
  wiki: string;
  tradable: boolean;
}

export const WEAPONS = data.weapons as Weapon[];
export const WEAPON_SOURCE = data.source;

const byName = new Map(WEAPONS.map((w) => [w.en, w]));
export const weaponByName = (en: string) => byName.get(en);

/** 추천 목록(STAGES + STRONG)에 나오는 무기 이름, 중복 제외. */
export function guideWeaponNames(): string[] {
  const names = new Set<string>();
  for (const s of STAGES) for (const list of Object.values(s.picks)) list.forEach((p) => names.add(p.en));
  for (const list of Object.values(STRONG)) list.forEach((p) => names.add(p.en));
  return [...names];
}

/** MR에 맞는 진행 단계 id. 0~3 s1, 4~7 s2, 8~12 s3, 13 이상 s4. */
export function stageForMr(mr: number): string {
  if (mr <= 3) return "s1";
  if (mr <= 7) return "s2";
  if (mr <= 12) return "s3";
  return "s4";
}

/** available: 지금 MR로 쓸 수 있는 추천 무기 수, next: 바로 다음 랭크에서 열리는 수 (중복 제외). */
export function weaponCounts(mr: number): { available: number; next: number } {
  let available = 0;
  let next = 0;
  for (const en of guideWeaponNames()) {
    const w = byName.get(en);
    if (!w) continue;
    if (w.mr <= mr) available++;
    if (w.mr === mr + 1) next++;
  }
  return { available, next };
}

/** warframe.market 에 실제로 있는 항목(무기 이름 또는 세트)만 링크한다. */
export function weaponMarketUrl(w: Weapon): string | undefined {
  if (!w.tradable) return undefined;
  const want = [w.en.toLowerCase(), `${w.en} set`.toLowerCase()];
  const hit = ITEMS.find((i) => want.includes(i.e.toLowerCase()));
  return hit ? marketUrl(hit.s) : undefined;
}

/** 이 화면에 나오는 무기들 중 능력치 최댓값 (막대 그래프 기준). */
export const STAT_MAX = {
  crit: Math.max(...WEAPONS.map((w) => w.crit)),
  critMult: Math.max(...WEAPONS.map((w) => w.critMult)),
  status: Math.max(...WEAPONS.map((w) => w.status)),
};

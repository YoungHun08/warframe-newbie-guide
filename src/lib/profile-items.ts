// 공개 프로필의 장비 경로(uniqueName)를 한국어 이름으로 바꾼다.
// 데이터: scripts/build-profile-items.mjs 가 @wfcd/items 에서 뽑은 src/data/profile-items.json
import data from "../data/profile-items.json";

export type ItemCat = "frame" | "primary" | "secondary" | "melee" | "archgun" | "archmelee" | "sentinel";
export type ItemVariant = "" | "prime" | "kuva" | "tenet";

export interface ProfileItem {
  /** 게임 속 장비 경로 */
  u: string;
  /** 영어 이름 */
  e: string;
  /** 한국어 이름 */
  k: string;
  c: ItemCat;
  v?: ItemVariant;
}

export const PROFILE_ITEMS = data.items as ProfileItem[];
export const PROFILE_ITEMS_SOURCE = data.source;

export const CAT_LABEL: Record<ItemCat, string> = {
  frame: "워프레임",
  primary: "주무기",
  secondary: "보조무기",
  melee: "근접무기",
  archgun: "아크건",
  archmelee: "아크 근접",
  sentinel: "센티넬 무기",
};
export const VARIANT_LABEL: Record<Exclude<ItemVariant, "">, string> = { prime: "프라임", kuva: "쿠바", tenet: "테넷" };

const byPath = new Map(PROFILE_ITEMS.map((i) => [i.u, i]));
/** 경로가 정확히 같은 장비만 찾는다 (일반판과 프라임은 경로가 달라요). */
export const itemByPath = (path: string) => byPath.get(path);

export interface XpRow {
  path: string;
  xp: number;
  item?: ProfileItem;
}

/**
 * 경험치 기록 정리: 0보다 큰 것만, 같은 장비는 하나로 합치고(큰 값 사용), 경험치 높은 순.
 * 이름표에 없는 경로(꾸미기 아이템, 새로 나온 장비 등)는 item 없이 남긴다.
 */
export function xpRows(list: readonly { path: string; xp: number }[]): XpRow[] {
  const best = new Map<string, number>();
  for (const { path, xp } of list) {
    if (typeof path !== "string" || !path || !Number.isFinite(xp) || xp <= 0) continue;
    best.set(path, Math.max(best.get(path) ?? 0, xp));
  }
  return [...best]
    .map(([path, xp]) => ({ path, xp, item: byPath.get(path) }))
    .sort((a, b) => b.xp - a.xp || a.path.localeCompare(b.path));
}

/** 한국어·영어 이름 검색 (띄어쓰기·대소문자 무시) */
export function matchItem(row: XpRow, q: string): boolean {
  const n = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  const want = n(q);
  if (!want) return true;
  return !!row.item && (n(row.item.k).includes(want) || n(row.item.e).includes(want));
}

/** 경험치 숫자: 천 단위 쉼표 */
export const fmtXp = (n: number) => `${Math.round(n).toLocaleString("en-US")} XP`;

/** 무기 성장 카드용: 영어 이름이 같은 무기(워프레임 제외)의 경로 목록 */
export function weaponPaths(en: string): string[] {
  return PROFILE_ITEMS.filter((i) => i.c !== "frame" && i.e === en).map((i) => i.u);
}

// 영어 아이템 이름 -> 한국어 이름. warframe.market 목록(빌드 때 받아 둔 것) + 직접 만든 표.
import raw from "../data/items-ko.json" with { type: "json" };
import { itemKo as manualKo } from "./names.ts";

export interface MarketItem {
  s: string; // slug
  e: string; // English
  k: string; // Korean
}
export const ITEMS = raw as MarketItem[];

const byEn = new Map(ITEMS.map((i) => [i.e.toLowerCase(), i.k]));

export function itemKo(en: string): string {
  const m = en.match(/^(\d+)x\s+(.*)$/);
  if (m) return `${itemKo(m[2])} x${m[1]}`;
  const manual = manualKo(en);
  if (manual !== en) return manual;
  return byEn.get(en.toLowerCase()) ?? en;
}

export const marketUrl = (slug: string) => `https://warframe.market/ko/items/${slug}`;

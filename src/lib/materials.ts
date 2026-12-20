import tables from "../data/tables.json";
import { norm } from "./guides";
import { PROFILE_ITEMS } from "./profile-items";

// 시트의 결과 열에는 제작 비용과 획득처 메모도 섞여 있다.
const notes = new Map([
  ["포르마 처먹음", "포르마 필요"],
  ["두캇 1000개", "두캇 1,000개"],
  ["크라이오틱 30000개", "크라이오틱 30,000개"],
  ["캡틴 보어 / 렉 크릴 - 세레스", "획득처 · 세레스의 캡틴 보어 / 렉 크릴"],
]);
export const materials = tables.materials.map(({ material, usedFor }) => ({
  material,
  targets: usedFor.filter((name) => !notes.has(name)),
  memo: usedFor.flatMap((name) => notes.get(name) ?? []),
}));
const byName = new Map(materials.map((m) => [norm(m.material), m]));
// 중간 제작 단계가 한 행에 이어지는 경우, 별도 행이 없더라도 판매를 권하지 않는다.
const inChain = new Set(materials.flatMap((m) => m.targets.map(norm)));
const weapons = PROFILE_ITEMS.filter((i) => ["primary", "secondary", "melee"].includes(i.c));

export function searchWeapons(input: string) {
  const q = norm(input);
  if (!q) return [];
  return weapons.flatMap(({ k, e }) => {
    const key = norm(k);
    const en = norm(e);
    if (!key.includes(q) && !en.includes(q)) return [];
    const material = byName.get(key);
    const status = material ? "keep" : inChain.has(key) ? "check" : "sell";
    return [{ name: k, material, status, exact: key === q || en === q }];
  }).sort((a, b) => Number(b.exact) - Number(a.exact) || Number(!!b.material) - Number(!!a.material));
}

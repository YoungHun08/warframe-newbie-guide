// 게임사(DE) 월드 상태의 내부 코드를 영어 이름으로 바꾸는 표를 만든다 (데스크톱 앱만 사용).
// 출처: WFCD warframe-worldstate-data (MIT). 새 지역이나 보상이 코드로 보이면 다시 실행한다.
// 사용법: node scripts/build-worldstate-names.mjs
import { writeFile } from "node:fs/promises";

const base = "https://raw.githubusercontent.com/WFCD/warframe-worldstate-data/master/data";
const get = async (name) => {
  const res = await fetch(`${base}/${name}.json`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
};
const [nodes, missions, factions, languages] = await Promise.all(["solNodes", "missionTypes", "factionsData", "languages"].map(get));
const values = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.value]));

const items = {};
for (const [k, v] of Object.entries(languages)) {
  const key = k.toLowerCase().replace("/lotus/storeitems/", "/lotus/");
  if (/^\/lotus\/types\/(items|recipes)\//.test(key)) items[key.slice("/lotus/types/".length)] = v.value;
}
const out = {
  nodes: Object.fromEntries(Object.entries(nodes).map(([k, v]) => [k, [v.value, v.enemy ?? "", v.type ?? ""]])),
  missions: values(missions),
  factions: values(factions),
  items,
};
if (Object.keys(out.nodes).length < 300 || Object.keys(items).length < 100) throw new Error("받은 이름표가 너무 작아요");
await writeFile(new URL("../src/data/worldstate-names.json", import.meta.url), JSON.stringify(out) + "\n");
console.log(`지역 ${Object.keys(out.nodes).length}, 아이템 ${Object.keys(items).length}`);

// WFCD warframe-items(@wfcd/items, MIT) 데이터에서 무기 성장 화면에 나오는 무기만 뽑아
// src/data/weapons-official.json 으로 저장한다. 무기 목록은 src/content/weapon-guide.ts 에서 읽는다
// (Node 22.18+ 의 TypeScript 직접 실행 기능 사용).
// 사용법:
//   mkdir -p /tmp/wfitems && (cd /tmp/wfitems && npm pack @wfcd/items@1.1276.59 && tar xzf wfcd-items-*.tgz)
//   npm run build-weapons -- /tmp/wfitems/package
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { STAGES, STRONG } from "../src/content/weapon-guide.ts";

const pkg = process.argv[2];
if (!pkg) throw new Error("usage: node scripts/build-weapons.mjs <path to @wfcd/items package>");
const json = async (p) => JSON.parse(await readFile(join(pkg, p), "utf8"));
const [primary, secondary, melee, ko, meta] = await Promise.all([
  json("data/json/Primary.json"),
  json("data/json/Secondary.json"),
  json("data/json/Melee.json"),
  json("data/json/i18n/ko.json"),
  json("package.json"),
]);

// 내용 파일에 나오는 무기 이름 (나온 순서대로, 중복 제외)
const names = [];
const add = (en) => !names.includes(en) && names.push(en);
for (const s of STAGES) for (const list of Object.values(s.picks)) list.forEach((p) => add(p.en));
for (const list of Object.values(STRONG)) list.forEach((p) => add(p.en));

const bySlot = { primary, secondary, melee };
const round = (n) => Math.round((n ?? 0) * 100) / 100;
const missing = [];
const weapons = [];
for (const en of names) {
  const hit = Object.entries(bySlot)
    .map(([slot, list]) => [slot, list.find((w) => w.name === en)])
    .find(([, w]) => w);
  if (!hit) {
    missing.push(en);
    continue;
  }
  const [slot, w] = hit;
  const k = ko[w.uniqueName] ?? {};
  weapons.push({
    en,
    ko: k.name ?? en,
    slot,
    mr: w.masteryReq ?? 0,
    img: w.imageName,
    crit: round(w.criticalChance),
    critMult: round(w.criticalMultiplier),
    status: round(w.procChance),
    desc: k.description || w.description || "",
    wiki: w.wikiaUrl ?? "",
    tradable: !!w.tradable,
  });
}
if (missing.length) {
  console.error(`공식 데이터에 없는 무기: ${missing.join(", ")}`);
  process.exit(1);
}

await writeFile("src/data/weapons-official.json", JSON.stringify({ source: `@wfcd/items ${meta.version}`, weapons }, null, 1) + "\n");
console.log(`weapons-official.json: ${weapons.length}종 (${meta.version})`);

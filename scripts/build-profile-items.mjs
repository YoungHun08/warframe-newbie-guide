// '내 진행도' 화면용 장비 이름표: 공개 프로필의 장비 경로(uniqueName) → 영어·한국어 이름.
// WFCD warframe-items(@wfcd/items, MIT)에서 숙련 경험치가 쌓이는 장비만 뽑아
// src/data/profile-items.json 으로 저장한다. 전체 패키지는 브라우저 번들에 넣지 않는다.
// 사용법:
//   items_dir=$(mktemp -d)
//   (cd "$items_dir" && npm pack @wfcd/items@1.1276.59 --silent && tar xzf wfcd-items-1.1276.59.tgz)
//   node scripts/build-profile-items.mjs "$items_dir/package"
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const pkg = process.argv[2];
if (!pkg) throw new Error("usage: node scripts/build-profile-items.mjs <path to @wfcd/items package>");
const json = async (p) => JSON.parse(await readFile(join(pkg, p), "utf8"));

// 파일 이름 → 화면에서 쓰는 분류 코드
const FILES = {
  Warframes: "frame",
  Primary: "primary",
  Secondary: "secondary",
  Melee: "melee",
  "Arch-Gun": "archgun",
  "Arch-Melee": "archmelee",
  SentinelWeapons: "sentinel",
};
// 이름이 같은 특수 경로라 프로필 경험치와 헷갈리는 항목
const EXCLUDE = new Set(["/Lotus/Weapons/Tenno/Grimoire/TnDoppelgangerGrimoire"]);

const [ko, meta] = await Promise.all([json("data/json/i18n/ko.json"), json("package.json")]);

function variant(item) {
  if (item.isPrime || / Prime\b/.test(item.name)) return "prime";
  if (/^Kuva /.test(item.name)) return "kuva";
  if (/^Tenet /.test(item.name)) return "tenet";
  return "";
}

const items = [];
const seen = new Set();
for (const [file, cat] of Object.entries(FILES)) {
  for (const item of await json(`data/json/${file}.json`)) {
    if (!item.masterable || EXCLUDE.has(item.uniqueName) || seen.has(item.uniqueName)) continue;
    seen.add(item.uniqueName);
    const row = { u: item.uniqueName, e: item.name, k: ko[item.uniqueName]?.name || item.name, c: cat };
    const v = variant(item);
    if (v) row.v = v;
    items.push(row);
  }
}
items.sort((a, b) => a.u.localeCompare(b.u));

await writeFile("src/data/profile-items.json", JSON.stringify({ source: `@wfcd/items ${meta.version}`, items }) + "\n");
console.log(`profile-items.json: ${items.length}종 (${meta.version})`);

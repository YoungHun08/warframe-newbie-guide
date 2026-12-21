// WFCD warframe-items(@wfcd/items, MIT) 데이터에서 워프레임 정보(공식 한국어 설명, 어빌리티, 능력치, 부품 드랍)를 뽑아
// src/data/frames-official.json 으로 저장한다. 패키지가 100MB라 의존성에 넣지 않고 필요할 때만 받는다.
// 사용법:
//   mkdir -p /tmp/wfitems && (cd /tmp/wfitems && npm pack @wfcd/items && tar xzf wfcd-items-*.tgz)
//   node scripts/build-frames.mjs /tmp/wfitems/package
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { cleanText } from "./clean-text.mjs";

const pkg = process.argv[2];
if (!pkg) throw new Error("usage: node scripts/build-frames.mjs <path to @wfcd/items package>");
const json = async (p) => JSON.parse(await readFile(join(pkg, "data/json", p), "utf8"));
const [frames, components, ko, meta] = await Promise.all([
  json("Warframes.json"),
  json("Components.json"),
  json("i18n/ko.json"),
  readFile(join(pkg, "package.json"), "utf8").then(JSON.parse),
]);
const compByName = new Map(components.map((c) => [c.uniqueName, c]));
const PART_KO = { Blueprint: "설계도", Neuroptics: "뉴로옵틱스", Chassis: "섀시", Systems: "시스템" };
const round = (n) => Math.round(n * 100) / 100;

const out = frames
  .filter((f) => f.category === "Warframes" && f.abilities?.length)
  .map((f) => {
    const k = ko[f.uniqueName] ?? {};
    const abilities = f.abilities.map((a, i) => {
      const ka = k.abilities?.find((x) => x.abilityUniqueName === a.uniqueName) ?? k.abilities?.[i];
      return { name: ka?.abilityName ?? a.name, desc: cleanText(ka?.description ?? a.description ?? ""), img: a.imageName ?? "" };
    });
    const parts = (f.components ?? [])
      .map((c) => compByName.get(c.uniqueName) ?? { name: c.uniqueName.split("/").pop(), uniqueName: c.uniqueName })
      .filter((c) => PART_KO[c.name])
      .map((c) => ({
        part: PART_KO[c.name],
        drops: (c.drops ?? [])
          .slice()
          .sort((a, b) => b.chance - a.chance)
          .slice(0, 4)
          .map((d) => ({ where: d.location, chance: round(d.chance) })),
      }));
    return {
      en: f.name,
      ko: k.name ?? f.name,
      prime: !!f.isPrime,
      desc: cleanText(k.description ?? f.description ?? ""),
      passive: cleanText(k.passiveDescription ?? f.passiveDescription ?? ""),
      abilities,
      stats: { health: f.health, shield: f.shield, armor: f.armor, energy: f.power, sprint: round(f.sprintSpeed ?? 1) },
      mr: f.masteryReq ?? 0,
      released: f.introduced?.date ?? "",
      wiki: f.wikiaUrl ?? "",
      img: f.imageName ?? "",
      parts,
    };
  })
  .sort((a, b) => a.ko.localeCompare(b.ko, "ko"));

await writeFile(
  new URL("../src/data/frames-official.json", import.meta.url),
  JSON.stringify({ source: `@wfcd/items ${meta.version}`, frames: out }),
);
console.log(`saved ${out.length} warframes from @wfcd/items ${meta.version}`);

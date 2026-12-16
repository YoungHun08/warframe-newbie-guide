// @wfcd/items 의 퀘스트 목록에서 공식 한국어 이름/설명을 뽑아 src/data/quests-official.json 으로 저장한다.
// 사용법: node scripts/build-quests.mjs <path to @wfcd/items package>  (받는 법은 build-frames.mjs 참고)
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const pkg = process.argv[2];
if (!pkg) throw new Error("usage: node scripts/build-quests.mjs <path to @wfcd/items package>");
const json = async (p) => JSON.parse(await readFile(join(pkg, "data/json", p), "utf8"));
const [quests, ko] = await Promise.all([json("Quests.json"), json("i18n/ko.json")]);
const out = quests
  .map((q) => ({ en: q.name, ko: ko[q.uniqueName]?.name ?? q.name, desc: (ko[q.uniqueName]?.description ?? q.description ?? "").trim() }))
  .filter((q) => q.desc);
await writeFile(new URL("../src/data/quests-official.json", import.meta.url), JSON.stringify(out));
console.log(`saved ${out.length} quests`);

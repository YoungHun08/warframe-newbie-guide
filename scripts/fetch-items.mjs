// warframe.market 아이템 목록(한국어/영어 이름)을 받아 src/data/items-ko.json 으로 저장한다.
// warframe.market API는 브라우저에서 직접 부를 수 없어서(CORS 미지원) 빌드 전에 미리 받아 둔다.
// 사용법: node scripts/fetch-items.mjs
import { writeFile } from "node:fs/promises";

const res = await fetch("https://api.warframe.market/v2/items", {
  headers: { Language: "ko", "User-Agent": "wf-newbie-guide/0.1 (build script)" },
});
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const { data } = await res.json();
const items = data
  .map((d) => ({ s: d.slug, e: d.i18n.en?.name ?? d.slug, k: d.i18n.ko?.name ?? d.i18n.en?.name ?? d.slug }))
  .sort((a, b) => a.k.localeCompare(b.k, "ko"));
await writeFile(new URL("../src/data/items-ko.json", import.meta.url), JSON.stringify(items));
console.log(`saved ${items.length} items`);

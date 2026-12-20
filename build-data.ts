import official from "./src/data/frames-official.json" with { type: "json" };
import tables from "./src/data/tables.json" with { type: "json" };
import { STEPS } from "./src/content/steps.ts";
import { articleById } from "./src/content/articles.ts";
import { GUIDES, findGuide } from "./src/lib/guides.ts";
import { MAIN, nameOf, questKey } from "./src/lib/quests.ts";
import { guideWeaponNames, weaponByName } from "./src/lib/weapons.ts";

// 홈에는 실제 링크와 기존 저장 키가 필요하다. 원본 목록 대신 필요한 값만 Vite가 삽입한다.
const homeData = {
  steps: STEPS.map((step) => ({
    ...step,
    article: articleById(step.read)?.title ?? "",
    guides: step.guides.map((title) => findGuide(title)).filter(Boolean),
  })),
  quests: MAIN.map((q) => ({ key: questKey(q), name: nameOf(q) })),
  ranks: guideWeaponNames().flatMap((name) => weaponByName(name)?.mr ?? []),
};

const names = new Set(official.frames.map((f) => f.ko));
for (const f of tables.frames) names.add(f.name);
for (const g of GUIDES) {
  if (g.tab === "워프레임 모딩" && g.cat && !["기타 모딩", "작성일자"].includes(g.cat)) names.add(g.cat);
}

export const define = {
  __HOME__: JSON.stringify(homeData),
  __FRAME_NAMES__: JSON.stringify([...names].sort((a, b) => a.localeCompare(b, "ko"))),
};

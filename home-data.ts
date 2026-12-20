import { STEPS } from "./src/content/steps.ts";
import { articleById } from "./src/content/articles.ts";
import { findGuide } from "./src/lib/guides.ts";
import { MAIN, nameOf, questKey } from "./src/lib/quests.ts";
import { guideWeaponNames, weaponByName } from "./src/lib/weapons.ts";

// 홈에는 실제 링크와 기존 저장 키가 필요하다. 원본 목록 대신 필요한 값만 Vite가 삽입한다.
export const homeData = {
  steps: STEPS.map((step) => ({
    ...step,
    article: articleById(step.read)?.title ?? "",
    guides: step.guides.map((title) => findGuide(title)).filter(Boolean),
  })),
  quests: MAIN.map((q) => ({ key: questKey(q), name: nameOf(q) })),
  ranks: guideWeaponNames().flatMap((name) => weaponByName(name)?.mr ?? []),
};

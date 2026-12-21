// 강철의 길을 열 때 깨야 하는 노드. 목록은 scripts/build-nodes.py 가 만든다.
import data from "../data/nodes.json" with { type: "json" };

export interface StarNode {
  id: string;
  name: string;
  type: string;
  lv: number[];
}
export const NODES_CHECKED = data.checked;
export const PLANETS = data.planets as { id: string; name: string; nodes: StarNode[] }[];
export const ALL_NODES = PLANETS.flatMap((p) => p.nodes);
const IDS = new Set(ALL_NODES.map((n) => n.id));

/** 예전 기록에 남아 있는 교차점 이름 → 지금 이름 */
const OLD_IDS: Record<string, string> = { PlutoToSednaJunction: "ErisToSednaJunction" };

/** 공개 프로필의 미션 기록 중 이 목록에 있고 한 번 이상 완료한 노드 */
export function completedNodeIds(missions: { key: string; completes: number }[]): string[] {
  return [...new Set(missions.filter((m) => m.completes >= 1).map((m) => OLD_IDS[m.key] ?? m.key).filter((id) => IDS.has(id)))];
}

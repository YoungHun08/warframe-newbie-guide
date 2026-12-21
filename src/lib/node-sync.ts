// 강철의 길 준비 화면의 '복사한 기록으로 체크': 확인 화면 없이 미션 기록만 바로 바꾼다.
// 확실할 때만 저장하고, 조금이라도 애매하면 저장하지 않고 이유를 돌려준다 (내 진행도의 확인 화면으로 보낸다).
import { ALL_NODES, completedNodeIds } from "./nodes.ts";
import { parseProfileText, summarizeMissions } from "./profile.ts";
import { doneNodes, getProfile, getRememberedId, savedAccountRelation, saveProfile } from "./progress.ts";

export type SyncResult =
  | { ok: true; added: number; left: number }
  /** setup: 기억한 계정이나 저장된 기록이 없음, no-missions: 미션 기록이 없거나 비어 있음, older: 저장된 것보다 기록이 적음 */
  | { ok: false; reason: "setup" | "no-missions" | "older" | "storage" };

/** 저장된 기록이 있고 그 계정을 기억하고 있을 때만 바로 체크할 수 있다. */
export const canSync = () => !!getRememberedId() && !!getProfile();

/** 복사한 공식 프로필로 깬 노드를 체크한다. 내용이 잘못됐거나 다른 계정이면 ProfileError를 던진다. */
export function syncNodes(text: string): SyncResult {
  if (!canSync()) return { ok: false, reason: "setup" };
  const p = parseProfileText(text, getRememberedId());
  if (savedAccountRelation(p.accountId) !== "same") return { ok: false, reason: "setup" };
  if (!p.missions) return { ok: false, reason: "no-missions" };
  const sum = summarizeMissions(p.missions);
  if (!sum.completed) return { ok: false, reason: "no-missions" };

  const nodes = completedNodeIds(p.missions);
  const old = getProfile()?.missions;
  if (old && (sum.completed < old.completed || sum.steelPath < old.steelPath || old.nodes?.some((n) => !nodes.includes(n)))) return { ok: false, reason: "older" };

  const before = doneNodes();
  if (!saveProfile({ missions: { ...sum, nodes } })) return { ok: false, reason: "storage" };
  const after = doneNodes();
  return {
    ok: true,
    added: ALL_NODES.filter((n) => after.has(n.id) && !before.has(n.id)).length,
    left: ALL_NODES.filter((n) => !after.has(n.id)).length,
  };
}

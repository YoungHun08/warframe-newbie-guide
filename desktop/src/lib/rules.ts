// 월드 상태 + 설정 -> 보낼 알림 목록. 부작용이 없는 순수 함수라 테스트하기 쉽다.

import { itemKo, josa, missionKo, stateKo, tierKo, WORLD_KO } from "@web/lib/names";
import type { CycleWorld, Settings } from "./settings";
import { isOver, rewardNames, type Cycle, type WorldState } from "@web/lib/worldstate";

export interface AlertNotice {
  /** 같은 알림을 두 번 보내지 않기 위한 고유 키. */
  id: string;
  title: string;
  body: string;
  /** 이 시각이 지나면 중복 방지 기록에서 지워도 된다 (ms). */
  expiresAt: number;
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

function matches(name: string, watch: string[]): boolean {
  const n = name.toLowerCase();
  return watch.some((w) => w.trim() && n.includes(w.trim().toLowerCase()));
}

function fmtMinutes(ms: number): string {
  const m = Math.max(0, Math.round(ms / MIN));
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h}시간 ${m % 60}분` : `${h}시간`;
}

export function evaluate(ws: WorldState, s: Settings, now: number): AlertNotice[] {
  const out: AlertNotice[] = [];

  if (s.invasions) {
    for (const inv of ws.invasions) {
      if (inv.completed) continue;
      const sides = [inv.attacker, inv.defender];
      for (const side of sides) {
        for (const name of rewardNames(side.reward)) {
          if (!matches(name, s.watchItems)) continue;
          out.push({
            id: `inv:${inv.id}:${name}`,
            title: `침공 보상: ${itemKo(name)}`,
            body: `${inv.node} - ${side.faction} 편을 들면 받을 수 있어요.`,
            expiresAt: now + 3 * DAY,
          });
        }
      }
    }
  }

  if (s.alerts) {
    for (const a of ws.alerts) {
      const exp = Date.parse(a.expiry);
      if (isOver(a.expiry, now)) continue;
      for (const name of rewardNames(a.mission.reward)) {
        if (!matches(name, s.watchItems)) continue;
        out.push({
          id: `alert:${a.id}:${name}`,
          title: `알럿 보상: ${itemKo(name)}`,
          body: `${a.mission.node} ${missionKo(a.mission.type)} - ${fmtMinutes(exp - now)} 남음`,
          expiresAt: exp,
        });
      }
    }
  }

  const vt = ws.voidTrader;
  if (s.baro && vt) {
    const start = Date.parse(vt.activation);
    const end = Date.parse(vt.expiry);
    if (now >= start && now < end) {
      out.push({
        id: `baro:arrived:${vt.activation}`,
        title: "바로 키티어 도착!",
        body: `${vt.location}에 있어요. ${fmtMinutes(end - now)} 뒤 떠나요.`,
        expiresAt: end,
      });
    } else if (s.baroLeadMinutes > 0 && now < start && start - now <= s.baroLeadMinutes * MIN) {
      out.push({
        id: `baro:soon:${vt.activation}`,
        title: "바로 키티어가 곧 와요",
        body: `${fmtMinutes(start - now)} 뒤 ${vt.location}에 도착해요.`,
        expiresAt: end,
      });
    }
  }

  const cycles: Record<CycleWorld, Cycle | undefined> = {
    cetus: ws.cetusCycle,
    vallis: ws.vallisCycle,
    cambion: ws.cambionCycle,
  };
  for (const world of Object.keys(cycles) as CycleWorld[]) {
    const want = s.cycles[world];
    const c = cycles[world];
    if (!want || !c) continue;
    const exp = Date.parse(c.expiry);
    const left = exp - now;
    // 지금 상태가 원하는 상태가 아니고, 곧 바뀔 때 알린다. (두 상태가 번갈아 오는 구조)
    if (c.state !== want && left > 0 && left <= s.cycleLeadMinutes * MIN) {
      out.push({
        id: `cycle:${world}:${c.expiry}`,
        title: `${WORLD_KO[world]}: 곧 ${stateKo(want)}`,
        body: `${fmtMinutes(left)} 뒤 ${josa(stateKo(want), "이", "가")} 시작돼요.`,
        expiresAt: exp + DAY,
      });
    }
  }

  if (s.fissures.enabled) {
    const f = s.fissures;
    for (const fis of ws.fissures) {
      const exp = Date.parse(fis.expiry);
      if (fis.expired || isOver(fis.expiry, now)) continue;
      if (fis.isHard && !f.steelPath) continue;
      if (fis.isStorm && !f.storms) continue;
      if (f.tiers.length && !f.tiers.includes(fis.tier)) continue;
      if (f.missionTypes.length && !f.missionTypes.includes(fis.missionType)) continue;
      out.push({
        id: `fis:${fis.id}`,
        title: `보이드 균열: ${tierKo(fis.tier)} ${missionKo(fis.missionType)}`,
        body: `${fis.node}${fis.isHard ? " (강철의 길)" : ""} - ${fmtMinutes(exp - now)} 남음`,
        expiresAt: exp,
      });
    }
  }

  // 끝나는 시각을 모르는 알림은 '보냄'으로 기록할 수 없어서 조회할 때마다 다시 울린다. 보내지 않는다.
  return out.filter((n) => Number.isFinite(n.expiresAt));
}

/** 보낸 알림 기록에서 만료된 것을 지운다. */
function pruneSent(sent: Record<string, number>, now: number): Record<string, number> {
  const next: Record<string, number> = {};
  for (const [id, exp] of Object.entries(sent)) if (exp > now) next[id] = exp;
  return next;
}

/**
 * 아직 보내지 않은 알림만 send로 보내고, 실제로 보낸 것만 기록한다.
 * 알림 권한이 없거나 보내다 실패하면 기록하지 않으므로, 나중에 권한을 주면 아직 유효한 알림을 다시 받을 수 있다.
 * send는 보냈으면 true를 돌려준다.
 */
export async function deliverNew(
  notices: AlertNotice[],
  sent: Record<string, number>,
  now: number,
  send: (n: AlertNotice) => Promise<boolean>,
): Promise<Record<string, number>> {
  const next = pruneSent(sent, now);
  for (const n of notices) {
    if (next[n.id]) continue;
    let ok = false;
    try {
      ok = await send(n);
    } catch {
      ok = false;
    }
    if (ok) next[n.id] = n.expiresAt;
  }
  return next;
}

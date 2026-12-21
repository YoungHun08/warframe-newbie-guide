import { ARCS, FREE_SIDES, type QuestEntry } from "../../content/quest-order";
import { mrForWeapons, rankLabel, summarizeMissions, type MissionSummary, type ParsedProfile } from "../../lib/profile";
import { completedNodeIds } from "../../lib/nodes";
import { xpRows, type XpRow } from "../../lib/profile-items";
import { suggestQuests } from "../../lib/quest-signals";
import { getRememberedId, isDone, isManuallyDone, savedAccountRelation } from "../../lib/progress";
import { weaponCounts } from "../../lib/weapons";
import { nameOf, questKey } from "../../lib/quests";
import { icon } from "../../icons";
import { esc } from "../../ui";
import { fmt, junctionBadges, equipList } from "./shared";

// ---- 퀘스트 추정 → 퀘스트 순서 화면의 항목 ----

const allQuests = (l: QuestEntry[]): QuestEntry[] => l.flatMap((q) => [q, ...allQuests(q.sides ?? [])]);
const QUESTS = [...allQuests(ARCS.flatMap((a) => a.quests)), ...FREE_SIDES];
const questByEn = (en: string) => QUESTS.find((q) => q.en.toLowerCase() === en.toLowerCase());

export interface QuestPick {
  key: string;
  name: string;
  reason: string;
}

/** 추정 퀘스트 중 퀘스트 순서 화면에 있고 아직 완료 표시하지 않은 것 (퀘스트 순서대로) */
export function questPicks(p: Pick<ParsedProfile, "challenges" | "unlockedOperator" | "syndicates">, done: (key: string) => boolean = isDone): QuestPick[] {
  return suggestQuests(p)
    .map((s) => ({ s, q: questByEn(s.quest) }))
    .filter((x): x is { s: (typeof x)["s"]; q: QuestEntry } => !!x.q)
    .sort((a, b) => QUESTS.indexOf(a.q) - QUESTS.indexOf(b.q))
    .map(({ s, q }) => ({ key: questKey(q), name: nameOf(q), reason: s.reason }))
    .filter((x) => !done(x.key));
}

/** 저장 키 → 화면 이름 */
export const questNameByKey = (key: string) => {
  const q = QUESTS.find((x) => questKey(x) === key);
  return q ? nameOf(q) : undefined;
};

// ---- 화면 조각 ----

export interface Review {
  name: string;
  rank: number;
  rows: XpRow[];
  hidden: number;
  /** 프로필에 미션 목록이 없으면 undefined: 저장할 수 없게 막는다 */
  missions?: MissionSummary;
  quests: QuestPick[];
  example: boolean;
  /** 입력한 ID와 프로필의 계정 ID를 비교해서 같았는지 (ID 없이 붙여 넣었거나 예시면 false) */
  idMatched: boolean;
  /** 프로필의 계정 ID. '기억하기'를 켰을 때만 저장한다 (예시는 빈 문자열). */
  accountId: string;
  /** 이미 저장된 기록과 같은 계정인지 (예시는 none) */
  relation: ReturnType<typeof savedAccountRelation>;
}

export function toReview(p: ParsedProfile, example: boolean, idMatched: boolean): Review {
  const all = xpRows(p.xp);
  const rows = all.filter((r) => r.item);
  const relation = example ? "none" : savedAccountRelation(p.accountId);
  // 기존 기록을 바꿀 수도 있으면, 전에 확인한 퀘스트도 다시 고를 수 있게 보여 준다.
  const mayReplace = relation === "different" || relation === "unknown";
  return {
    name: p.displayName,
    rank: p.masteryRank,
    rows,
    hidden: all.length - rows.length,
    missions: p.missions ? { ...summarizeMissions(p.missions), nodes: completedNodeIds(p.missions) } : undefined,
    quests: questPicks(p, mayReplace ? isManuallyDone : isDone),
    example,
    idMatched: idMatched && !example,
    accountId: example ? "" : p.accountId.toLowerCase(),
    relation,
  };
}

/** 저장된 기록이 다른 계정의 것일 수 있을 때, 합칠지 바꿀지 정하게 한다. */
function relationHtml(r: Review): string {
  if (r.relation === "different")
    return `<p class="note warn">${icon("warn")}<span>지금 저장된 기록과 <b>다른 계정</b>이에요. 저장하면 이전 계정에서 불러온 기록을 지우고 이 계정으로 바꿔요. 직접 체크한 퀘스트·노드와 직접 고른 랭크는 그대로 남아요.</span></p>`;
  if (r.relation === "unknown")
    return `<fieldset class="card pf-relation" id="pf-relation"><legend>이미 저장된 기록과 같은 계정인가요?</legend>
      <label><input type="radio" name="pf-relation" value="same"/><span><b>같은 계정이에요</b><small>고른 항목만 바꾸고 나머지 기록은 그대로 둬요.</small></span></label>
      <label><input type="radio" name="pf-relation" value="different"/><span><b>다른 계정이에요</b><small>이전에 불러온 기록을 지우고 이 계정으로 바꿔요. 직접 체크한 퀘스트·노드와 직접 고른 랭크는 남아요.</small></span></label>
    </fieldset>`;
  return "";
}

export function reviewHtml(r: Review): string {
  const m = r.missions;
  return `
    <h1 class="pf-title">${icon("user")} 불러온 진행도 확인</h1>
    ${r.example ? `<p class="pf-example">${icon("bulb")}<span><b>예시 화면이에요.</b> 가상의 계정 '예시 텐노'로 어떻게 보이는지 보여 드려요. 예시는 저장할 수 없어요.</span></p>` : ""}
    <div class="card pf-who">
      <span class="pf-feat-ic">${icon("user")}</span>
      <div><small class="muted">불러온 계정</small><b class="pf-nick">${esc(r.name || "(닉네임 없음)")}</b>
      ${r.idMatched ? `<p class="pf-match">${icon("check")}<span>입력한 ID와 프로필의 계정 ID가 일치해요.</span></p>` : ""}
      <p class="muted small">내 닉네임과 진행도가 맞는지 확인해 주세요. 아직 저장되지 않았어요. 저장할 기록만 골라 주세요.</p></div>
    </div>
    <div class="pf-sum">
      <label class="card pf-sum-card"><span class="pf-pick"><input type="checkbox" data-save="rank" checked/> 저장</span>
        <small>마스터리 랭크</small><b class="pf-big">${rankLabel(r.rank)}</b>
        <span class="muted small">${r.rank > 30 ? `무기 추천에는 MR 30으로 적용돼요.` : `추천 무기 ${weaponCounts(mrForWeapons(r.rank)).available}개를 쓸 수 있어요.`}</span>
      </label>
      <label class="card pf-sum-card"><span class="pf-pick"><input type="checkbox" data-save="xp" ${r.rows.length ? "checked" : "disabled"}/> 저장</span>
        <small>장비 경험치</small><b class="pf-big">${fmt(r.rows.length)}<em>개</em></b>
        <span class="muted small">워프레임 ${r.rows.filter((x) => x.item!.c === "frame").length} · 무기 ${r.rows.filter((x) => x.item!.c !== "frame").length}</span>
      </label>
      <label class="card pf-sum-card"><span class="pf-pick"><input type="checkbox" data-save="missions" ${!m ? "disabled" : m.completed ? "checked" : ""}/> 저장</span>
        <small>미션 완료 기록</small><b class="pf-big">${m ? `${fmt(m.completed)}<em>곳</em>` : "—"}</b>
        <span class="muted small">${
          m
            ? `강철의 길 기록 ${fmt(m.steelPath)}곳 포함 · 통과한 교차점 ${m.junctions.length}개`
            : "프로필에 미션 기록이 없어서 저장하지 않아요. 이미 저장된 미션 기록은 그대로 둬요."
        }</span>
      </label>
    </div>
    <label class="pf-apply"><input type="checkbox" id="pf-apply" checked/> 무기 성장 화면의 추천에 이 랭크를 쓸게요 <small class="muted">(나중에 슬라이더를 직접 움직이면 직접 고른 랭크가 우선돼요)</small></label>
    ${
      r.accountId
        ? `<label class="pf-apply"><input type="checkbox" id="pf-remember" ${getRememberedId() === r.accountId ? "checked" : ""}/> 이 기기에서 계정 ID 기억하기 <small class="muted">(다음에 불러올 때 ID를 다시 입력하지 않아도 돼요. 공용 컴퓨터에서는 켜지 마세요)</small></label>`
        : ""
    }

    ${
      m
        ? `<section class="card"><h2>${icon("planet")} 통과한 교차점 ${m.junctions.length}개</h2>${junctionBadges(m.junctions)}
      <p class="muted small">미션 기록에는 특별 지역도 섞여 있어서 별자리 지도 완료율은 계산하지 않아요.</p></section>`
        : ""
    }

    <section class="card"><h2>${icon("rifle")} 장비별 경험치</h2>
      <p class="note small">${icon("bulb")}<span>경험치를 얻은 기록이에요. 현재 보유 여부와 숙련 완료 여부는 알 수 없어요.</span></p>
      ${equipList(r.rows, false)}
      ${r.hidden ? `<p class="muted small">이름표에 없는 기록 ${r.hidden}개(동반자, 새로 나온 장비 등)는 빼고 보여 드려요.</p>` : ""}
    </section>

    <section class="card"><h2>${icon("scroll")} 완료로 추정되는 퀘스트</h2>
      <p class="muted">공개 프로필에는 퀘스트 완료 목록이 없어요. 근거를 살펴보고 직접 끝낸 것만 체크하세요.</p>
      ${
        r.quests.length
          ? `<ul class="pf-quests">${r.quests
              .map(
                (q) => `<li><label><input type="checkbox" data-quest="${esc(q.key)}"/><span><b>${esc(q.name)}</b><small>${esc(q.reason)}</small></span></label></li>`,
              )
              .join("")}</ul>`
          : `<p class="muted small">새로 제안할 퀘스트가 없어요. 단서가 없다고 안 한 퀘스트라는 뜻은 아니에요. 끝낸 퀘스트는 <b>퀘스트 순서</b>에서 직접 체크할 수 있어요.</p>`
      }
      <p class="small">선택한 퀘스트 <b class="hit" id="pf-qcount">0</b>개</p>
    </section>

    ${relationHtml(r)}
    <div class="pf-savebar">
      <button type="button" class="btn" id="pf-save" ${r.example ? "disabled" : ""}>${icon("check")} 선택한 기록 저장</button>
      <button type="button" class="btn ghost" id="pf-back">취소</button>
      ${r.example ? `<span class="muted small">예시는 저장할 수 없어요.</span>` : ""}
      <p class="pf-msg" id="pf-save-msg" role="status" aria-live="polite" hidden></p>
    </div>`;
}

import { HERE } from "../../lib/in-app";
import { transferHtml } from "./transfer";
import { rankLabel } from "../../lib/profile";
import { xpRows } from "../../lib/profile-items";
import { getManualMr, getMr, getProfile, getRememberedId, isDone } from "../../lib/progress";
import { stageForMr, weaponCounts } from "../../lib/weapons";
import { STAGES } from "../../content/weapon-guide";
import { mainProgress } from "../../lib/quests";
import { icon } from "../../icons";
import { esc } from "../../ui";
import { fmt, junctionBadges, equipList } from "./shared";
import { questNameByKey } from "./review";

export function savedHtml(): string {
  const p = getProfile()!;
  const savedId = getRememberedId();
  const when = new Date(p.savedAt).toLocaleString("ko-KR", { dateStyle: "long", timeStyle: "short" });
  const rows = xpRows((p.xp ?? []).map((x) => ({ path: x.u, xp: x.xp }))).filter((r) => r.item);
  const qp = mainProgress();
  const mr = getMr();
  const stage = STAGES.find((s) => s.id === stageForMr(mr));
  const confirmed = p.quests.filter(isDone).map(questNameByKey).filter((n): n is string => !!n);
  const m = p.missions;
  return `
    <h1 class="pf-title">${icon("user")} 내 진행도</h1>
    <p class="muted">마지막 저장: ${esc(when)} · ${HERE}에만 저장돼 있어요.</p>
    <div class="pf-sum">
      <div class="card pf-sum-card"><small>마스터리 랭크</small><b class="pf-big">${p.rank !== undefined ? rankLabel(p.rank) : "—"}</b>
        <span class="muted small">${
          p.rank === undefined
            ? "랭크는 저장하지 않았어요."
            : p.applyRank
              ? `무기 추천에 MR ${Math.min(30, p.rank)} 적용 중`
              : `무기 추천에는 직접 고른 MR ${getManualMr()} 사용 중`
        }</span></div>
      <div class="card pf-sum-card"><small>장비 경험치</small><b class="pf-big">${p.xp ? `${fmt(rows.length)}<em>개</em>` : "—"}</b>
        <span class="muted small">${p.xp ? "경험치를 얻은 장비 수" : "장비 경험치는 저장하지 않았어요."}</span></div>
      <div class="card pf-sum-card"><small>미션 완료 기록</small><b class="pf-big">${m ? `${fmt(m.completed)}<em>곳</em>` : "—"}</b>
        <span class="muted small">${m ? `강철의 길 기록 ${fmt(m.steelPath)}곳 포함` : "미션 기록은 저장하지 않았어요."}</span></div>
    </div>

    <section class="card pf-next"><h2>${icon("bulb")} 다음에 할 일</h2>
      <a class="pf-next-row" href="#quests">${icon("scroll")}<span><b>${qp.next ? `다음 메인 퀘스트: ${esc(qp.next)}` : "메인 퀘스트를 모두 끝냈어요!"}</b><small>메인 퀘스트 ${qp.done}/${qp.total} 완료</small></span><i>→</i></a>
      <a class="pf-next-row" href="#weapons">${icon("swords")}<span><b>무기 단계: ${esc(stage?.title ?? "")}</b><small>MR ${mr} 기준 · 지금 쓸 수 있는 추천 무기 ${weaponCounts(mr).available}개</small></span><i>→</i></a>
      <a class="pf-next-row" href="#nodes">${icon("star")}<span><b>강철의 길 준비</b><small>${m?.nodes ? "불러온 기록으로 남은 노드를 확인해요" : "깨야 할 노드를 행성별로 확인해요"}</small></span><i>→</i></a>
    </section>

    ${m ? `<section class="card"><h2>${icon("planet")} 통과한 교차점 ${m.junctions.length}개</h2>${junctionBadges(m.junctions)}</section>` : ""}

    ${p.xp ? `<section class="card"><h2>${icon("rifle")} 장비별 경험치</h2>
      <p class="note small">${icon("bulb")}<span>경험치를 얻은 기록이에요. 현재 보유 여부와 숙련 완료 여부는 알 수 없어요. 워프레임 이름을 누르면 상세 정보로 가요.</span></p>
      ${equipList(rows, true)}</section>` : ""}

    <section class="card"><h2>${icon("check")} 여기서 확인한 퀘스트 ${confirmed.length}개</h2>
      ${confirmed.length ? `<div class="pf-junctions">${confirmed.map((n) => `<span class="pf-jx">${icon("check")}${esc(n)}</span>`).join("")}</div>` : `<p class="muted small">아직 없어요.</p>`}
      <p class="muted small">퀘스트 순서 화면에서 언제든 다시 해제할 수 있어요.</p>
    </section>

    <div class="pf-savebar">
      <a class="btn" href="#quests">${icon("scroll")} 퀘스트 순서 보기</a>
      <a class="btn" href="#weapons">${icon("swords")} 추천 무기 보기</a>
      <button type="button" class="btn ghost" id="pf-again">다시 불러오기</button>
      ${savedId ? `<button type="button" class="btn ghost" id="pf-forget">ID 기억 해제</button>` : ""}
      <button type="button" class="btn ghost danger" id="pf-clear">불러온 기록 삭제</button>
    </div>
    <p class="pf-msg" id="pf-forget-msg" role="status" hidden></p>
    <div class="card pf-confirm" id="pf-confirm" hidden>
      <p>불러온 기록과 여기서 확인한 퀘스트${savedId ? ", 기억해 둔 계정 ID" : ""}를 삭제할까요? 따로 기록한 퀘스트와 랭크는 그대로 남아요.</p>
      <div class="row"><button type="button" class="btn danger" id="pf-clear-yes">삭제</button><button type="button" class="btn ghost" id="pf-clear-no">취소</button></div>
      <p class="pf-msg" id="pf-clear-msg" role="status" hidden></p>
    </div>
    <p class="muted small">${
      savedId
        ? "진행도는 자동으로 바뀌지 않아요. '다시 불러오기'를 누르면 기억해 둔 ID가 미리 채워져 있어서 바로 공식 프로필을 열 수 있어요."
        : "계정 ID를 기억하지 않아서 다시 불러올 때 ID를 입력해야 해요. 불러올 때 '이 기기에서 계정 ID 기억하기'를 켜면 다음부터 입력하지 않아도 돼요."
    }</p>
    ${transferHtml()}`;
}

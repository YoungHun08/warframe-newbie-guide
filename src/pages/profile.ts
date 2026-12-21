// 내 진행도: 공개 프로필을 불러와서 확인한 것만 이 브라우저에 저장하고, 퀘스트 순서·무기 성장과 연결한다.
// 닉네임·원본은 저장하지 않고, 계정 ID는 '기억하기'를 켰을 때만 저장한다. 프로필은 사용자가 복사한 내용만 읽는다.
import { ARCS, FREE_SIDES, type QuestEntry } from "../content/quest-order";
import { EXAMPLE_PROFILE } from "../content/profile-example";
import {
  cleanId,
  errorMessage,
  isValidPlayerId,
  mrForWeapons,
  officialProfileUrl,
  OFFICIAL_LOGIN,
  parseProfile,
  parseProfileText,
  ProfileError,
  rankLabel,
  readClipboard,
  summarizeMissions,
  type MissionSummary,
  type ParsedProfile,
  type ProfileErrorCode,
} from "../lib/profile";
import { CAT_LABEL, fmtXp, matchItem, VARIANT_LABEL, xpRows, type XpRow } from "../lib/profile-items";
import { suggestQuests } from "../lib/quest-signals";
import {
  clearProfile,
  forgetId,
  getManualMr,
  getMr,
  getProfile,
  getRememberedId,
  isDone,
  isManuallyDone,
  rememberId,
  savedAccountRelation,
  saveProfile,
  type ProfileUpdate,
} from "../lib/progress";
import { stageForMr, weaponCounts } from "../lib/weapons";
import { STAGES } from "../content/weapon-guide";
import { FRAMES } from "./frames";
import { mainProgress, nameOf, questKey } from "./quests";
import { icon } from "../icons";
import { esc } from "../ui";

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
const questNameByKey = (key: string) => {
  const q = QUESTS.find((x) => questKey(x) === key);
  return q ? nameOf(q) : undefined;
};

// ---- 화면 조각 ----

interface Review {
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

function toReview(p: ParsedProfile, example: boolean, idMatched: boolean): Review {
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
    missions: p.missions ? summarizeMissions(p.missions) : undefined,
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
    return `<p class="note warn">${icon("warn")}<span>지금 저장된 기록과 <b>다른 계정</b>이에요. 저장하면 이전 계정에서 불러온 기록을 지우고 이 계정으로 바꿔요. 직접 체크한 퀘스트와 직접 고른 랭크는 그대로 남아요.</span></p>`;
  if (r.relation === "unknown")
    return `<fieldset class="card pf-relation" id="pf-relation"><legend>이미 저장된 기록과 같은 계정인가요?</legend>
      <label><input type="radio" name="pf-relation" value="same"/><span><b>같은 계정이에요</b><small>고른 항목만 바꾸고 나머지 기록은 그대로 둬요.</small></span></label>
      <label><input type="radio" name="pf-relation" value="different"/><span><b>다른 계정이에요</b><small>이전에 불러온 기록을 지우고 이 계정으로 바꿔요. 직접 체크한 퀘스트와 직접 고른 랭크는 남아요.</small></span></label>
    </fieldset>`;
  return "";
}

const fmt = (n: number) => n.toLocaleString("en-US");

function orbitArt(): string {
  return `<svg class="pf-art" viewBox="0 0 320 150" role="img" aria-label="행성과 궤도 그림">
    <defs>
      <radialGradient id="pf-sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe3a3"/><stop offset=".55" stop-color="#d9b25f"/><stop offset="1" stop-color="#d9b25f" stop-opacity="0"/></radialGradient>
      <radialGradient id="pf-p1" cx="35%" cy="35%"><stop offset="0" stop-color="#9fd3ff"/><stop offset="1" stop-color="#2d5c8f"/></radialGradient>
      <radialGradient id="pf-p2" cx="35%" cy="35%"><stop offset="0" stop-color="#b6f0cd"/><stop offset="1" stop-color="#2f7a55"/></radialGradient>
      <radialGradient id="pf-p3" cx="35%" cy="35%"><stop offset="0" stop-color="#f4c6a0"/><stop offset="1" stop-color="#8a4a2c"/></radialGradient>
    </defs>
    <g fill="#e8ebf1" opacity=".55"><circle cx="20" cy="18" r="1"/><circle cx="292" cy="26" r="1.2"/><circle cx="250" cy="132" r=".9"/><circle cx="58" cy="124" r="1.1"/><circle cx="170" cy="12" r=".8"/><circle cx="305" cy="96" r=".8"/></g>
    <g fill="none" stroke="#2a3242" stroke-width="1.2">
      <ellipse cx="160" cy="75" rx="62" ry="24"/><ellipse cx="160" cy="75" rx="106" ry="42"/><ellipse cx="160" cy="75" rx="150" ry="62" stroke-dasharray="3 5"/>
    </g>
    <path d="M222 75 A62 24 0 0 1 160 99" fill="none" stroke="#d9b25f" stroke-width="1.6" opacity=".8"/>
    <path d="M54 75 A106 42 0 0 1 160 33" fill="none" stroke="#79d6a0" stroke-width="1.6" opacity=".7"/>
    <circle cx="160" cy="75" r="26" fill="url(#pf-sun)"/>
    <circle cx="160" cy="75" r="9" fill="#ffe3a3"/>
    <circle cx="222" cy="75" r="7" fill="url(#pf-p1)"/>
    <circle cx="160" cy="33" r="9" fill="url(#pf-p2)"/>
    <g><ellipse cx="282" cy="101" rx="17" ry="4" fill="none" stroke="#d9b25f" stroke-width="1.2" opacity=".8"/><circle cx="282" cy="101" r="11" fill="url(#pf-p3)"/></g>
    <circle cx="54" cy="75" r="4" fill="#79d6a0"/><circle cx="54" cy="75" r="8" fill="none" stroke="#79d6a0" opacity=".5"/>
  </svg>`;
}

function infoCard(): string {
  const rows: [string, string, string][] = [
    ["star", "마스터리 랭크", "내 랭크에 맞는 무기를 추천해요."],
    ["rifle", "장비 경험치", "워프레임과 무기의 경험치를 보여 줘요."],
    ["planet", "미션과 교차점", "완료 기록과 통과한 교차점을 확인해요."],
    ["scroll", "퀘스트 완료 추정", "근거를 보고 직접 체크한 퀘스트만 반영해요."],
  ];
  return `<section class="card pf-info">
    ${orbitArt()}
    <h2>어떤 기록을 볼 수 있나요?</h2>
    <ul class="pf-feats">${rows.map(([ic, t, d]) => `<li><span class="pf-feat-ic">${icon(ic)}</span><div><b>${t}</b><p>${d}</p></div></li>`).join("")}</ul>
    <p class="muted small">워프레임을 만든 Digital Extremes(DE)가 공식으로 제공하는 계정 연동이 아니에요. 공식 공개 프로필 페이지를 이용하는 팬 사이트 기능이에요.</p>
  </section>`;
}

function formHtml(hasSaved: boolean, savedId: string): string {
  return `
    <h1 class="pf-title">${icon("user")} 내 진행도 불러오기</h1>
    <p class="muted">공식 프로필을 복사해 오면 원하는 기록만 골라 이 브라우저에 저장할 수 있어요.</p>
    ${hasSaved ? `<p class="note warn">${icon("warn")}<span>이미 불러온 기록이 있어요. 같은 계정이면 원하는 항목만 바꿀 수 있고, <b>다른 계정</b>이면 저장하기 전에 이전 기록을 바꿀지 확인해요. <a href="#profile" data-act="show-saved">저장된 진행도 보기</a></span></p>` : ""}
    <div class="pf-grid">
      <section class="card pf-form">
        <div class="pf-pc">${icon("warn")}<span><b>PC 전용</b> · PC 계정만 불러올 수 있어요 (콘솔·모바일 계정은 안 돼요)</span></div>
        <section class="pf-step">
          <h2><span>1</span>공식 프로필 열기</h2>
          <label class="pf-label" for="pf-id">워프레임 계정 ID</label>
          <input id="pf-id" class="pf-id" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="숫자와 영문 a~f로 된 24자리" aria-describedby="pf-id-hint" value="${esc(savedId)}"/>
          <p class="muted small" id="pf-id-hint">숫자와 영문 a~f로 된 24자리 · 닉네임으로는 찾을 수 없어요</p>
          ${savedId ? `<p class="pf-remembered small" id="pf-remembered">${icon("check")}<span>이 기기에 기억해 둔 ID예요. 바로 공식 프로필을 열면 돼요.</span> <button type="button" class="btn ghost small" id="pf-forget">ID 기억 해제</button></p>` : ""}
          <details class="pf-help">
            <summary>계정 ID 찾는 방법</summary>
            <ol>
              <li>PC에서 <a href="${OFFICIAL_LOGIN}" target="_blank" rel="noopener noreferrer">워프레임 공식 홈페이지</a>에 직접 로그인하세요.</li>
              <li>해당 페이지에서 <kbd>F12</kbd>를 누르세요.</li>
              <li>Chrome 개발자 도구에서 <b>애플리케이션 → 스토리지 → 쿠키 → https://www.warframe.com</b> 을 선택하세요.</li>
              <li>이름이 정확히 <code>gid</code>인 항목의 24자리 값만 복사하세요.</li>
              <li>복사한 계정 ID를 길잡이에 붙여 넣으세요.</li>
            </ol>
            <ul class="pf-cautions">
              <li>이름 앞에 밑줄이 있는 <code>_gid</code>는 다른 항목이에요.</li>
              <li>비밀번호, 로그인 토큰, 다른 쿠키, 화면 캡처는 공유하지 마세요.</li>
              <li><code>gid</code>가 보이지 않으면 기존 <a href="#quests">퀘스트 순서</a>와 <a href="#weapons">무기 성장</a>의 직접 기록 기능을 이용해 주세요.</li>
              <li>gid는 커뮤니티에서 쓰는 방법이에요. 모든 계정에서 일치한다고 보장할 수 없어요. <a href="https://www.warframe.com/ko/crossprogression" target="_blank" rel="noopener noreferrer">크로스 세이브</a>를 쓴다면 주요 계정의 진행도도 확인해 주세요.</li>
              <li>공식 홈페이지가 바뀌면 이 방법도 달라질 수 있어요.</li>
            </ul>
          </details>
          <button type="button" class="btn pf-open" id="pf-open">공식 프로필 열기 ↗</button>
          <p class="pf-msg" id="pf-msg" role="status" aria-live="polite" hidden></p>
          <ul class="pf-cases">
            <li class="ok">${icon("check")}<span><b>내 닉네임이 보이면</b> 다음 단계로 가세요. 새 탭에서 <code>DisplayName</code>을 검색하면 쉽게 찾을 수 있어요.</span></li>
            <li class="warn">${icon("warn")}<span><b>다른 닉네임이나 오류, <code>Results: []</code>가 보이면</b> PC 계정 ID와 크로스 세이브의 주요 계정을 확인하세요.</span></li>
          </ul>
        </section>
        <section class="pf-step">
          <h2><span>2</span>새 탭에서 전체 복사하기</h2>
          <div class="pf-keys">
            <span class="pf-os">Windows</span><span><kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>C</kbd></span>
            <span class="pf-os">Mac</span><span><kbd>Cmd</kbd>+<kbd>A</kbd> → <kbd>Cmd</kbd>+<kbd>C</kbd></span>
          </div>
          <p class="muted small">Firefox에 탭이 보이면 원본 데이터(Raw Data) → 복사(Copy)를 이용하세요.</p>
        </section>
        <section class="pf-step">
          <h2><span>3</span>여기로 돌아와서 불러오기</h2>
          <button type="button" class="btn pf-open" id="pf-clip">${icon("check")} 복사한 내용 불러오기</button>
          <p class="muted small">브라우저가 붙여 넣기를 허용할지 물으면 허용해 주세요. 버튼을 눌렀을 때만 읽어요.</p>
          <p class="pf-msg" id="pf-json-msg" role="status" aria-live="polite" hidden></p>
          <details class="pf-json" id="pf-json">
            <summary>버튼이 안 되면 직접 붙여 넣기</summary>
            <textarea id="pf-text" rows="5" autocomplete="off" spellcheck="false" placeholder="여기에 공식 프로필 내용을 붙여 넣으세요" aria-label="공식 프로필 내용"></textarea>
            <button type="button" class="btn" id="pf-parse">붙여 넣은 내용 불러오기</button>
          </details>
        </section>
        <div class="pf-actions"><button type="button" class="btn ghost" id="pf-example">예시 보기</button></div>
        <div class="pf-privacy">
          <p><b>${icon("shield")} 길잡이는 닉네임과 원본 내용을 저장하지 않아요. 계정 ID는 '이 기기에서 계정 ID 기억하기'를 켰을 때만 이 브라우저에 저장해요.</b></p>
          <p class="muted small">복사한 내용은 이 브라우저 안에서만 읽고 다른 곳으로 보내지 않아요. 저장 버튼을 눌렀을 때 고른 기록(랭크, 장비 경험치, 미션 수, 확인한 퀘스트)만 이 브라우저에 남아요.
          공식 프로필을 열면 계정 ID가 워프레임 공식 서버로 전송되고, 새 탭의 방문 기록에 ID가 남을 수 있어요.
          비밀번호나 로그인 정보는 절대 묻지 않아요.</p>
        </div>
      </section>
      ${infoCard()}
    </div>`;
}

function junctionBadges(list: string[]): string {
  if (!list.length) return `<p class="muted small">통과한 교차점 기록이 없어요.</p>`;
  return `<div class="pf-junctions">${list.map((p) => `<span class="pf-jx">${icon("check")}${esc(p)}</span>`).join("")}</div>`;
}

/** 장비 목록. linkable이 false면(저장 전 확인 화면) 다른 화면으로 가는 링크를 만들지 않는다. */
function equipList(rows: XpRow[], linkable: boolean): string {
  const li = (r: XpRow) => {
    const it = r.item!;
    const fi = it.c === "frame" ? FRAMES.indexOf(it.k) : -1;
    const name = linkable && fi >= 0 ? `<a href="#frame-${fi}">${esc(it.k)}</a>` : `<b>${esc(it.k)}</b>`;
    return `<li data-i="${rows.indexOf(r)}"><div class="pf-eq-name">${name}<small>${esc(it.e)} · ${CAT_LABEL[it.c]}${it.v ? ` · ${VARIANT_LABEL[it.v]}` : ""}</small></div><span class="pf-xp">${fmtXp(r.xp)}</span></li>`;
  };
  const frames = rows.filter((r) => r.item!.c === "frame");
  const weapons = rows.filter((r) => r.item!.c !== "frame");
  const col = (title: string, ic: string, list: XpRow[]) =>
    `<div class="pf-eq-col"><h3>${icon(ic)}${title} <small class="muted">${list.length}개</small></h3>
      <ul class="pf-eq">${list.map(li).join("") || '<li class="muted">기록이 없어요.</li>'}</ul></div>`;
  return `<input type="search" class="pf-search" placeholder="장비 이름 검색 (한국어·영어)" aria-label="장비 이름 검색"/>
    <p class="muted small pf-eq-none" hidden>검색 결과가 없어요.</p>
    <div class="pf-eq-cols">${col("워프레임", "helmet", frames)}${col("무기", "swords", weapons)}</div>`;
}

function bindSearch(root: HTMLElement, rows: XpRow[]) {
  const input = root.querySelector<HTMLInputElement>(".pf-search");
  if (!input) return;
  input.addEventListener("input", () => {
    let shown = 0;
    root.querySelectorAll<HTMLElement>(".pf-eq li[data-i]").forEach((li) => {
      const ok = matchItem(rows[+li.dataset.i!], input.value);
      li.hidden = !ok;
      if (ok) shown++;
    });
    root.querySelector<HTMLElement>(".pf-eq-none")!.hidden = shown > 0;
  });
}

function reviewHtml(r: Review): string {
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

function savedHtml(): string {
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
    <p class="muted">마지막 저장: ${esc(when)} · 이 브라우저에만 저장돼 있어요.</p>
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
    }</p>`;
}

function showMsg(el: HTMLElement | null, text: string, kind: "error" | "info" | "ok" = "error") {
  if (!el) return;
  el.textContent = text;
  el.className = `pf-msg ${kind}`;
  el.hidden = !text;
}

// ---- 화면 ----

/** 화면을 그리고, 다른 화면으로 갈 때 부를 정리 함수를 돌려준다 (늦게 끝난 클립보드 읽기 무시). */
export function renderProfile(root: HTMLElement): () => void {
  let mode: "form" | "review" | "saved" = getProfile() ? "saved" : "form";
  let review: Review | null = null;
  let seq = 0; // 화면을 옮길 때마다 바뀌는 번호. 그 전에 시작한 클립보드 읽기 결과는 버린다.

  const go = (next: typeof mode) => {
    seq++;
    mode = next;
    draw();
    window.scrollTo(0, 0);
    // 화면이 통째로 바뀌므로 키보드·화면 낭독기 사용자를 새 제목으로 데려간다.
    const h1 = root.querySelector<HTMLElement>("h1");
    if (h1) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  };

  const startReview = (p: ParsedProfile, example: boolean, idMatched: boolean) => {
    review = toReview(p, example, idMatched);
    go("review");
  };

  const fail = (e: unknown, msgEl: HTMLElement | null) => {
    const code: ProfileErrorCode = e instanceof ProfileError ? e.code : "bad-response";
    showMsg(msgEl, errorMessage(code));
    return code;
  };

  const drawForm = () => {
    const savedId = getRememberedId();
    root.innerHTML = formHtml(!!getProfile(), savedId);
    const idEl = root.querySelector<HTMLInputElement>("#pf-id")!;
    const msg = root.querySelector<HTMLElement>("#pf-msg");
    const jsonMsg = root.querySelector<HTMLElement>("#pf-json-msg");

    root.querySelector('[data-act="show-saved"]')?.addEventListener("click", (e) => {
      e.preventDefault();
      go("saved");
    });

    root.querySelector("#pf-forget")?.addEventListener("click", () => {
      if (!forgetId()) return showMsg(msg, errorMessage("storage"));
      idEl.value = "";
      root.querySelector("#pf-remembered")?.remove();
      showMsg(msg, "기억해 둔 계정 ID를 지웠어요.", "ok");
    });

    idEl.addEventListener("input", () => {
      showMsg(msg, "");
      showMsg(jsonMsg, "");
    });

    root.querySelector("#pf-example")!.addEventListener("click", () => startReview(parseProfile(EXAMPLE_PROFILE), true, false));

    root.querySelector("#pf-open")!.addEventListener("click", () => {
      const id = cleanId(idEl.value);
      if (!isValidPlayerId(id)) return showMsg(msg, errorMessage(id ? "bad-id" : "empty-id"));
      showMsg(msg, "");
      window.open(officialProfileUrl(id), "_blank", "noopener,noreferrer");
    });

    /** 복사한 내용을 읽어 확인 화면으로. ID를 입력했으면 같은 계정인지도 확인한다. */
    const importText = (text: string) => {
      const id = cleanId(idEl.value);
      if (id && !isValidPlayerId(id)) throw new ProfileError("bad-id");
      startReview(parseProfileText(text, id || undefined), false, !!id);
    };

    const clip = root.querySelector<HTMLButtonElement>("#pf-clip")!;
    clip.addEventListener("click", async () => {
      const my = seq;
      clip.disabled = true; // 허용 여부를 묻는 동안 두 번 누르지 않게
      showMsg(jsonMsg, "");
      try {
        const text = await readClipboard();
        if (my === seq) importText(text);
      } catch (e) {
        if (my !== seq) return;
        if (fail(e, jsonMsg) === "clipboard") root.querySelector<HTMLDetailsElement>("#pf-json")!.open = true;
      } finally {
        clip.disabled = false;
      }
    });

    root.querySelector("#pf-parse")!.addEventListener("click", () => {
      const text = root.querySelector<HTMLTextAreaElement>("#pf-text")!;
      try {
        importText(text.value);
        text.value = ""; // 원본은 남기지 않는다
      } catch (e) {
        fail(e, jsonMsg);
      }
    });
  };

  const drawReview = (r: Review) => {
    root.innerHTML = reviewHtml(r);
    bindSearch(root, r.rows);
    const count = () => {
      root.querySelector("#pf-qcount")!.textContent = String(root.querySelectorAll("input[data-quest]:checked").length);
    };
    root.querySelectorAll("input[data-quest]").forEach((cb) => cb.addEventListener("change", count));
    const rankCb = root.querySelector<HTMLInputElement>('input[data-save="rank"]')!;
    const apply = root.querySelector<HTMLInputElement>("#pf-apply")!;
    rankCb.addEventListener("change", () => {
      apply.disabled = !rankCb.checked;
    });
    root.querySelector("#pf-back")!.addEventListener("click", () => {
      review = null;
      go(getProfile() ? "saved" : "form");
    });
    root.querySelector("#pf-save")!.addEventListener("click", () => {
      const msg = root.querySelector<HTMLElement>("#pf-save-msg");
      if (r.example) return showMsg(msg, "예시는 저장할 수 없어요.");
      const picked = (k: string) => !!root.querySelector<HTMLInputElement>(`input[data-save="${k}"]`)?.checked;
      const quests = [...root.querySelectorAll<HTMLInputElement>("input[data-quest]:checked")].map((c) => c.dataset.quest!);
      const u: ProfileUpdate = {};
      if (picked("rank")) u.rank = { value: r.rank, apply: apply.checked };
      if (picked("xp")) u.xp = r.rows.map((x) => ({ u: x.path, xp: x.xp }));
      if (picked("missions") && r.missions) u.missions = r.missions;
      if (quests.length) u.quests = quests;
      if (!u.rank && !u.xp && !u.missions && !u.quests) return showMsg(msg, "저장할 기록을 하나 이상 골라 주세요.");
      const relation = r.relation === "unknown" ? root.querySelector<HTMLInputElement>('input[name="pf-relation"]:checked')?.value : r.relation;
      if (!relation) {
        showMsg(msg, "이미 저장된 기록과 같은 계정인지 먼저 골라 주세요.");
        root.querySelector<HTMLInputElement>('input[name="pf-relation"]')!.focus();
        return;
      }
      if (!saveProfile(u, Date.now(), relation === "different")) return showMsg(msg, errorMessage("storage"));
      // 기억하기를 켰으면 이 계정 ID만 저장하고, 껐으면 기억해 둔 ID를 지운다.
      const remember = root.querySelector<HTMLInputElement>("#pf-remember");
      if (remember) {
        if (!(remember.checked ? rememberId(r.accountId) : forgetId())) return showMsg(msg, errorMessage("storage"));
      }
      review = null;
      go("saved");
    });
    count();
  };

  const drawSaved = () => {
    root.innerHTML = savedHtml();
    const p = getProfile()!;
    bindSearch(root, xpRows((p.xp ?? []).map((x) => ({ path: x.u, xp: x.xp }))).filter((r) => r.item));
    root.querySelector("#pf-again")!.addEventListener("click", () => go("form"));
    root.querySelector("#pf-forget")?.addEventListener("click", () => {
      if (!forgetId()) return showMsg(root.querySelector("#pf-forget-msg"), errorMessage("storage"));
      go("saved");
    });
    const box = root.querySelector<HTMLElement>("#pf-confirm")!;
    root.querySelector("#pf-clear")!.addEventListener("click", () => {
      box.hidden = false;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    root.querySelector("#pf-clear-no")!.addEventListener("click", () => (box.hidden = true));
    root.querySelector("#pf-clear-yes")!.addEventListener("click", () => {
      if (!clearProfile()) return showMsg(root.querySelector("#pf-clear-msg"), errorMessage("storage"));
      go("form");
    });
  };

  const draw = () => {
    if (mode === "review" && review) return drawReview(review);
    if (mode === "saved" && getProfile()) return drawSaved();
    mode = "form";
    drawForm();
  };

  draw();
  return () => {
    seq++;
  };
}

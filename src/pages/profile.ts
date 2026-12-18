// 내 진행도: 공개 프로필을 불러와서 확인한 것만 이 브라우저에 저장하고, 퀘스트 순서·무기 성장과 연결한다.
// 계정 ID·닉네임·원본 응답은 저장하지 않는다. 조회는 버튼을 눌렀을 때 한 번만 한다.
import { ARCS, FREE_SIDES, type QuestEntry } from "../content/quest-order";
import { EXAMPLE_PROFILE } from "../content/profile-example";
import {
  cleanId,
  errorMessage,
  fetchProfile,
  isValidPlayerId,
  mrForWeapons,
  officialProfileUrl,
  OFFICIAL_LOGIN,
  parseProfile,
  parseProfileText,
  ProfileError,
  rankLabel,
  summarizeMissions,
  WFCD_DOCS,
  type MissionSummary,
  type ParsedProfile,
  type ProfileErrorCode,
} from "../lib/profile";
import { CAT_LABEL, fmtXp, matchItem, VARIANT_LABEL, xpRows, type XpRow } from "../lib/profile-items";
import { suggestQuests } from "../lib/quest-signals";
import { clearProfile, getManualMr, getMr, getProfile, isDone, saveProfile, type ProfileUpdate } from "../lib/progress";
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
}

function toReview(p: ParsedProfile, example: boolean, idMatched: boolean): Review {
  const all = xpRows(p.xp);
  const rows = all.filter((r) => r.item);
  return {
    name: p.displayName,
    rank: p.masteryRank,
    rows,
    hidden: all.length - rows.length,
    missions: p.missions ? summarizeMissions(p.missions) : undefined,
    quests: questPicks(p),
    example,
    idMatched: idMatched && !example,
  };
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
    <p class="muted small">워프레임을 만든 Digital Extremes(DE)가 공식으로 제공하는 계정 연동이 아니에요. 커뮤니티가 운영하는 무료 공개 API(WFCD)와 공식 공개 프로필 주소를 이용하는 팬 사이트 기능이에요.</p>
  </section>`;
}

function officialSteps(): string {
  return `<details class="pf-json" id="pf-json">
          <summary>공식 프로필로 확인 · JSON 직접 불러오기</summary>
          <p class="muted small">WFCD에 ID를 보내지 않고도 확인할 수 있어요. 이미 복사한 내용이 있다면 3단계에 붙여 넣으세요.</p>
          <section class="pf-step">
            <h4><span>1</span>내 닉네임 확인하기</h4>
            <button type="button" class="btn ghost pf-open" id="pf-open">공식 프로필 열기 ↗</button>
            <p class="muted small">위에 입력한 ID를 워프레임 공식 서버로 보내요. 새 탭의 방문 기록에 ID가 남을 수 있어요.</p>
            <ul class="pf-cases">
              <li class="ok">${icon("check")}<span><b>내 닉네임이 보이면</b> 다음 단계로 가세요. 새 탭에서 <code>DisplayName</code>을 검색하면 쉽게 찾을 수 있어요.</span></li>
              <li class="warn">${icon("warn")}<span><b>다른 닉네임이 보이면</b> 저장하지 말고 로그인한 계정과 ID를 확인하세요.</span></li>
              <li class="warn">${icon("warn")}<span><b><code>Results: []</code> 또는 오류가 보이면</b> PC 계정 ID와 크로스 세이브의 주요 계정을 확인하세요. 일시적인 문제일 수도 있어요.</span></li>
            </ul>
          </section>
          <section class="pf-step">
            <h4><span>2</span>전체 내용 복사하기</h4>
            <div class="pf-keys">
              <span class="pf-os">Windows</span><span><kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>C</kbd></span>
              <span class="pf-os">Mac</span><span><kbd>Cmd</kbd>+<kbd>A</kbd> → <kbd>Cmd</kbd>+<kbd>C</kbd></span>
            </div>
            <p class="muted small">Firefox에 탭이 보이면 원본 데이터(Raw Data) → 복사(Copy)를 이용하세요.</p>
          </section>
          <section class="pf-step">
            <h4><span>3</span>여기에 붙여 넣기</h4>
            <textarea id="pf-text" rows="5" autocomplete="off" spellcheck="false" placeholder="여기에 공식 프로필 내용을 붙여 넣으세요" aria-label="공식 프로필 내용"></textarea>
            <p class="muted small">이 브라우저에서만 읽어요. 원본을 전송하거나 저장하지 않아요.</p>
            <button type="button" class="btn" id="pf-parse">JSON 확인하기</button>
            <p class="pf-msg" id="pf-json-msg" role="status" aria-live="polite" hidden></p>
          </section>
        </details>`;
}

function formHtml(hasSaved: boolean): string {
  return `
    <h1 class="pf-title">${icon("user")} 내 진행도 불러오기</h1>
    <p class="muted">공개 프로필을 확인하고 원하는 기록만 이 브라우저에 저장하세요.</p>
    ${hasSaved ? `<p class="note warn">${icon("warn")}<span>이미 불러온 기록이 있어요. 같은 계정이면 다시 불러와서 원하는 항목만 바꿀 수 있어요. <b>다른 계정</b>으로 바꾸려면 먼저 <a href="#profile" data-act="show-saved">내 진행도</a>에서 '불러온 기록 삭제'를 해 주세요.</span></p>` : ""}
    <div class="pf-grid">
      <section class="card pf-form">
        <div class="pf-pc">${icon("warn")}<span><b>PC 전용</b> · PC 계정만 불러올 수 있어요 (콘솔·모바일 계정은 안 돼요)</span></div>
        <label class="pf-label" for="pf-id">워프레임 계정 ID</label>
        <input id="pf-id" class="pf-id" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="숫자와 영문 a~f로 된 24자리" aria-describedby="pf-id-hint"/>
        <p class="muted small" id="pf-id-hint">숫자와 영문 a~f로 된 24자리 · 닉네임으로는 찾을 수 없어요</p>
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
            <li>아래 공식 프로필로 확인을 펼쳐 내 닉네임이 나오는지 확인하세요. 내용을 붙여 넣으면 입력한 ID와 응답의 계정 ID를 비교해 드려요.</li>
            <li>이 방법은 커뮤니티에서 알려진 방법이며 공식 홈페이지 변경에 따라 달라질 수 있어요.</li>
          </ul>
        </details>
        <label class="pf-consent"><input type="checkbox" id="pf-agree"/><span>내 계정 ID를 커뮤니티 서비스 <a href="${WFCD_DOCS}" target="_blank" rel="noopener noreferrer">WFCD</a>에 보내 공개 프로필을 조회하는 데 동의해요.</span></label>
        <div class="pf-actions">
          <button type="button" class="btn pf-go" id="pf-load">${icon("search")} 진행도 불러오기</button>
          <button type="button" class="btn ghost" id="pf-cancel" hidden>조회 취소</button>
          <button type="button" class="btn ghost" id="pf-example">예시 보기</button>
        </div>
        <p class="pf-msg" id="pf-msg" role="status" aria-live="polite" hidden></p>
        ${officialSteps()}
        <div class="pf-privacy">
          <p><b>${icon("shield")} 길잡이는 계정 ID와 닉네임, 원본 응답을 저장하지 않아요.</b></p>
          <p class="muted small">저장 버튼을 눌렀을 때 고른 기록(랭크, 장비 경험치, 미션 수, 확인한 퀘스트)만 이 브라우저에 남아요. 다른 곳으로 보내지 않아요.
          다만 조회할 때 계정 ID는 커뮤니티 서비스 WFCD(api.warframestat.us)로, 공식 프로필을 열 때는 워프레임 공식 서버로 전송돼요.
          이 서버들은 요청 기록(계정 ID, 접속 IP 주소 등)을 따로 남길 수 있고, 길잡이는 이를 관리하지 않아요.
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

    <div class="pf-savebar">
      <button type="button" class="btn" id="pf-save" ${r.example ? "disabled" : ""}>${icon("check")} 선택한 기록 저장</button>
      <button type="button" class="btn ghost" id="pf-back">취소</button>
      ${r.example ? `<span class="muted small">예시는 저장할 수 없어요.</span>` : ""}
      <p class="pf-msg" id="pf-save-msg" role="status" aria-live="polite" hidden></p>
    </div>`;
}

function savedHtml(): string {
  const p = getProfile()!;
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
      <button type="button" class="btn ghost danger" id="pf-clear">불러온 기록 삭제</button>
    </div>
    <div class="card pf-confirm" id="pf-confirm" hidden>
      <p>불러온 기록과 여기서 확인한 퀘스트를 삭제할까요? 따로 기록한 퀘스트와 랭크는 그대로 남아요.</p>
      <div class="row"><button type="button" class="btn danger" id="pf-clear-yes">삭제</button><button type="button" class="btn ghost" id="pf-clear-no">취소</button></div>
      <p class="pf-msg" id="pf-clear-msg" role="status" hidden></p>
    </div>
    <p class="muted small">계정 ID는 저장하지 않아서, 다른 계정 기록으로 바꾸려면 먼저 '불러온 기록 삭제'를 한 뒤 다시 불러와 주세요.</p>`;
}

function showMsg(el: HTMLElement | null, text: string, kind: "error" | "info" | "ok" = "error") {
  if (!el) return;
  el.textContent = text;
  el.className = `pf-msg ${kind}`;
  el.hidden = !text;
}

// ---- 화면 ----

/** 화면을 그리고, 다른 화면으로 갈 때 부를 정리 함수를 돌려준다 (진행 중인 조회 취소). */
export function renderProfile(root: HTMLElement): () => void {
  let mode: "form" | "review" | "saved" = getProfile() ? "saved" : "form";
  let review: Review | null = null;
  let ctl: AbortController | null = null;
  let seq = 0; // 지금 진행 중인 요청 번호. 오래된 응답은 버린다.
  let alive = true;

  const go = (next: typeof mode) => {
    // 조회 중에 다른 화면(저장된 진행도 등)으로 가면 그 요청을 취소하고, 늦게 온 응답이 화면을 덮지 않게 한다.
    seq++;
    ctl?.abort();
    ctl = null;
    mode = next;
    draw();
    window.scrollTo(0, 0);
  };

  const startReview = (p: ParsedProfile, example: boolean, idMatched: boolean) => {
    review = toReview(p, example, idMatched);
    go("review");
  };

  const fail = (e: unknown, msgEl: HTMLElement | null) => {
    const code: ProfileErrorCode = e instanceof ProfileError ? e.code : "bad-response";
    showMsg(msgEl, errorMessage(code, e instanceof ProfileError ? e.status : undefined), code === "aborted" ? "info" : "error");
    return code;
  };

  const drawForm = () => {
    root.innerHTML = formHtml(!!getProfile());
    const idEl = root.querySelector<HTMLInputElement>("#pf-id")!;
    const agree = root.querySelector<HTMLInputElement>("#pf-agree")!;
    const load = root.querySelector<HTMLButtonElement>("#pf-load")!;
    const cancel = root.querySelector<HTMLButtonElement>("#pf-cancel")!;
    const msg = root.querySelector<HTMLElement>("#pf-msg");
    const json = root.querySelector<HTMLDetailsElement>("#pf-json")!;
    const jsonMsg = root.querySelector<HTMLElement>("#pf-json-msg");
    const lockable = ["#pf-id", "#pf-load", "#pf-agree", "#pf-open", "#pf-parse", "#pf-example"].map(
      (s) => root.querySelector<HTMLInputElement | HTMLButtonElement>(s)!,
    );

    root.querySelector('[data-act="show-saved"]')?.addEventListener("click", (e) => {
      e.preventDefault();
      go("saved");
    });

    // 같은 계정에서 404가 난 뒤 다시 누를 때만 WFCD가 저장해 둔 404(최대 2분)를 건너뛴다.
    let notFoundId = "";
    const setBusy = (busy: boolean) => {
      lockable.forEach((el) => (el.disabled = busy));
      load.innerHTML = busy
        ? `<span class="pf-spin" aria-hidden="true"></span> 불러오는 중…`
        : `${icon("search")} ${notFoundId ? "다시 조회하기" : "진행도 불러오기"}`;
      cancel.hidden = !busy;
    };

    // ID를 바꾸면 이전 오류·재조회 상태와 전송 동의를 처음으로 돌린다.
    let lastId = "";
    idEl.addEventListener("input", () => {
      const now = cleanId(idEl.value).toLowerCase();
      if (now === lastId) return;
      lastId = now;
      notFoundId = "";
      agree.checked = false;
      showMsg(msg, "");
      showMsg(jsonMsg, "");
      setBusy(false);
    });

    load.addEventListener("click", async () => {
      if (ctl) return; // 조회 중 중복 요청 막기
      const id = cleanId(idEl.value);
      if (!id) return showMsg(msg, errorMessage("empty-id"));
      if (!isValidPlayerId(id)) return showMsg(msg, errorMessage("bad-id"));
      if (!agree.checked) return showMsg(msg, errorMessage("no-consent"));
      showMsg(msg, "공개 프로필을 불러오는 중이에요… (최대 15초)", "info");
      const mine = new AbortController();
      const my = ++seq;
      ctl = mine;
      const retry = notFoundId === id.toLowerCase();
      setBusy(true);
      try {
        const p = await fetchProfile(id, { signal: mine.signal, bypassCache: retry ? Date.now() : undefined });
        if (!alive || my !== seq || ctl !== mine || mine.signal.aborted) return; // 취소됐거나 오래된 응답
        ctl = null;
        startReview(p, false, true);
      } catch (e) {
        if (!alive || my !== seq) return;
        ctl = null;
        const code = fail(e, msg);
        notFoundId = code === "not-found" ? id.toLowerCase() : "";
        if (code !== "aborted") json.open = true; // 실패하면 공식 프로필 방법을 바로 보여 준다
        setBusy(false);
      }
    });
    cancel.addEventListener("click", () => {
      seq++;
      ctl?.abort();
      ctl = null;
      showMsg(msg, errorMessage("aborted"), "info");
      setBusy(false);
    });

    root.querySelector("#pf-example")!.addEventListener("click", () => startReview(parseProfile(EXAMPLE_PROFILE), true, false));

    root.querySelector("#pf-open")!.addEventListener("click", () => {
      const id = cleanId(idEl.value);
      if (!id) return showMsg(jsonMsg, "먼저 위 입력란에 계정 ID를 넣어 주세요.");
      if (!isValidPlayerId(id)) return showMsg(jsonMsg, errorMessage("bad-id"));
      showMsg(jsonMsg, "");
      window.open(officialProfileUrl(id), "_blank", "noopener,noreferrer");
    });

    root.querySelector("#pf-parse")!.addEventListener("click", () => {
      const text = root.querySelector<HTMLTextAreaElement>("#pf-text")!;
      const id = cleanId(idEl.value);
      if (id && !isValidPlayerId(id)) return showMsg(jsonMsg, errorMessage("bad-id"));
      try {
        const p = parseProfileText(text.value, id || undefined);
        text.value = ""; // 원본은 남기지 않는다
        startReview(p, false, !!id);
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
      if (!saveProfile(u)) return showMsg(msg, errorMessage("storage"));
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
    alive = false;
    ctl?.abort();
    ctl = null;
  };
}

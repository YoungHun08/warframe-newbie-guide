// '내 진행도' 탭: 계정 ID 입력 → 공식 공개 프로필 한 번 조회 → 결과 표시.
//
// - 계정 ID, 닉네임, 결과는 이 모듈의 변수(메모리)에만 있고 저장하지 않는다.
//   조회에 성공하면 입력란을 비우고, '결과 지우기'나 앱 종료 때 사라진다.
// - 외부에서 받은 글자(닉네임, 장비 이름 등)는 모두 textContent로 넣는다.
// - 화면 틀(HTML 문자열)에는 앱이 직접 쓴 고정 문구만 들어간다.

import { openUrl as openerOpenUrl } from "@tauri-apps/plugin-opener";
import { OFFICIAL_LOGIN } from "../../src/lib/profile";
import { CAT_LABEL, fmtXp, matchItem, type ItemCat, type XpRow } from "../../src/lib/profile-items";
import { fetchOfficialProfile, messageOf, normalizeAccountId, toView, type FetchLike, type ProfileView } from "./lib/official-profile";

export type EquipFilter = "all" | ItemCat;
export type SubTab = "equip" | "junctions" | "quests";

export const FILTERS: [EquipFilter, string][] = [
  ["all", "모든 장비"],
  ["frame", "워프레임"],
  ["primary", "주무기"],
  ["secondary", "보조무기"],
  ["melee", "근접무기"],
  ["archgun", "아크건"],
  ["archmelee", "아크 근접무기"],
  ["sentinel", "센티넬 무기"],
];

/** 장비 목록 걸러내기: 종류 + 이름(한국어·영어) */
export function filterRows(rows: readonly XpRow[], q: string, cat: EquipFilter): XpRow[] {
  return rows.filter((r) => r.item && (cat === "all" || r.item.c === cat) && matchItem(r, q));
}

export interface ProfileDeps {
  fetchImpl?: FetchLike;
  openUrl?: (url: string) => unknown;
  timeoutMs?: number;
  now?: () => Date;
}

export interface ProfileController {
  /** 현재 화면 상태 (테스트용) */
  state(): "idle" | "loading" | "done";
  /** 불러오기 (버튼·Enter와 같은 동작) */
  load(): Promise<void>;
  cancel(): void;
  clear(): void;
}

const timeFmt = new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function orbitSvg(): string {
  // 스타 차트 분위기의 작은 궤도 장식 (외부 이미지 없음)
  return `<svg class="pf-orbit" viewBox="0 0 160 96" aria-hidden="true" focusable="false">
    <g fill="#e6e9ef" opacity=".5"><circle cx="12" cy="12" r="1"/><circle cx="148" cy="18" r="1.1"/><circle cx="132" cy="86" r=".9"/><circle cx="26" cy="82" r="1"/></g>
    <g fill="none" stroke="#2b3240" stroke-width="1.2">
      <ellipse cx="80" cy="48" rx="34" ry="13"/><ellipse cx="80" cy="48" rx="58" ry="23"/><ellipse cx="80" cy="48" rx="76" ry="34" stroke-dasharray="3 4"/>
    </g>
    <path d="M114 48 A34 13 0 0 1 80 61" fill="none" stroke="#d9b25f" stroke-width="1.5" opacity=".85"/>
    <path d="M22 48 A58 23 0 0 1 80 25" fill="none" stroke="#7fd6a4" stroke-width="1.5" opacity=".7"/>
    <circle cx="80" cy="48" r="13" fill="#d9b25f" opacity=".25"/>
    <circle cx="80" cy="48" r="6" fill="#ffe3a3"/>
    <circle cx="114" cy="48" r="4.5" fill="#6fa8dc"/>
    <circle cx="80" cy="25" r="5" fill="#7fd6a4"/>
    <ellipse cx="140" cy="66" rx="10" ry="2.6" fill="none" stroke="#d9b25f" stroke-width="1"/>
    <circle cx="140" cy="66" r="6" fill="#c98a5e"/>
    <circle cx="22" cy="48" r="2.6" fill="#7fd6a4"/>
  </svg>`;
}

function template(): string {
  return `
  <div class="pf">
    <section class="card pf-load">
      <div class="pf-head">
        <div>
          <h2>내 진행도 불러오기</h2>
          <p class="muted">PC 공개 프로필에서 랭크, 장비 경험치와 미션 기록을 확인하세요.</p>
        </div>
        ${orbitSvg()}
      </div>
      <form class="pf-form" novalidate>
        <label for="pf-id">워프레임 계정 ID</label>
        <div class="pf-row">
          <input id="pf-id" name="accountId" type="text" inputmode="latin" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64" placeholder="24자리 계정 ID 입력" />
          <button type="submit" class="pf-submit">불러오기</button>
          <button type="button" class="ghost pf-cancel" hidden>취소</button>
        </div>
      </form>
      <p class="pf-status muted" role="status" hidden>공식 프로필을 불러오고 있어요…</p>
      <p class="pf-error error" role="alert" hidden></p>
      <p class="muted small">ID와 조회 결과는 앱에 저장하지 않습니다.</p>
    </section>

    <details class="card pf-help">
      <summary>계정 ID는 어디서 찾나요?</summary>
      <ol>
        <li>PC Chrome에서 워프레임 공식 홈페이지에 로그인하세요.</li>
        <li><kbd>F12</kbd>를 눌러 개발자 도구를 여세요.</li>
        <li><b>애플리케이션(Application)</b> → <b>스토리지(Storage)</b> → <b>쿠키(Cookies)</b>를 선택하세요.</li>
        <li><b>https://www.warframe.com</b>을 선택하세요.</li>
        <li>이름이 정확히 <code>gid</code>인 항목의 <b>24자리 값만</b> 복사하세요.</li>
        <li>내 진행도 입력란에 붙여 넣으세요.</li>
      </ol>
      <p class="small"><code>_gid</code>는 방문 통계용 쿠키라서 <code>gid</code>와 다른 항목이에요. 이름 앞에 밑줄(_)이 없는 <code>gid</code>를 찾아 주세요.</p>
      <p class="small pf-warn">비밀번호, 로그인 토큰, 쿠키 전체는 절대 입력하거나 다른 사람에게 공유하지 마세요. 이 앱은 24자리 계정 ID만 필요하고, 브라우저 쿠키를 직접 읽지 않아요.</p>
      <p class="muted small">이 방법은 공식 안내가 아니어서 모든 계정에서 똑같이 된다고 보장할 수 없어요. 크로스 세이브 계정은 gid 값과 PC 계정 ID가 다를 수 있어요.</p>
      <button type="button" class="ghost pf-open-site">공식 홈페이지 열기</button>
    </details>

    <section class="pf-result" hidden>
      <div class="card pf-summary">
        <div class="pf-sum-top">
          <span class="pf-rank"></span>
          <div class="pf-who">
            <b class="pf-name"></b>
            <span class="muted small pf-when"></span>
          </div>
          <button type="button" class="ghost pf-clear">결과 지우기</button>
        </div>
        <dl class="pf-stats">
          <div><dt>워프레임</dt><dd data-stat="frames"></dd></div>
          <div><dt>무기</dt><dd data-stat="weapons"></dd></div>
          <div><dt>완료 노드</dt><dd data-stat="completed"></dd></div>
          <div><dt>강철의 길</dt><dd data-stat="steel"></dd></div>
          <div><dt>교차점</dt><dd data-stat="junctions"></dd></div>
        </dl>
        <p class="muted small pf-unknown" hidden></p>
      </div>

      <nav class="pf-subtabs" role="tablist">
        <button type="button" class="pf-sub active" data-sub="equip" role="tab">장비 경험치</button>
        <button type="button" class="pf-sub" data-sub="junctions" role="tab">교차점</button>
        <button type="button" class="pf-sub" data-sub="quests" role="tab">완료 추정 퀘스트</button>
      </nav>

      <div class="card pf-pane" data-pane="equip">
        <div class="pf-tools">
          <input type="search" class="pf-search" placeholder="장비 이름 검색 (한국어·영어)" aria-label="장비 이름 검색" />
          <select class="pf-cat" aria-label="장비 종류">
            ${FILTERS.map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}
          </select>
        </div>
        <p class="muted small pf-count"></p>
        <ul class="pf-list pf-equip"></ul>
        <p class="muted small">경험치 기록은 장비를 써 본 기록이에요. 지금 갖고 있는지나 숙련을 다 채웠는지는 게임에서 확인해 주세요.</p>
      </div>

      <div class="card pf-pane" data-pane="junctions" hidden>
        <p class="muted small">통과 기록이 있는 교차점의 도착 행성이에요.</p>
        <div class="pf-junctions"></div>
      </div>

      <div class="card pf-pane" data-pane="quests" hidden>
        <p class="pf-quest-note">공개 프로필에는 퀘스트 완료 목록이 없어요. 아래 단서는 게임에서 직접 확인해 주세요.</p>
        <p class="muted small pf-quest-count"></p>
        <ul class="pf-list pf-quests"></ul>
      </div>
    </section>
  </div>`;
}

export function mountProfile(root: HTMLElement, deps: ProfileDeps = {}): ProfileController {
  root.innerHTML = template();
  const q = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;

  const form = q<HTMLFormElement>(".pf-form");
  const input = q<HTMLInputElement>("#pf-id");
  const submit = q<HTMLButtonElement>(".pf-submit");
  const cancelBtn = q<HTMLButtonElement>(".pf-cancel");
  const status = q(".pf-status");
  const error = q(".pf-error");
  const loadCard = q(".pf-load");
  const help = q<HTMLDetailsElement>(".pf-help");
  const result = q(".pf-result");
  const search = q<HTMLInputElement>(".pf-search");
  const cat = q<HTMLSelectElement>(".pf-cat");

  let view: ProfileView | undefined;
  let ctl: AbortController | undefined;
  /** 결과 지우기·취소 뒤에 늦게 도착한 응답을 버리기 위한 번호 */
  let gen = 0;

  const setBusy = (busy: boolean) => {
    input.disabled = busy;
    submit.disabled = busy;
    cancelBtn.hidden = !busy;
    status.hidden = !busy;
  };
  const showError = (text: string) => {
    error.textContent = text;
    error.hidden = !text;
  };

  function renderEquip() {
    if (!view) return;
    const list = filterRows(view.rows, search.value, cat.value as EquipFilter);
    q(".pf-count").textContent = view.rows.length ? `${list.length}개 장비` : "";
    const ul = q(".pf-equip");
    ul.replaceChildren();
    if (!view.rows.length) {
      ul.append(emptyLi("경험치 기록이 있는 장비가 없어요."));
      return;
    }
    if (!list.length) {
      ul.append(emptyLi("검색 결과가 없어요."));
      return;
    }
    const frag = document.createDocumentFragment();
    for (const r of list) {
      const li = document.createElement("li");
      li.className = "pf-eq";
      const name = document.createElement("div");
      name.className = "pf-eq-name";
      const b = document.createElement("b");
      b.textContent = r.item!.k;
      const small = document.createElement("small");
      small.className = "muted";
      small.textContent = `${r.item!.e} · ${CAT_LABEL[r.item!.c]}`;
      name.append(b, small);
      const xp = document.createElement("span");
      xp.className = "pf-xp";
      xp.textContent = fmtXp(r.xp);
      li.append(name, xp);
      frag.append(li);
    }
    ul.append(frag);
  }

  function emptyLi(text: string) {
    const li = document.createElement("li");
    li.className = "muted pf-empty";
    li.textContent = text;
    return li;
  }

  function renderResult(v: ProfileView) {
    q(".pf-rank").textContent = v.rankLabel;
    q(".pf-name").textContent = v.name;
    q(".pf-when").textContent = `PC 공개 프로필 · ${timeFmt.format(v.fetchedAt)} 조회`;
    const stat: Record<string, number> = {
      frames: v.frames,
      weapons: v.weapons,
      completed: v.missions.completed,
      steel: v.missions.steelPath,
      junctions: v.missions.junctions.length,
    };
    root.querySelectorAll<HTMLElement>("[data-stat]").forEach((dd) => {
      dd.textContent = stat[dd.dataset.stat!].toLocaleString("en-US");
    });
    const unknown = q(".pf-unknown");
    unknown.hidden = v.unknown === 0;
    unknown.textContent = v.unknown ? `이름을 확인할 수 없는 경험치 기록 ${v.unknown.toLocaleString("en-US")}개는 목록에서 뺐어요.` : "";

    search.value = "";
    cat.value = "all";
    renderEquip();

    const jx = q(".pf-junctions");
    jx.replaceChildren();
    if (v.missions.junctions.length) {
      for (const p of v.missions.junctions) {
        const s = document.createElement("span");
        s.className = "pf-badge";
        s.textContent = p;
        jx.append(s);
      }
    } else {
      const p = document.createElement("p");
      p.className = "muted pf-empty";
      p.textContent = "통과한 교차점 기록이 없어요.";
      jx.append(p);
    }

    q(".pf-quest-count").textContent = `완료 추정 퀘스트 ${v.quests.length}개`;
    const ql = q(".pf-quests");
    ql.replaceChildren();
    if (!v.quests.length) ql.append(emptyLi("완료를 추정할 단서가 없어요. 단서가 없다고 미완료라는 뜻은 아니에요."));
    for (const x of v.quests) {
      const li = document.createElement("li");
      li.className = "pf-quest";
      const b = document.createElement("b");
      b.textContent = x.ko;
      const p = document.createElement("span");
      p.className = "muted small";
      p.textContent = x.reason;
      li.append(b, p);
      ql.append(li);
    }

    selectSub("equip");
    loadCard.hidden = true;
    help.hidden = true;
    result.hidden = false;
  }

  function selectSub(sub: SubTab) {
    root.querySelectorAll<HTMLElement>(".pf-subtabs [data-sub]").forEach((b) => {
      const on = b.dataset.sub === sub;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    root.querySelectorAll<HTMLElement>("[data-pane]").forEach((p) => (p.hidden = p.dataset.pane !== sub));
  }

  async function load() {
    if (ctl) return; // 조회 중에는 새 요청을 보내지 않는다
    showError("");
    let id: string;
    try {
      id = normalizeAccountId(input.value);
    } catch (e) {
      showError(messageOf(e));
      input.focus();
      return;
    }
    const my = ++gen;
    ctl = new AbortController();
    setBusy(true);
    try {
      const p = await fetchOfficialProfile(id, { signal: ctl.signal, fetchImpl: deps.fetchImpl, timeoutMs: deps.timeoutMs });
      if (my !== gen) return;
      view = toView(p, deps.now?.() ?? new Date());
      input.value = ""; // 성공하면 입력란에서 ID를 지운다
      renderResult(view);
    } catch (e) {
      if (my !== gen) return;
      showError(messageOf(e));
    } finally {
      if (my === gen) {
        ctl = undefined;
        setBusy(false);
      }
    }
  }

  function cancel() {
    ctl?.abort();
  }

  function clear() {
    gen++;
    ctl?.abort();
    ctl = undefined;
    view = undefined;
    input.value = "";
    setBusy(false);
    showError("");
    search.value = "";
    cat.value = "all";
    for (const sel of [".pf-equip", ".pf-junctions", ".pf-quests"]) q(sel).replaceChildren();
    for (const sel of [".pf-rank", ".pf-name", ".pf-when", ".pf-count", ".pf-quest-count", ".pf-unknown"]) q(sel).textContent = "";
    root.querySelectorAll<HTMLElement>("[data-stat]").forEach((dd) => (dd.textContent = ""));
    result.hidden = true;
    loadCard.hidden = false;
    help.hidden = false;
    input.focus();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    void load();
  });
  cancelBtn.addEventListener("click", cancel);
  q(".pf-clear").addEventListener("click", clear);
  q(".pf-open-site").addEventListener("click", () => {
    try {
      void Promise.resolve((deps.openUrl ?? openerOpenUrl)(OFFICIAL_LOGIN)).catch(() => {});
    } catch {
      /* 브라우저를 못 열어도 앱은 그대로 */
    }
  });
  search.addEventListener("input", renderEquip);
  cat.addEventListener("change", renderEquip);
  root.querySelectorAll<HTMLElement>(".pf-subtabs [data-sub]").forEach((b) => b.addEventListener("click", () => selectSub(b.dataset.sub as SubTab)));

  return {
    state: () => (ctl ? "loading" : view ? "done" : "idle"),
    load,
    cancel,
    clear,
  };
}

import { HERE } from "../../lib/in-app";
import { transferHtml } from "./transfer";
import { OFFICIAL_LOGIN } from "../../lib/profile";
import { icon } from "../../icons";
import { esc } from "../../ui";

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

export function formHtml(hasSaved: boolean, savedId: string): string {
  return `
    <h1 class="pf-title">${icon("user")} 내 진행도 불러오기</h1>
    <p class="muted">공식 프로필을 복사해 오면 원하는 기록만 골라 ${HERE}에 저장할 수 있어요.</p>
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
          <p class="muted small">붙여 넣기를 허용할지 묻거나 작은 '붙여넣기' 메뉴가 뜨면 눌러 주세요. 버튼을 눌렀을 때만 읽어요.</p>
          <p class="pf-msg" id="pf-json-msg" role="status" aria-live="polite" hidden></p>
          <details class="pf-json" id="pf-json">
            <summary>버튼이 안 되면 직접 붙여 넣기</summary>
            <textarea id="pf-text" rows="5" autocomplete="off" spellcheck="false" placeholder="여기에 공식 프로필 내용을 붙여 넣으세요" aria-label="공식 프로필 내용"></textarea>
            <button type="button" class="btn" id="pf-parse">붙여 넣은 내용 불러오기</button>
          </details>
        </section>
        <div class="pf-actions"><button type="button" class="btn ghost" id="pf-example">예시 보기</button></div>
        <div class="pf-privacy">
          <p><b>${icon("shield")} 길잡이는 닉네임과 원본 내용을 저장하지 않아요. 계정 ID는 '이 기기에서 계정 ID 기억하기'를 켰을 때만 ${HERE}에 저장해요.</b></p>
          <p class="muted small">복사한 내용은 ${HERE} 안에서만 읽고 다른 곳으로 보내지 않아요. 저장 버튼을 눌렀을 때 고른 기록(랭크, 장비 경험치, 미션 수와 깬 노드, 확인한 퀘스트)만 ${HERE}에 남아요.
          공식 프로필을 열면 계정 ID가 워프레임 공식 서버로 전송되고, 새 탭의 방문 기록에 ID가 남을 수 있어요.
          비밀번호나 로그인 정보는 절대 묻지 않아요.</p>
        </div>
      </section>
      ${infoCard()}
    </div>
    ${transferHtml()}`;
}

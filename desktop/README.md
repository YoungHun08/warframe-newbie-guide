# 워프레임 뉴비 알리미 (데스크톱, Tauri v2)

트레이 상주 알림 앱. 침공/알럿 관심 보상, 바로 키티어 도착, 오픈 월드 낮밤 전환, 보이드 균열을 윈도우 알림으로 보내고,
단축키(기본 Ctrl+Shift+M)로 warframe.market 시세 검색 창을 연다. **내 진행도** 탭에서는 계정 ID로 PC 공개 프로필을 불러온다.

메뉴: [지금 현황] [내 진행도] [알림 설정] [시세 검색]

```bash
cd desktop
npm install
npm test
npm run tauri dev     # Rust, WebView2 필요
npm run tauri build   # Windows 설치 파일 (nsis)
```

테스트 중 `tests/profile-ui.test.ts`는 화면 테스트라서 개발 의존성 `happy-dom`을 쓴다.
GitHub Actions의 **Desktop build** 워크플로(`.github/workflows/desktop-build.yml`)는 Windows 러너에서
설치 파일(NSIS)과 무설치 ZIP을, macOS 러너에서 universal(.dmg, 애플 실리콘·인텔 공용)을 만들어 Actions 결과물(artifact)로 올린다.
Actions 탭에서 직접 실행할 수도 있다. 맥에서 직접 빌드하려면 `npm run tauri build -- --bundles app,dmg`.

서명하지 않은 빌드라서 macOS에서 처음 열 때 "확인되지 않은 개발자" 경고가 뜬다. 앱을 '응용 프로그램'으로 옮긴 뒤
Finder에서 우클릭 → 열기(macOS 15부터는 시스템 설정 → 개인정보 보호 및 보안 → '그래도 열기'), 또는
`xattr -dr com.apple.quarantine "/Applications/워프레임 뉴비 알리미.app"`. 맥에서는 메뉴 막대 아이콘으로 상주하고,
단축키는 Cmd+Shift+M, 창을 닫은 뒤 Dock 아이콘을 누르면 다시 열린다. 게임은 맥에서 할 수 없지만 개발·확인용으로 쓸 수 있다.

알림 규칙은 `src/lib/rules.ts`(순수 함수, 테스트 있음), 화면은 `src/main.ts`, `src/price.ts`.
warframe.market API는 User-Agent가 없으면 403을 돌려주므로 `src/lib/market.ts`에서 직접 지정한다.

## 내 진행도 (공식 공개 프로필)

1. **내 진행도** 탭 → 24자리 계정 ID 입력 → **불러오기** 또는 Enter
2. 앱이 `GET https://api.warframe.com/cdn/getProfileViewingData.php?playerId={소문자 ID}`를 **한 번** 요청
3. 랭크(31부터 LR), 워프레임·무기 수, 완료 노드, 강철의 길 노드, 교차점, 장비 경험치 목록, 완료 추정 퀘스트를 표시

- **요청:** `@tauri-apps/plugin-http`의 `fetch` (브라우저 `window.fetch`는 CORS에 막힘). GET, `Accept: application/json`,
  `credentials: omit`, `referrerPolicy: no-referrer`, `cache: no-store`, `maxRedirections: 0`, `connectTimeout: 15000`.
  연결부터 본문을 다 읽을 때까지 전체 15초 제한(AbortController), 취소 버튼, 응답 5MB 제한(Content-Length가 없어도 읽으면서 셈).
  Content-Type이 `text/html`이어도 본문을 JSON으로 읽는다. 자동 재시도·반복 조회·백그라운드 조회는 없고, 월드 상태 자동 조회와 따로 동작한다.
- **권한:** `src-tauri/capabilities/profile.json`이 `main` 창에만 이 주소 하나를 허용한다. 기존 `default.json`의 warframestat.us,
  warframe.market 권한은 그대로이고 CSP는 바꾸지 않았다(플러그인 요청은 IPC로 나가서 CSP `connect-src`와 무관).
- **TLS:** `tauri-plugin-http`의 기본 기능에서 `cookies`를 빼고 `rustls-tls`, `rustls-tls-native-roots`(운영체제 인증서 저장소), `http2`,
  `charset`, `system-proxy`만 켠다. 인증서 검증은 그대로 켜져 있다.
- **응답 검사:** JSON인지, `Results`가 배열이고 계정이 정확히 하나인지, `AccountId.$oid`가 입력 ID와 같은지, 닉네임이 있는지,
  `PlayerLevel`이 정상 숫자인지. 다른 계정 데이터가 오면 표시하지 않는다.
- **코드:** `src/lib/official-profile.ts`(요청·검증·오류), `src/profile.ts`(화면), `src/tabs.ts`(상단 탭).
  분석은 웹의 `../src/lib/profile.ts`(`parseProfile`, `rankLabel`, `summarizeMissions` 등), `../src/lib/profile-items.ts`,
  `../src/lib/quest-signals.ts`, `../src/data/*.json`을 그대로 가져다 쓴다(복사본 없음).
- **퀘스트:** 공개 프로필에는 퀘스트 완료 목록이 없다. 웹과 같은 규칙(`suggestQuests`)으로 '완료 추정 퀘스트'와 근거만 보여 주고,
  웹사이트의 체크 기록에 저장하지 않는다.
- **개인정보:** 계정 ID, 닉네임, 원본 JSON은 저장하지 않고 콘솔에도 찍지 않는다. 성공하면 입력란을 비우고, 결과는 '결과 지우기'나 앱 종료 때 사라진다.
  오류 문구에는 ID, 요청 주소, 서버 원본 응답을 넣지 않는다. 게임 메모리·파일·EE.log·브라우저 쿠키는 읽지 않는다.
- **계정 ID 찾기:** PC Chrome에서 공식 홈페이지 로그인 → F12 → 애플리케이션 → 스토리지 → 쿠키 → `https://www.warframe.com` →
  이름이 정확히 `gid`인 24자리 값(`_gid`와 다름). 모든 계정(특히 크로스 세이브)에서 같다고 보장할 수 없다.

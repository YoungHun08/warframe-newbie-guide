# 워프레임 뉴비 알리미 (데스크톱, Tauri v2)

트레이 상주 알림 앱. 침공/알럿 관심 보상, 바로 키티어 도착, 오픈 월드 낮밤 전환, 보이드 균열을 알림으로 보내고,
단축키(기본 Ctrl+Shift+M)로 warframe.market 시세 검색 창을 연다.

Node.js 22 최신 패치와 Rust stable을 설치한다. macOS에서는 Xcode Command Line Tools가,
Windows에서는 Visual Studio Build Tools의 C++ 데스크톱 개발 도구와 WebView2가 필요하다.

```bash
cd desktop
npm ci
npm test
npm run tauri dev
npm run tauri build
```

각 OS에서 빌드하면 Tauri가 해당 OS의 설정을 자동으로 적용한다.
CI도 두 OS에서 같은 빌드 명령을 실행하고 아래 결과물이 생성됐는지 확인한다.

- macOS — `src-tauri/target/release/bundle/macos/*.app`
- Windows — `src-tauri/target/release/bundle/nsis/*.exe` (NSIS 설치 파일)

## 새 버전 내보내기

앱은 켤 때와 6시간마다 새 버전을 확인하고, 사용자가 버튼을 누르면 설치한다(`src/update.ts`).

1. `src-tauri/tauri.conf.json`의 `version`을 올린다(`package.json`, `src-tauri/Cargo.toml`도 같게). 웹사이트만 고쳤어도 앱의 길잡이에 넣으려면 올린다.
2. main에 푸시하면 `.github/workflows/release.yml`이 맥(애플 실리콘)·윈도우 설치 파일을 만들어 Releases에 올린다.

업데이트 파일은 비밀 키로 서명한다. 저장소 Secret `TAURI_SIGNING_PRIVATE_KEY`에 키 파일 내용을 넣어 둔다.
키를 잃어버리면 이미 설치된 앱은 더 업데이트할 수 없으니 따로 보관하고, 저장소에는 절대 올리지 않는다.

## 구조

길잡이 탭은 웹사이트(저장소 맨 위 폴더)를 `npm run guide`로 빌드해 `public/guide`에 넣고 iframe으로 보여 준다(`src/guide.ts`).
`npm run dev`와 `npm run build`가 알아서 함께 실행한다. 앱 안에서는 `confirm()`과 새 창이 동작하지 않으니 웹 코드에서 쓰지 않는다.

앱 안에서 열렸는지는 `../src/lib/in-app.ts`로 알 수 있고, '지금 게임'은 앱이 받은 실시간 정보를 함께 쓴다.

알림은 `src-tauri/src/native_notify.rs`가 macOS·윈도우에 직접 보내고, 받아 줬을 때만 '보냄'으로 기록한다.
30초마다 마지막 정보로 보낼 알림을 다시 확인하므로(`tick`) 조회 간격이 길어도 제때 알린다.
창마다 권한이 따로 있다: `capabilities/default.json`(메인), `capabilities/price.json`(시세 검색).

알림 규칙은 `src/lib/rules.ts`(순수 함수, 테스트 있음), 화면은 `src/main.ts`, `src/price.ts`.
warframe.market API는 User-Agent가 없으면 403을 돌려주므로 `src/lib/market.ts`에서 직접 지정한다.

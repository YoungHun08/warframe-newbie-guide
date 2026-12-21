# 워프레임 뉴비 알리미 (데스크톱, Tauri v2)

트레이 상주 알림 앱. 침공/알럿 관심 보상, 바로 키티어 도착, 오픈 월드 낮밤 전환, 보이드 균열을 윈도우 알림으로 보내고,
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

알림 규칙은 `src/lib/rules.ts`(순수 함수, 테스트 있음), 화면은 `src/main.ts`, `src/price.ts`.
warframe.market API는 User-Agent가 없으면 403을 돌려주므로 `src/lib/market.ts`에서 직접 지정한다.

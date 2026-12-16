# 워프레임 뉴비 알리미 (데스크톱, Tauri v2)

트레이 상주 알림 앱. 침공/알럿 관심 보상, 바로 키티어 도착, 오픈 월드 낮밤 전환, 보이드 균열을 윈도우 알림으로 보내고,
단축키(기본 Ctrl+Shift+M)로 warframe.market 시세 검색 창을 연다.

```bash
cd desktop
npm install
npm test
npm run tauri dev     # Rust, WebView2 필요
npm run tauri build   # Windows 설치 파일 (nsis)
```

알림 규칙은 `src/lib/rules.ts`(순수 함수, 테스트 있음), 화면은 `src/main.ts`, `src/price.ts`.
warframe.market API는 User-Agent가 없으면 403을 돌려주므로 `src/lib/market.ts`에서 직접 지정한다.

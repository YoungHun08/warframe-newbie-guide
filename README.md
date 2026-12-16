# 워프레임 뉴비 길잡이

워프레임을 처음 시작한 사람을 위한 한국어 길잡이 웹사이트예요.

- **시작 로드맵:** 튜토리얼부터 교차점, 모딩, 자원, 플래티넘, 일일 숙제까지 6단계와 퀘스트 순서 체크리스트 (기록은 브라우저에만 저장)
- **공략 찾기:** 커뮤니티 공략 1,100여 개를 검색/분류별로 보기, 2년 넘은 글 표시
- **워프레임:** 워프레임별 부품 획득처와 모딩글
- **팔기 전에 확인:** 재료로 쓰이는 무기, 지금 파밍 가능한/단종 예정 프라임, 시세(warframe.market) 바로가기
- **지금 게임 현황:** 바로 키티어, 오픈 월드 시간, 침공, 알럿, 보이드 균열, 스틸 패스 보상 (warframestat.us)
- 워프레임 상세: 게임 내 한국어 설명, 어빌리티, 능력치, 부품 드랍 확률 ([WFCD warframe-items](https://github.com/WFCD/warframe-items), MIT) — `node scripts/build-frames.mjs` 로 갱신

게임 메모리, 게임 파일, 게임 로그를 읽지 않고 입력도 자동화하지 않아요. 공개 웹 데이터만 써요.
Digital Extremes와 관계없는 팬 프로젝트예요.

## 실행

```bash
npm install
npm run dev          # 개발 서버 (http://localhost:5173)
npm test             # 테스트
npm run build        # dist/ 에 정적 사이트 빌드 (GitHub Pages 등에 올리는 용도)
npm run build:single # dist-single/index.html 하나로 빌드 (더블클릭으로 열어 쓰는 개인용)
```

## 데이터 갱신

| 데이터 | 출처 | 갱신 방법 |
| --- | --- | --- |
| `src/data/guides.json` 공략 링크 | 오디스 코덱스 시트 (오디스 갤러리) | 아래 시트 추출 |
| `src/data/tables.json` 재료 무기, 워프레임 획득처, 프라임 현황 | 같은 시트 | 아래 시트 추출 |
| `src/data/items-ko.json` 아이템 한글 이름 | warframe.market API | `npm run fetch-items` |
| `src/data/weapons-official.json` 무기 성장 화면의 무기 정보 (MR, 능력치, 설명) | [@wfcd/items](https://github.com/WFCD/warframe-items) 1.1276.59 | 아래 무기 데이터 |
| 실시간 현황 | warframestat.us API | 브라우저에서 바로 조회 |

무기 데이터 (`src/content/weapon-guide.ts`에 나오는 무기만 뽑음, Node 22.18+):

```bash
mkdir -p /tmp/wfitems && (cd /tmp/wfitems && npm pack @wfcd/items@1.1276.59 && tar xzf wfcd-items-*.tgz)
npm run build-weapons -- /tmp/wfitems/package
```

시트 추출 (Python 3, 시트가 "링크가 있는 모든 사용자" 보기 권한이어야 함):

```bash
SHEET=1MZ3u0qBGwXLhPBy9_y_PH2JnHuTBCeiSrr9DlnrXvTs
mkdir -p sheet
for g in 1064585601 1483385200 212730884 668839498 2070403418 1086698078 1568730474; do
  curl -s -o sheet/s_$g.html "https://docs.google.com/spreadsheets/d/$SHEET/htmlview/sheet?headers=true&gid=$g"
  python3 scripts/sheet/grid.py sheet/s_$g.html sheet/g_$g.json
done
SHEET_DIR=sheet python3 scripts/sheet/guides.py src/data/guides.json
SHEET_DIR=sheet python3 scripts/sheet/data.py src/data/tables.json
npm test   # 로드맵에 쓰인 공략 제목이 모두 있는지 확인
```

공략 목록과 표 데이터의 출처는 오디스 갤러리의 **오디스 코덱스** 시트이고, 각 공략의 저작권은 원글 작성자에게 있어요.
공개 배포 전에 시트 작성자에게 허락을 받아 주세요.

## 공개 배포 (나중에)

저장소를 Public으로 바꾸고 Settings → Pages → Source를 **GitHub Actions**로 설정한 뒤,
Actions 탭에서 **Deploy to GitHub Pages** 워크플로를 수동 실행하면 돼요.

## 데스크톱 앱 (`desktop/`)

트레이에 상주하며 침공 보상, 바로 키티어, 오픈 월드 시간, 보이드 균열을 윈도우 알림으로 알려주고
단축키로 시세를 검색하는 Tauri v2 앱의 첫 버전이에요. 웹 버전을 완성한 뒤 이어서 작업할 예정이에요.

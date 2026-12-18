# 워프레임 뉴비 길잡이

워프레임을 처음 시작한 사람을 위한 한국어 길잡이 웹사이트예요.

- **시작 로드맵:** 튜토리얼부터 교차점, 모딩, 자원, 플래티넘, 일일 숙제까지 6단계와 퀘스트 순서 체크리스트 (기록은 브라우저에만 저장)
- **공략 찾기:** 커뮤니티 공략 1,100여 개를 검색/분류별로 보기, 2년 넘은 글 표시
- **워프레임:** 워프레임별 부품 획득처와 모딩글
- **팔기 전에 확인:** 재료로 쓰이는 무기, 지금 파밍 가능한/단종 예정 프라임, 시세(warframe.market) 바로가기
- **지금 게임 현황:** 바로 키티어, 오픈 월드 시간, 침공, 알럿, 보이드 균열, 스틸 패스 보상 (warframestat.us)
- **내 진행도 (`#profile`, PC 전용):** 내 워프레임 계정 ID로 공개 프로필을 불러와서 마스터리 랭크, 장비 경험치, 미션·교차점 기록을 보고, 완료로 추정되는 퀘스트를 직접 확인해 퀘스트 순서·무기 성장 화면에 반영 (아래 설명)
- 워프레임 상세: 게임 내 한국어 설명, 어빌리티, 능력치, 부품 드랍 확률 ([WFCD warframe-items](https://github.com/WFCD/warframe-items), MIT) — `node scripts/build-frames.mjs` 로 갱신

게임 메모리, 게임 파일, 게임 로그를 읽지 않고 입력도 자동화하지 않아요. 공개 웹 데이터만 써요.
Digital Extremes와 관계없는 팬 프로젝트예요.

## 내 진행도 불러오기

PC 계정의 **공개 프로필**을 불러와서 지금까지 한 것을 길잡이에 반영하는 기능이에요. 서버·회원가입·유료 서비스 없이 GitHub Pages 그대로 동작하고, **추가 운영 비용은 0원**이에요.

- **불러오는 곳:** 커뮤니티가 운영하는 무료 API [WFCD warframestat.us](https://docs.warframestat.us/) (`/profile/{계정 ID}`). 버튼을 눌렀을 때 한 번만 요청하고(15초 제한, 취소 가능), 자동 재시도·반복 조회는 하지 않아요. DE 공식 계정 연동이 아니에요.
- **계정 ID 찾는 법:** PC에서 [공식 홈페이지](https://www.warframe.com/ko/login)에 로그인 → F12 → 애플리케이션 → 스토리지 → 쿠키 → `https://www.warframe.com` → 이름이 정확히 `gid`인 24자리 값 (`_gid`는 다른 항목). 길잡이는 쿠키를 직접 읽지 않아요. 비밀번호·토큰·다른 쿠키는 절대 공유하지 마세요.
- **WFCD 404에 대해:** WFCD 서버 코드(`WFCD/warframe-status`의 `profile.service.ts`, `profile.controller.ts`)를 보면, WFCD는 공식 서버(getProfileViewingData)에 대신 묻고 공식 서버가 200이 아니거나, 연결에 실패하거나, Results가 비어 있으면 모두 같은 404 `No Result`를 돌려줘요. 그래서 **ID가 맞아도 404가 날 수 있어요.** 실제로 같은 공개 계정에서 WFCD는 캐시를 쓰지 않은 요청(`CF-Cache-Status: MISS`)에도 404였고, 공식 서버는 200과 정상 프로필을 돌려줬어요. 정확한 원인(속도 제한, 차단 등)은 확인되지 않았고, 브라우저에서 바꿀 수 있는 요청 설정만으로 해결할 근거도 없어요.
  - WFCD 앞단은 404를 2분(`max-age=120`) 동안 저장할 수 있어서, 같은 계정에서 404가 난 뒤 사용자가 **다시 조회하기**를 누를 때만 `&_=시각`을 붙여요. 첫 요청, 429, 네트워크·서버 오류에는 붙이지 않고 자동 재시도도 하지 않아요. 이것만으로 404가 해결되지는 않아요.
- **공식 프로필로 확인 · JSON 직접 불러오기 (가장 확실한 방법):** 조회 버튼 바로 아래에 있고 언제든 쓸 수 있어요. 실패하면 자동으로 펼쳐져요.
  1. **공식 프로필 열기 ↗** 로 `api.warframe.com/cdn/getProfileViewingData.php?playerId=...` 를 새 탭에서 열고 내 닉네임(`DisplayName`)이 보이는지 확인해요. 다른 닉네임이면 저장하지 말고, `Results: []`나 오류면 PC 계정 ID와 크로스 세이브의 주요 계정을 확인해요.
  2. 전체 복사: Windows `Ctrl+A → Ctrl+C`, Mac `Cmd+A → Cmd+C`. Firefox에서 탭이 보이면 **원본 데이터(Raw Data) → 복사(Copy)**.
  3. 길잡이에 붙여 넣고 **JSON 확인하기**. 브라우저 안에서만 읽고 원본은 보내거나 저장하지 않아요. ID를 입력했다면 응답의 `AccountId.$oid`와 비교해서 다르면 넘어가지 않아요.
  - Chrome의 'Pretty-print' 같은 메뉴 글자가 앞뒤에 섞이면 JSON 부분만 읽어요. Firefox JSON 트리 화면을 복사한 표(구조가 사라진 내용)는 복원하지 않고 원본 데이터 탭을 쓰라고 알려 줘요. 잘린 JSON, 여러 객체, 여러 계정, 닉네임 없는 응답은 거부해요.
- **gid 한계:** `gid` 쿠키는 커뮤니티에서 쓰는 방법이라 모든 계정(특히 크로스 세이브)에서 실제 계정 ID와 같다고 보장되지 않아요. 공식 프로필에서 닉네임으로 확인하세요.
- **저장되는 데이터 (`localStorage` 의 `wfng-profile-v1`):** 저장 시각, 랭크(LR 포함 원래 값)와 무기 추천 적용 여부, 고른 장비의 경로+경험치, 미션 완료 수·강철의 길 수·통과한 교차점, 여기서 직접 확인한 퀘스트 키. 저장 버튼을 눌러야만 저장돼요.
- **개인정보:** 계정 ID, 닉네임, 원본 응답, 길드·친구 정보는 저장하지 않고 주소(URL)에도 넣지 않아요. 분석·추적 도구도 없어요. 다만 조회할 때 WFCD 서버(또는 공식 서버)는 요청 기록을 따로 남길 수 있어요.
- **기존 기록 보호:** 직접 체크한 기록(`wfng-progress-v1`)과 직접 고른 랭크(`wfng-mr`)는 건드리지 않아요. 슬라이더를 직접 움직이면 직접 고른 랭크가 우선이고, '불러온 기록 삭제'를 하면 불러온 것만 지워져요.
- **퀘스트 추정의 한계:** 공개 프로필에는 퀘스트 완료 목록이 없어요. 퀘스트 완료 도전 과제, 보상 칭호, 오퍼레이터 해금, 일부 신디케이트 랭크로 약 21개 퀘스트만 추정하고(`src/lib/quest-signals.ts`), 모두 체크 해제 상태로 보여 줘서 사용자가 직접 고른 것만 반영해요. 단서가 없다고 안 한 퀘스트라는 뜻은 아니에요.
- **장비 경험치:** 경험치를 얻은 기록일 뿐, 지금 갖고 있는지나 숙련 완료인지는 알 수 없어요.
- **장비 이름표 갱신** (`src/data/profile-items.json`, 숙련 가능한 워프레임·무기 약 760종):

```bash
items_dir=$(mktemp -d)
(cd "$items_dir" && npm pack @wfcd/items@1.1276.59 --silent && tar xzf wfcd-items-1.1276.59.tgz)
node scripts/build-profile-items.mjs "$items_dir/package"
```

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
| `src/data/profile-items.json` 내 진행도의 장비 이름 | [@wfcd/items](https://github.com/WFCD/warframe-items) 1.1276.59 | 위 '장비 이름표 갱신' |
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

**내 진행도 탭 (데스크톱):** 24자리 PC 계정 ID만 넣고 **불러오기**를 누르면 앱이 워프레임 공식 서버(`api.warframe.com/cdn/getProfileViewingData.php`)에서
공개 프로필을 직접 한 번 가져와요. 브라우저와 달리 Tauri HTTP 플러그인(네이티브 요청)이라 CORS에 막히지 않아서 JSON 복사·붙여넣기나 중계 서버가 필요 없어요.
응답 분석(랭크, 장비 경험치, 미션·교차점, 완료 추정 퀘스트)은 웹과 같은 `src/lib/profile.ts`, `src/lib/profile-items.ts`, `src/lib/quest-signals.ts`와 데이터를 그대로 써요.
ID와 결과는 앱이 켜져 있는 동안 메모리에만 있고 저장하지 않아요. 자세한 내용은 [desktop/README.md](desktop/README.md).

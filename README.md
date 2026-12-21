# 워프레임 뉴비 길잡이

워프레임을 처음 시작한 사람을 위한 한국어 길잡이 웹사이트예요.

- **시작 로드맵:** 튜토리얼부터 교차점, 모딩, 자원, 플래티넘, 일일 숙제까지 6단계와 퀘스트 순서 체크리스트 (기록은 브라우저에만 저장)
- **공략 찾기:** 커뮤니티 공략 1,100여 개를 검색/분류별로 보기, 2년 넘은 글 표시
- **워프레임:** 워프레임별 부품 획득처와 모딩글
- **팔기 전에 확인:** 재료로 쓰이는 무기, 지금 파밍 가능한/단종 예정 프라임, 시세(warframe.market) 바로가기
- **지금 게임 현황:** 바로 키티어, 오픈 월드 시간, 침공, 알럿, 보이드 균열, 강철의 길 보상 (tenno.tools, 안 되면 warframestat.us)
- **강철의 길 준비 (`#nodes`):** 강철의 길을 여는 조건과 깨야 하는 노드 251곳을 행성별로 체크. 내 진행도에서 미션 기록을 저장하면 깬 노드가 자동으로 체크됨. 계정 ID를 기억해 두면 이 화면에서 공식 프로필을 복사해 와 버튼 한 번으로 다시 체크
- **내 진행도 (`#profile`, PC 전용):** 내 워프레임 계정 ID로 공개 프로필을 불러와서 마스터리 랭크, 장비 경험치, 미션·교차점 기록을 보고, 완료로 추정되는 퀘스트를 직접 확인해 퀘스트 순서·무기 성장 화면에 반영 (아래 설명). **기록 옮기기**로 체크와 진행도를 앱·다른 브라우저로 옮기거나 보관
- 워프레임 상세: 게임 내 한국어 설명, 어빌리티, 능력치, 부품 드랍 확률 ([WFCD warframe-items](https://github.com/WFCD/warframe-items), MIT) — `node scripts/build-frames.mjs` 로 갱신

게임 메모리, 게임 파일, 게임 로그를 읽지 않고 입력도 자동화하지 않아요. 공개 웹 데이터만 써요.
Digital Extremes와 관계없는 팬 프로젝트예요.

## 내 진행도 불러오기

PC 계정의 **공개 프로필**을 불러와서 지금까지 한 것을 길잡이에 반영하는 기능이에요. 서버·회원가입·유료 서비스 없이 GitHub Pages 그대로 동작하고, **추가 운영 비용은 0원**이에요.

- **불러오는 법:** 사용자가 공식 프로필 페이지를 직접 열어 전체 복사한 내용을 길잡이가 브라우저 안에서 읽어요. 길잡이가 서버에 조회를 보내지 않아요. DE 공식 계정 연동이 아니에요.
  1. **공식 프로필 열기 ↗** 로 `api.warframe.com/cdn/getProfileViewingData.php?playerId=...` 를 새 탭에서 열고 내 닉네임(`DisplayName`)이 보이는지 확인해요. 다른 닉네임이면 저장하지 말고, `Results: []`나 오류면 PC 계정 ID와 크로스 세이브의 주요 계정을 확인해요.
  2. 전체 복사: Windows `Ctrl+A → Ctrl+C`, Mac `Cmd+A → Cmd+C`. Firefox에서 탭이 보이면 **원본 데이터(Raw Data) → 복사(Copy)**.
  3. 길잡이로 돌아와 **복사한 내용 불러오기**. 버튼을 눌렀을 때만 클립보드를 읽어요. 브라우저가 막으면 **직접 붙여 넣기** 칸을 써요. ID를 입력했다면 응답의 `AccountId.$oid`와 비교해서 다르면 넘어가지 않아요.
  - Chrome의 'Pretty-print' 같은 메뉴 글자가 앞뒤에 섞이면 JSON 부분만 읽어요. Firefox JSON 트리 화면을 복사한 표(구조가 사라진 내용)는 복원하지 않고 원본 데이터 탭을 쓰라고 알려 줘요. 잘린 JSON, 여러 객체, 여러 계정, 닉네임 없는 응답은 거부해요.
- **ID만으로 자동 조회하지 않는 이유:** 공식 서버는 CORS를 허용하지 않아서 브라우저가 직접 읽을 수 없어요. 대신 물어봐 주는 커뮤니티 API(WFCD)는 ID가 맞아도 404를 돌려줬고, Cloudflare Worker로 만든 중계 서버도 공식 서버가 403으로 거절했어요 (2026-12-19 확인, 같은 요청을 집 인터넷에서 보내면 정상 응답). 막아 둔 것을 우회하지 않기로 하고 뺐어요.
- **계정 ID 찾는 법:** PC에서 [공식 홈페이지](https://www.warframe.com/ko/login)에 로그인 → F12 → 애플리케이션 → 스토리지 → 쿠키 → `https://www.warframe.com` → 이름이 정확히 `gid`인 24자리 값 (`_gid`는 다른 항목). 길잡이는 쿠키를 직접 읽지 않아요. 비밀번호·토큰·다른 쿠키는 절대 공유하지 마세요.
- **gid 한계:** `gid` 쿠키는 커뮤니티에서 쓰는 방법이라 모든 계정(특히 크로스 세이브)에서 실제 계정 ID와 같다고 보장되지 않아요. 공식 프로필에서 닉네임으로 확인하세요.
- **저장되는 데이터 (`localStorage` 의 `wfng-profile-v1`):** 저장 시각, 랭크(LR 포함 원래 값)와 무기 추천 적용 여부, 고른 장비의 경로+경험치, 미션 완료 수·강철의 길 수·통과한 교차점·강철의 길에 필요한 노드 중 완료한 것, 여기서 직접 확인한 퀘스트 키. 저장 버튼을 눌러야만 저장돼요.
- **계정 ID 기억하기 (선택, `wfng-player-id-v1`):** 확인 화면에서 '이 기기에서 계정 ID 기억하기'를 켜고 저장했을 때만 계정 ID 하나를 이 브라우저에 저장해요. 다음부터는 ID가 미리 채워져요. 내 진행도의 'ID 기억 해제'나 '불러온 기록 삭제'로 지울 수 있어요. 공용 컴퓨터에서는 켜지 마세요.
- **개인정보:** 닉네임, 원본 응답, 길드·친구 정보는 저장하지 않고, 계정 ID는 위 선택 기능을 켰을 때만 저장해요. 길잡이 주소(URL)에는 넣지 않아요. 분석·추적 도구도 없어요. 다만 공식 프로필을 열면 ID가 공식 서버로 전송되고, 브라우저 방문 기록에 남을 수 있어요.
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
| `src/data/tables.json` 재료 무기, 워프레임 획득처 | 같은 시트 | 아래 시트 추출 (프라임 현황은 그대로 둠) |
| `src/data/tables.json` 의 `primes` 프라임 현황 | [공식 드랍 테이블](https://drops.warframestat.us), [공식 위키](https://wiki.warframe.com/w/Prime_Resurgence) | 직접 고치고 `checked`(확인한 날)와 `nextResurgence`(다음 교체일)도 함께 바꾼 뒤 `npm test` |
| `src/data/items-ko.json` 아이템 한글 이름 | warframe.market API | `npm run fetch-items` |
| `src/data/nodes.json` 강철의 길에 필요한 노드 | [공식 위키](https://wiki.warframe.com/w/The_Steel_Path) 미션 데이터 | `scripts/build-nodes.py` 위쪽 설명 참고 |
| `src/data/weapons-official.json` 무기 성장 화면의 무기 정보 (MR, 능력치, 설명) | [@wfcd/items](https://github.com/WFCD/warframe-items) 1.1276.59 | 아래 무기 데이터 |
| `src/data/profile-items.json` 내 진행도의 장비 이름 | [@wfcd/items](https://github.com/WFCD/warframe-items) 1.1276.59 | 위 '장비 이름표 갱신' |
| 실시간 현황 (웹) | tenno.tools API, 예비로 warframestat.us API | 브라우저에서 바로 조회 |
| 실시간 현황 (데스크톱) | 게임사 공개 정보(`api.warframe.com/cdn/worldState.php`), 예비로 위의 두 곳 | 앱에서 바로 조회. 게임사 주소는 CORS를 허용하지 않아 웹에서는 못 씀 |
| `src/data/worldstate-names.json` 게임사 정보의 지역·보상 이름표 | [WFCD warframe-worldstate-data](https://github.com/WFCD/warframe-worldstate-data) (MIT) | `node scripts/build-worldstate-names.mjs` |

무기 데이터 (`src/content/weapon-guide.ts`에 나오는 무기만 뽑음, Node 22.18+):

```bash
mkdir -p /tmp/wfitems && (cd /tmp/wfitems && npm pack @wfcd/items@1.1276.59 && tar xzf wfcd-items-*.tgz)
npm run build-weapons -- /tmp/wfitems/package
```

시트 추출 (Python 3, 시트가 "링크가 있는 모든 사용자" 보기 권한이어야 함):

```bash
SHEET=1MZ3u0qBGwXLhPBy9_y_PH2JnHuTBCeiSrr9DlnrXvTs
mkdir -p sheet
for g in 1064585601 1483385200 212730884 668839498 2070403418 1568730474; do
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

이 웹사이트 전체가 앱의 **길잡이** 탭에 들어 있어요. 앱을 빌드할 때 웹사이트도 함께 빌드해서 넣기 때문에(`npm run guide`),
웹사이트를 고치면 앱도 새로 만들어야 반영돼요. 내 진행도 같은 기록은 브라우저와 앱에 따로 저장돼요.
내 진행도의 **기록 옮기기**로 복사해서 옮길 수 있어요 (계정 ID는 빠져요).

트레이에 상주하며 침공 보상, 바로 키티어, 오픈 월드 시간, 보이드 균열을 윈도우 알림으로 알려주고
단축키로 시세를 검색하는 Tauri v2 앱의 첫 버전이에요. 웹 버전을 완성한 뒤 이어서 작업할 예정이에요.

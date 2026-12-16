// 무기 성장 화면의 내용. 무기는 영문 이름(en)으로만 적고, 한글 이름·MR·이미지·능력치는
// scripts/build-weapons.mjs 가 만든 src/data/weapons-official.json 에서 가져온다.
// 얻는 법(how)은 확인된 것만 적고, 없으면 화면에서 공식 위키 링크로 대신한다.

export type Slot = "primary" | "secondary" | "melee";
export type Ease = "쉬움" | "보통" | "어려움";
export interface Pick { en: string; why: string; how?: string; tag?: "인카논" | "쿠바" | "테넷" | "프라임" | "클랜" | "퀘스트"; }

// 1) 언제 바꿀까
export const LIFECYCLE = [
  { icon: "tag",    title: "무기 얻기",      sub: "시장·클랜·보스" },
  { icon: "star",   title: "랭크 30까지",    sub: "쓰면서 경험치" },
  { icon: "mod",    title: "계속 쓸 무기면",  sub: "촉매·포르마 투자" },
  { icon: "coin",   title: "아니면 다음 무기", sub: "보관하거나 판매" },
];
export const SWITCH_SIGNS = [
  { icon: "warn",  title: "적이 잘 안 죽어요", text: "모드를 다 끼웠는데도 지금 행성에서 탄창 하나로 적 몇 명을 못 잡는다면 다음 무기를 준비할 때예요." },
  { icon: "check", title: "랭크 30을 찍었어요", text: "랭크 30이 되면 그 무기로는 마스터리 경험치가 더 쌓이지 않아요. 마스터리를 올리려면 새 무기를 키우세요." },
  { icon: "crystal", title: "모드 용량이 모자라요", text: "좋은 모드를 더 못 끼운다면 바꾸기 전에 오로킨 촉매와 포르마를 먼저 고려하세요. 오래 쓸 무기에만 투자하세요." },
  { icon: "trader", title: "새 랭크에서 더 좋은 무기가 열렸어요", text: "마스터리 랭크가 오르면 만들 수 있는 무기가 늘어나요. 아래 '랭크별 추천'에서 확인하세요." },
];
export const SWITCH_TIPS = [
  "주무기 하나는 계속 강화하고, 나머지 슬롯으로는 마스터리용 무기를 키우는 게 가장 효율적이에요.",
  "무기를 팔아도 이미 얻은 마스터리 경험치는 사라지지 않아요.",
  "팔기 전에 다른 무기의 재료로 쓰이는지 꼭 확인하세요.",
  "브래튼·라토·스카나 같은 기본 무기는 나중에 '인카논 제네시스'로 크게 강해질 수 있어요. 슬롯 여유가 있으면 바로 팔지 마세요.",
];

// 2) 랭크별 추천 (진행 단계 4개)
export const STAGES: { id: string; title: string; where: string; mr: string; note: string; picks: Record<Slot, Pick[]> }[] = [
  { id: "s1", title: "막 시작했어요", where: "지구 ~ 화성", mr: "MR 0~3", note: "처음 받은 무기로도 충분해요. 시장 설계도로 만들 수 있는 무기부터 하나씩 키워 보세요.",
    picks: {
      primary:   [ { en: "Braton", why: "처음 받는 무난한 소총. 나중에 인카논으로 강해져요." },
                   { en: "Boltor", why: "연사가 빠르고 다루기 쉬워요.", how: "시장 설계도" } ],
      secondary: [ { en: "Lato", why: "처음 받는 권총. 나중에 인카논으로 강해져요." },
                   { en: "Sonicor", why: "범위 공격과 넘어뜨리기로 위기 탈출에 좋아요.", how: "시장 설계도" } ],
      melee:     [ { en: "Skana", why: "처음 받는 검. 나중에 인카논으로 강해져요." },
                   { en: "Galatine", why: "모드가 적어도 데미지가 커요.", how: "시장 설계도" } ] } },
  { id: "s2", title: "슬슬 익숙해졌어요", where: "토성 ~ 명왕성", mr: "MR 4~7", note: "초반 무기를 바꿀 시기예요. 산탄총과 빔 무기가 이 구간을 편하게 해 줘요.",
    picks: {
      primary:   [ { en: "Hek", why: "한 방이 강한 산탄총. 초반 최고 인기 무기예요.", how: "시장 설계도" },
                   { en: "Tigris", why: "두 발 산탄총이라 근거리 한 방이 매우 커요.", how: "클랜 도장 연구", tag: "클랜" } ],
      secondary: [ { en: "Atomos", why: "자동으로 튀는 화염 빔이라 조준이 편해요.", how: "시장 설계도" },
                   { en: "Lex", why: "강한 한 발 권총이에요.", how: "시장 설계도" } ],
      melee:     [ { en: "Guandao", why: "사거리가 길고 후반까지 쓸 수 있어요.", how: "클랜 도장 연구", tag: "클랜" },
                   { en: "Kronen", why: "빠른 톤파. 나중에 프라임 버전도 강해요." } ] } },
  { id: "s3", title: "스토리 중반", where: "내면의 전쟁 ~ 새로운 전쟁", mr: "MR 8~12", note: "퀘스트 보상과 특수 무기가 열려요. 여기서 얻는 무기는 강철의 길까지 쓸 수 있어요.",
    picks: {
      primary:   [ { en: "Nataruk", why: "MR 제한이 없는데도 최상위권인 활이에요.", how: "'새로운 전쟁' 퀘스트 보상", tag: "퀘스트" },
                   { en: "Rubico Prime", why: "한 방 저격총의 대표예요.", how: "성유물", tag: "프라임" } ],
      secondary: [ { en: "Epitaph", why: "충전 사격의 폭발력이 커요." },
                   { en: "Kuva Nukor", why: "적 사이를 튀는 빔으로 무리를 녹여요.", how: "쿠바 리치 처치", tag: "쿠바" } ],
      melee:     [ { en: "Kronen Prime", why: "근접 최상위권 톤파예요.", how: "성유물", tag: "프라임" },
                   { en: "Stropha", why: "근접 공격에 강한 총격까지 섞여요." } ] } },
  { id: "s4", title: "후반 · 강철의 길", where: "스타 차트 완료 이후", mr: "MR 13+", note: "인카논 무기와 쿠바·테넷 무기가 주력이 돼요. 기본 무기도 인카논 제네시스로 다시 쓸 수 있어요.",
    picks: {
      primary:   [ { en: "Torid", why: "인카논 제네시스를 달면 후반 주력급이 돼요.", how: "강철의 길 서킷 보상(인카논 제네시스)", tag: "인카논" },
                   { en: "Kuva Bramma", why: "폭발 화살로 방 하나를 정리해요.", how: "쿠바 리치 처치", tag: "쿠바" } ],
      secondary: [ { en: "Laetum", why: "인카논 형태가 매우 강한 권총이에요.", how: "홀드패스트(카발레로)에서 설계도 구매", tag: "인카논" } ],
      melee:     [ { en: "Skana", why: "처음 받은 검도 인카논 제네시스로 쓸 만해져요.", how: "강철의 길 서킷 보상(인카논 제네시스)", tag: "인카논" } ] } },
];

// 3) 지금 강한 무기 ("사기무기"). 기준일 2026-12
export const STRONG_REVIEWED = "2026-12";
export const STRONG: Record<Slot, (Pick & { ease: Ease })[]> = {
  primary: [
    { en: "Nataruk",            ease: "쉬움",   tag: "퀘스트", why: "MR 제한 없이 최상위권. 새로운 전쟁 퀘스트를 끝내면 받아요.", how: "'새로운 전쟁' 퀘스트 보상" },
    { en: "Kuva Bramma",        ease: "보통",   tag: "쿠바",   why: "폭발 범위가 넓어서 무리 사냥에 압도적이에요.", how: "쿠바 리치 처치" },
    { en: "Tenet Arca Plasmor", ease: "보통",   tag: "테넷",   why: "관통하는 플라즈마 산탄으로 줄 선 적을 한 번에 지워요.", how: "패르보스 자매(시스터) 처치" },
    { en: "Felarx",             ease: "보통",   tag: "인카논", why: "인카논 산탄총. 근거리 화력이 최상위권이에요." },
    { en: "Phenmor",            ease: "보통",   tag: "인카논", why: "인카논 형태에서 강력한 연사 소총이 돼요." },
    { en: "Trumna",             ease: "보통",                  why: "탄창이 크고 보조 사격 폭발이 강해요." },
    { en: "Torid",              ease: "보통",   tag: "인카논", why: "인카논 제네시스를 달면 확 달라지는 무기예요.", how: "강철의 길 서킷 보상(인카논 제네시스)" },
  ],
  secondary: [
    { en: "Laetum",     ease: "보통", tag: "인카논", why: "인카논 권총 중 대표 주자예요.", how: "홀드패스트(카발레로)에서 설계도 구매" },
    { en: "Kuva Nukor", ease: "보통", tag: "쿠바",   why: "튀는 빔이라 조준 없이도 무리를 녹여요.", how: "쿠바 리치 처치" },
    { en: "Epitaph",    ease: "보통",                why: "충전 사격 한 방이 강해요." },
    { en: "Atomos",     ease: "쉬움", tag: "인카논", why: "초반엔 편한 빔 권총, 후반엔 인카논 제네시스로 다시 쓸 수 있어요.", how: "시장 설계도" },
  ],
  melee: [
    { en: "Kronen Prime", ease: "보통", tag: "프라임", why: "빠르고 강한 톤파. 근접 최상위권이에요.", how: "성유물" },
    { en: "Stropha",      ease: "보통",                why: "근접 공격과 총격을 함께 쓰는 건블레이드예요." },
    { en: "Innodem",      ease: "보통", tag: "인카논", why: "인카논 단검. 치명타 위주 빌드에 강해요." },
    { en: "Praedos",      ease: "보통", tag: "인카논", why: "인카논 톤파. 빠른 공격 속도가 장점이에요." },
  ],
};
export const STRONG_SOURCES = [
  { label: "공식 위키: 인카논 제네시스", href: "https://wiki.warframe.com/w/Incarnon_Genesis" },
  { label: "공식 위키: 무기 목록", href: "https://wiki.warframe.com/w/Weapons" },
];
export const RELATED_GUIDES = ["(팁 - 무기 선택)", "(성장 가이드 - 무기)"];

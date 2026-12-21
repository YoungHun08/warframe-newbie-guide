// 데스크톱 앱(desktop/)도 이 파일을 그대로 가져다 쓴다. 바꿀 때는 desktop 테스트도 함께 돌려 주세요.
// 뉴비가 자주 보는 이름의 한국어 표기. 게임 내 공식 번역과 다를 수 있으며, 없는 이름은 영어로 표시한다.

const ITEM_KO: Record<string, string> = {
  "Orokin Reactor": "오로킨 반응로",
  "Orokin Catalyst": "오로킨 촉매",
  "Orokin Reactor Blueprint": "오로킨 반응로 설계도",
  "Orokin Catalyst Blueprint": "오로킨 촉매 설계도",
  Forma: "포르마",
  "Forma Blueprint": "포르마 설계도",
  "Exilus Adapter": "엑실러스 어댑터",
  "Exilus Adapter Blueprint": "엑실러스 어댑터 설계도",
  "Exilus Weapon Adapter Blueprint": "엑실러스 무기 어댑터 설계도",
  "Nitain Extract": "니타인 추출물",
  "Orokin Cell": "오로킨 셀",
  "Mutagen Mass": "뮤타젠 매스",
  "Mutalist Alad V Nav Coordinate": "뮤탈리스트 알라드 V 좌표",
  Fieldron: "필드론",
  "Detonite Injector": "데토나이트 인젝터",
  "Kavat Genetic Code": "카바트 유전 코드",
  "Kubrow Egg": "쿠브로 알",
  "Riven Sliver": "리븐 조각",
  "Ayatan Amber Star": "아야탄 앰버 스타",
  "Endo": "엔도",
  "Kuva": "쿠바",
  "Umbra Forma": "엄브라 포르마",
  "Umbra Forma Blueprint": "엄브라 포르마 설계도",
};

const TIER_KO: Record<string, string> = {
  Lith: "리스",
  Meso: "메소",
  Neo: "네오",
  Axi: "액시",
  Requiem: "레퀴엠",
  Omnia: "옴니아",
};

const MISSION_KO: Record<string, string> = {
  Extermination: "섬멸",
  Capture: "생포",
  Defense: "방어",
  "Mobile Defense": "기동 방어",
  Survival: "생존",
  Interception: "요격",
  Excavation: "발굴",
  Rescue: "구출",
  Spy: "첩보",
  Sabotage: "사보타주",
  Disruption: "교란",
  Convoy_defense: "호송 방어",
  Defection: "망명",
  Hijack: "하이재킹",
  Assault: "강습",
  Assassination: "암살",
  Convoy: "호송",
  Alchemy: "연금술",
  "Void Cascade": "보이드 캐스케이드",
  "Void Flood": "보이드 홍수",
  "Void Armageddon": "보이드 아마겟돈",
  Skirmish: "교전",
  "Volatile": "볼러타일",
  Orphix: "오픽스",
  Hive: "하이브",
};

const STATE_KO: Record<string, string> = {
  day: "낮",
  night: "밤",
  warm: "따뜻함",
  cold: "추움",
  fass: "파스",
  vome: "보메",
};

export const WORLD_KO: Record<string, string> = {
  cetus: "시터스 (평원)",
  vallis: "포르투나 (오브 협곡)",
  cambion: "네크랄리스크 (캠비온 드리프트)",
};

/** "3x Forma Blueprint" 처럼 앞에 개수가 붙은 이름도 처리한다. */
export function itemKo(name: string): string {
  const m = name.match(/^(\d+)x\s+(.*)$/);
  if (m) return `${itemKo(m[2])} x${m[1]}`;
  return ITEM_KO[name] ?? name;
}

export const tierKo = (t: string) => TIER_KO[t] ?? t;
export const missionKo = (t: string) => MISSION_KO[t] ?? t;
export const stateKo = (t: string) => STATE_KO[t] ?? t;
export const TIERS = Object.keys(TIER_KO);

/** 마지막 글자 받침에 따라 "이/가" 같은 조사를 고른다. */
export function josa(word: string, withBatchim: string, without: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${word}${without}`;
  return `${word}${code % 28 ? withBatchim : without}`;
}

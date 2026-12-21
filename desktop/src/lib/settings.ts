export type CycleWorld = "cetus" | "vallis" | "cambion";

export interface Settings {
  /** 월드 상태 조회 간격(분). 게임사 정보가 1분쯤마다 바뀌어서 1분보다 짧게 해도 의미가 없다. */
  pollMinutes: number;
  /** 침공/알럿 보상에서 찾을 단어 (영어나 한글, 대소문자 무시, 부분 일치). */
  watchItems: string[];
  invasions: boolean;
  alerts: boolean;
  baro: boolean;
  /** 바로 키티어 도착 몇 분 전에 미리 알릴지. 0이면 도착 시에만. */
  baroLeadMinutes: number;
  /** 각 지역에서 기다리는 상태 (예: 시터스 "night"). 빈 문자열이면 알림 끔. */
  cycles: Record<CycleWorld, string>;
  cycleLeadMinutes: number;
  fissures: {
    enabled: boolean;
    tiers: string[];
    /** 빈 배열이면 모든 미션 종류. */
    missionTypes: string[];
    steelPath: boolean;
    storms: boolean;
  };
  priceShortcut: string;
  autostart: boolean;
}

/** 뉴비에게 특히 가치 있는 보상 기본 목록. */
export const NEWBIE_WATCH_PRESET = [
  "Orokin Reactor",
  "Orokin Catalyst",
  "Forma",
  "Exilus",
  "Nitain Extract",
  "Wraith",
  "Vandal",
];

/** 설정에서 체크로 고르는 보상: [찾을 단어, 화면에 보이는 이름] */
export const WATCH_CHOICES: [string, string][] = [
  ["Orokin Reactor", "오로킨 반응로"],
  ["Orokin Catalyst", "오로킨 촉매"],
  ["Forma", "포르마"],
  ["Exilus", "엑실러스 어댑터"],
  ["Nitain Extract", "니타인 추출물"],
  ["Wraith", "레이스(Wraith) 무기"],
  ["Vandal", "반달(Vandal) 무기"],
  ["Riven", "리븐"],
  ["Kuva", "쿠바"],
  ["Endo", "엔도"],
  ["Orokin Cell", "오로킨 셀"],
  ["Mutagen Mass", "뮤타젠 매스"],
  ["Fieldron", "필드론"],
  ["Detonite Injector", "데토나이트 인젝터"],
  ["Mutalist Alad V", "알라드 V 좌표"],
];

/** 저장된 단어를 체크 목록에 있는 것과 직접 적은 것으로 나눈다. */
export function splitWatch(words: string[]): { picked: string[]; extra: string[] } {
  const find = (w: string) => WATCH_CHOICES.find(([en]) => en.toLowerCase() === w.trim().toLowerCase())?.[0];
  return { picked: words.map(find).filter((w): w is string => !!w), extra: words.filter((w) => w.trim() && !find(w)) };
}

/** 체크한 보상과 직접 적은 단어(한 줄에 하나)를 합친다. */
export const joinWatch = (picked: string[], extra: string): string[] => [...new Set([...picked, ...extra.split("\n").map((x) => x.trim()).filter(Boolean)])];

/** 설정에서 체크로 고르는 균열 미션 종류 (이름은 names.ts의 missionKo) */
export const MISSION_CHOICES = [
  "Capture", "Extermination", "Rescue", "Sabotage", "Spy", "Mobile Defense", "Defense", "Survival", "Interception", "Excavation",
  "Disruption", "Hive", "Assault", "Alchemy", "Void Cascade", "Void Flood", "Void Armageddon", "Volatile", "Skirmish", "Orphix",
];

export const DEFAULT_SETTINGS: Settings = {
  pollMinutes: 2,
  watchItems: [...NEWBIE_WATCH_PRESET],
  invasions: true,
  alerts: true,
  baro: true,
  baroLeadMinutes: 60,
  cycles: { cetus: "night", vallis: "", cambion: "" },
  cycleLeadMinutes: 5,
  fissures: { enabled: false, tiers: ["Lith", "Meso"], missionTypes: ["Capture", "Extermination"], steelPath: false, storms: false },
  priceShortcut: "CommandOrControl+Shift+M",
  autostart: false,
};

/** 저장된 값이 일부만 있거나 오래된 버전이어도 기본값으로 채운다. */
export function mergeSettings(saved: Partial<Settings> | null | undefined): Settings {
  const d = structuredClone(DEFAULT_SETTINGS);
  if (!saved) return d;
  return {
    ...d,
    ...saved,
    cycles: { ...d.cycles, ...(saved.cycles ?? {}) },
    fissures: { ...d.fissures, ...(saved.fissures ?? {}) },
    pollMinutes: Math.min(60, Math.max(1, Number(saved.pollMinutes ?? d.pollMinutes) || d.pollMinutes)),
  };
}

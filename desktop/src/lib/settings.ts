import type { Platform } from "../../../src/lib/worldstate";

export type CycleWorld = "cetus" | "vallis" | "cambion";

export interface Settings {
  platform: Platform;
  /** 월드 상태 조회 간격(분). API 캐시가 2분이라 2분보다 짧게 해도 의미가 없다. */
  pollMinutes: number;
  /** 침공/알럿 보상에서 찾을 단어 (영어, 대소문자 무시, 부분 일치). */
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

export const DEFAULT_SETTINGS: Settings = {
  platform: "pc",
  pollMinutes: 3,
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
    pollMinutes: Math.max(2, Number(saved.pollMinutes ?? d.pollMinutes) || d.pollMinutes),
  };
}

// 진행 기록은 이 브라우저(localStorage)에만 저장한다. 서버로 보내지 않는다.
// - wfng-progress-v1 : 직접 체크한 기록 (로드맵, 퀘스트)
// - wfng-mr          : 무기 성장 화면에서 직접 고른 랭크 (0~30)
// - wfng-profile-v1  : '내 진행도'에서 불러와 저장한 기록. 계정 ID·닉네임·원본 응답은 넣지 않는다.
// - wfng-player-id-v1: 사용자가 '이 기기에서 계정 ID 기억하기'를 켰을 때만 계정 ID 하나 (선택)
// 저장이 막힌 환경(시크릿 모드 등)에서도 화면이 깨지지 않게 모든 접근을 감싼다.
import { getItem, removeItem, setItem } from "./storage.ts";
const KEY = "wfng-progress-v1";
const MR_KEY = "wfng-mr";
export const PROFILE_KEY = "wfng-profile-v1";
/** 사용자가 '이 기기에서 계정 ID 기억하기'를 켰을 때만 쓰는 키. 계정 ID 하나만 넣는다. */
export const ID_KEY = "wfng-player-id-v1";
const ID_RE = /^[0-9a-f]{24}$/;

// ---- 기억한 계정 ID (선택) ----

/** 기억해 둔 계정 ID (소문자). 없거나 형식이 틀리면 빈 문자열. */
export function getRememberedId(): string {
  const v = (getItem(ID_KEY) ?? "").trim().toLowerCase();
  return ID_RE.test(v) ? v : "";
}
/** 형식이 맞는 계정 ID만 기억한다. 저장에 성공하면 true. */
export function rememberId(id: string): boolean {
  const v = id.trim().toLowerCase();
  return ID_RE.test(v) && setItem(ID_KEY, v);
}
export function forgetId(): boolean {
  return removeItem(ID_KEY);
}

function read(): Record<string, boolean> {
  try {
    const v = JSON.parse(getItem(KEY) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

// ---- 불러온 진행도 ----

export interface SavedProfile {
  v: 1;
  /** 마지막 저장 시각 (ms) */
  savedAt: number;
  /** 게임 속 랭크 그대로 (31 이상은 LR) */
  rank?: number;
  /** 무기 추천에 이 랭크를 쓸지. 슬라이더를 직접 움직이면 꺼진다. */
  applyRank?: boolean;
  /** 장비 경험치 요약: 장비 경로와 경험치만 */
  xp?: { u: string; xp: number }[];
  /** nodes: 완료한 노드 id (강철의 길 준비 화면용). 예전에 저장한 기록에는 없다. */
  missions?: { completed: number; steelPath: number; junctions: string[]; nodes?: string[] };
  /** 여기서 직접 확인한 퀘스트의 저장 키 (퀘스트 화면의 questKey) */
  quests: string[];
}

const isNum = (v: unknown, min = 0) => typeof v === "number" && Number.isFinite(v) && v >= min;

/** 저장된 내용을 검사해서 이상한 값은 버린다. */
function cleanProfile(raw: unknown): SavedProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1 || !isNum(o.savedAt)) return null;
  const p: SavedProfile = { v: 1, savedAt: o.savedAt as number, quests: [] };
  if (isNum(o.rank) && Number.isInteger(o.rank) && (o.rank as number) <= 60) {
    p.rank = o.rank as number;
    p.applyRank = o.applyRank === true;
  }
  if (Array.isArray(o.xp)) {
    p.xp = o.xp.filter((x) => x && typeof x.u === "string" && isNum(x.xp)).map((x) => ({ u: x.u, xp: x.xp }));
  }
  const m = o.missions as Record<string, unknown> | undefined;
  if (m && isNum(m.completed) && isNum(m.steelPath) && Array.isArray(m.junctions)) {
    p.missions = { completed: m.completed as number, steelPath: m.steelPath as number, junctions: m.junctions.filter((j) => typeof j === "string") };
    if (Array.isArray(m.nodes)) p.missions.nodes = [...new Set(m.nodes.filter((n): n is string => typeof n === "string"))];
  }
  if (Array.isArray(o.quests)) p.quests = [...new Set(o.quests.filter((q): q is string => typeof q === "string"))];
  return p;
}

export function getProfile(): SavedProfile | null {
  try {
    return cleanProfile(JSON.parse(getItem(PROFILE_KEY) ?? "null"));
  } catch {
    return null;
  }
}

/** 저장된 기록과 기억한 ID의 지금 상태. 확인 화면을 연 뒤 다른 탭에서 바뀌었는지 비교할 때만 쓴다. */
export const savedState = () => JSON.stringify([getItem(PROFILE_KEY), getItem(ID_KEY)]);

/** 새로 고른 항목 (고르지 않은 항목은 undefined) */
export interface ProfileUpdate {
  rank?: { value: number; apply: boolean };
  xp?: { u: string; xp: number }[];
  missions?: SavedProfile["missions"];
  /** 새로 확인한 퀘스트 키. 기존에 확인한 퀘스트에 더한다. */
  quests?: string[];
}

/**
 * 지금 저장된 기록과 새로 불러온 프로필이 같은 계정인지.
 * 저장된 기록의 계정은 'ID 기억하기'를 켰을 때만 알 수 있어서, 모르면 unknown이고 사용자에게 물어야 한다.
 */
export function savedAccountRelation(accountId: string): "none" | "same" | "different" | "unknown" {
  if (!getProfile()) return "none";
  const saved = getRememberedId();
  const next = accountId.trim().toLowerCase();
  if (!saved || !ID_RE.test(next)) return "unknown";
  return saved === next ? "same" : "different";
}

/**
 * 고른 항목만 덮어쓰고 나머지 기존 기록은 그대로 둔다. 저장에 실패하면 false.
 * replace면 다른 계정의 기록이 섞이지 않게 기존에 불러온 기록과 기억한 ID를 버리고 새로 쓴다 (직접 체크한 기록은 남는다).
 */
export function saveProfile(u: ProfileUpdate, now = Date.now(), replace = false): boolean {
  const oldId = getRememberedId();
  if (replace && !forgetId()) return false;
  const old = replace ? null : getProfile();
  const p: SavedProfile = old ? { ...old } : { v: 1, savedAt: now, quests: [] };
  p.savedAt = now;
  if (u.rank) {
    p.rank = u.rank.value;
    p.applyRank = u.rank.apply;
  }
  if (u.xp) p.xp = u.xp.map((x) => ({ u: x.u, xp: x.xp }));
  if (u.missions) p.missions = { ...u.missions, junctions: [...u.missions.junctions] };
  if (u.quests) p.quests = [...new Set([...p.quests, ...u.quests])];
  if (setItem(PROFILE_KEY, JSON.stringify(p))) return true;
  if (replace && oldId) rememberId(oldId); // 이전 기록이 그대로 남았으니 그 계정 ID도 되돌린다
  return false;
}

/** 불러온 기록과 여기서 확인한 퀘스트, 기억해 둔 계정 ID를 지운다. 직접 체크한 기록과 직접 고른 랭크는 남는다. */
export function clearProfile(): boolean {
  const a = removeItem(PROFILE_KEY);
  const b = forgetId();
  return a && b;
}

// ---- 완료 체크 ----

/** 퀘스트·로드맵 화면에서 직접 체크했으면 true (불러온 기록은 보지 않는다) */
export const isManuallyDone = (id: string) => !!read()[id];

/** 직접 체크했거나, '내 진행도'에서 확인한 퀘스트면 완료 */
export const isDone = (id: string) => !!read()[id] || !!getProfile()?.quests.includes(id);

/** 체크는 직접 기록에 저장. 해제하면 직접 기록과 불러온 기록 양쪽에서 지운다. */
export function setDone(id: string, done: boolean): boolean {
  const p = read();
  if (done) p[id] = true;
  else delete p[id];
  let ok = setItem(KEY, JSON.stringify(p));
  if (!done) {
    const prof = getProfile();
    if (prof?.quests.includes(id)) {
      prof.quests = prof.quests.filter((q) => q !== id);
      ok = setItem(PROFILE_KEY, JSON.stringify(prof)) && ok;
    }
  }
  return ok;
}

/** 강철의 길 준비: 완료한 노드 id. 직접 체크한 것과 '내 진행도'에서 불러온 것을 합친다. */
export function doneNodes(): Set<string> {
  const manual = Object.entries(read()).flatMap(([k, v]) => (v && k.startsWith("node:") ? [k.slice(5)] : []));
  return new Set([...manual, ...(getProfile()?.missions?.nodes ?? [])]);
}

/** 노드 여러 개를 한 번에 체크·해제한다. 해제하면 불러온 기록에서도 지운다. 저장에 실패하면 원래대로 두고 false. */
export function setNodesDone(ids: string[], done: boolean): boolean {
  const before = JSON.stringify(read());
  const p = read();
  for (const id of ids) {
    if (done) p[`node:${id}`] = true;
    else delete p[`node:${id}`];
  }
  if (!setItem(KEY, JSON.stringify(p))) return false;
  const prof = getProfile();
  if (!done && prof?.missions?.nodes?.some((n) => ids.includes(n))) {
    prof.missions.nodes = prof.missions.nodes.filter((n) => !ids.includes(n));
    if (!setItem(PROFILE_KEY, JSON.stringify(prof))) {
      setItem(KEY, before);
      return false;
    }
  }
  return true;
}

export const countDone = (ids: string[]) => ids.filter(isDone).length;

// ---- 마스터리 랭크 ----

/** 직접 고른 랭크 (0~30) */
export function getManualMr(): number {
  const n = Number(getItem(MR_KEY));
  return Number.isInteger(n) && n >= 0 && n <= 30 ? n : 0;
}

/** 무기 추천에 쓰는 랭크: 불러온 랭크를 쓰기로 했으면 그것(최대 30), 아니면 직접 고른 랭크 */
export function getMr(): number {
  const p = getProfile();
  if (p?.applyRank && p.rank !== undefined) return Math.min(30, p.rank);
  return getManualMr();
}

/** 슬라이더로 직접 고른 랭크. 이후로는 직접 고른 값이 불러온 랭크보다 우선한다. 저장에 실패하면 원래대로 두고 false. */
export function setMr(mr: number): boolean {
  const n = Math.min(30, Math.max(0, Math.round(Number(mr) || 0)));
  const before = getItem(MR_KEY);
  if (!setItem(MR_KEY, String(n))) return false;
  const p = getProfile();
  if (p?.applyRank) {
    p.applyRank = false;
    if (!setItem(PROFILE_KEY, JSON.stringify(p))) {
      if (before === null) removeItem(MR_KEY);
      else setItem(MR_KEY, before);
      return false;
    }
  }
  return true;
}

// ---- 기록 옮기기 (내보내기·가져오기) ----

const BACKUP_KIND = "wfng-backup";
/** 이보다 큰 글은 기록이 아니다. */
const MAX_BACKUP = 2_000_000;

export interface Backup {
  kind: typeof BACKUP_KIND;
  v: 1;
  /** 내보낸 시각 (ms) */
  at: number;
  progress: Record<string, true>;
  mr: number;
  profile: SavedProfile | null;
}

/** 체크, 랭크, 불러온 진행도를 글자로 만든다. 계정 ID는 넣지 않는다. */
export function exportBackup(now = Date.now()): string {
  const progress = Object.fromEntries(Object.entries(read()).filter(([, v]) => v).map(([k]) => [k, true as const]));
  return JSON.stringify({ kind: BACKUP_KIND, v: 1, at: now, progress, mr: getManualMr(), profile: getProfile() } satisfies Backup);
}

/** 내보낸 글을 검사해서 읽는다. 길잡이 기록이 아니거나 일부만 복사됐으면 null. */
export function parseBackup(text: string): Backup | null {
  if (text.length > MAX_BACKUP) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text.replace(/^\uFEFF/, "").trim());
  } catch {
    return null;
  }
  if (!o || typeof o !== "object" || o.kind !== BACKUP_KIND || o.v !== 1 || !isNum(o.at)) return null;
  if (!o.progress || typeof o.progress !== "object" || Array.isArray(o.progress)) return null;
  const profile = o.profile === null ? null : cleanProfile(o.profile);
  if (o.profile !== null && !profile) return null;
  const mr = isNum(o.mr) && Number.isInteger(o.mr) && (o.mr as number) <= 30 ? (o.mr as number) : 0;
  const progress = Object.fromEntries(Object.entries(o.progress).filter(([, v]) => v === true).map(([k]) => [k, true as const]));
  return { kind: BACKUP_KIND, v: 1, at: o.at as number, progress, mr, profile };
}

/** 지금 저장된 기록이 있는지 (가져오면 사라질 것이 있는지) */
export const hasRecords = () => Object.values(read()).some(Boolean) || getManualMr() > 0 || !!getProfile();

/**
 * 지금 기록을 가져온 기록으로 바꾼다. 하나라도 저장에 실패하면 모두 원래대로 돌리고 false.
 * 가져온 기록이 어느 계정 것인지 알 수 없어서, 기억해 둔 계정 ID는 지운다.
 */
export function restoreBackup(b: Backup): boolean {
  const keys = [KEY, MR_KEY, PROFILE_KEY, ID_KEY];
  const before = keys.map((k) => [k, getItem(k)] as const);
  const put = (k: string, v: string | null) => (v === null ? removeItem(k) : setItem(k, v));
  const ok =
    // 저장 공간이 모자라지 않게 먼저 비운다.
    keys.every(removeItem) &&
    put(KEY, JSON.stringify(b.progress)) &&
    put(MR_KEY, String(b.mr)) &&
    put(PROFILE_KEY, b.profile && JSON.stringify(b.profile));
  if (!ok) {
    keys.forEach(removeItem);
    before.forEach(([k, v]) => put(k, v));
  }
  return ok;
}

// 데스크톱 '내 진행도': 워프레임 공식 서버(api.warframe.com)에서 PC 공개 프로필을 한 번 가져온다.
//
// - 브라우저 fetch는 CORS에 막히므로 Tauri HTTP 플러그인(네이티브 요청)을 쓴다.
// - 사용자가 '불러오기'를 눌렀을 때만 한 번 요청한다. 자동 재시도·반복 조회·백그라운드 조회는 없다.
// - 응답 분석은 웹사이트와 같은 코드(src/lib/profile.ts의 parseProfile 등)를 그대로 쓴다.
// - 계정 ID·닉네임·원본 응답은 저장하거나 콘솔에 찍지 않는다. 오류 문구에도 넣지 않는다.

import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import {
  cleanId,
  isValidPlayerId,
  officialProfileUrl,
  parseProfile,
  ProfileError,
  rankLabel,
  summarizeMissions,
  type MissionSummary,
  type ParsedProfile,
} from "../../../src/lib/profile";
import { xpRows, type XpRow } from "../../../src/lib/profile-items";
import { suggestQuests, type QuestSuggestion } from "../../../src/lib/quest-signals";
import { ARCS, FREE_SIDES, type QuestEntry } from "../../../src/content/quest-order";
import officialQuests from "../../../src/data/quests-official.json";

export const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
export const REQUEST_TIMEOUT_MS = 15_000;

export type OfficialErrorCode =
  | "empty-id"
  | "bad-length"
  | "bad-chars"
  | "forbidden"
  | "not-found"
  | "rate-limit"
  | "server"
  | "http"
  | "network"
  | "timeout"
  | "aborted"
  | "bad-json"
  | "no-results"
  | "mismatch"
  | "too-big"
  | "bad-response";

export class OfficialProfileError extends Error {
  readonly code: OfficialErrorCode;
  readonly status?: number;
  constructor(code: OfficialErrorCode, status?: number) {
    // message에는 코드만 둔다. 계정 ID, 주소, 서버 응답은 절대 넣지 않는다.
    super(code);
    this.code = code;
    this.status = status;
    this.name = "OfficialProfileError";
  }
}

/** 오류 코드 → 화면 안내 문구. 계정 ID, 요청 주소, 서버 원본 응답은 넣지 않는다. */
export function officialErrorMessage(code: OfficialErrorCode, status?: number): string {
  switch (code) {
    case "empty-id":
      return "워프레임 계정 ID를 입력해 주세요.";
    case "bad-length":
      return "계정 ID는 정확히 24자리예요. 빠지거나 더 붙은 글자가 없는지 확인해 주세요.";
    case "bad-chars":
      return "계정 ID에는 숫자 0~9와 영문 a~f만 들어가요. 중간의 공백이나 다른 글자를 지워 주세요.";
    case "forbidden":
      return "공식 서버가 요청을 거절했어요(403). 잠시 뒤 다시 시도해 주세요.";
    case "not-found":
      return "공식 서버에서 이 계정의 공개 프로필을 찾지 못했어요(404). PC 계정 ID가 맞는지 확인해 주세요.";
    case "rate-limit":
      return "요청이 너무 많아 잠시 막혔어요(429). 몇 분 뒤에 다시 시도해 주세요.";
    case "server":
      return `공식 서버에 문제가 생겼어요(${status ?? "500번대"}). 나중에 다시 시도해 주세요.`;
    case "http":
      return `프로필을 불러오지 못했어요(HTTP ${status ?? "오류"}). 잠시 뒤 다시 시도해 주세요.`;
    case "network":
      return "공식 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.";
    case "timeout":
      return "15초 동안 응답이 끝나지 않아 멈췄어요. 잠시 뒤 다시 시도해 주세요.";
    case "aborted":
      return "조회를 취소했어요.";
    case "bad-json":
      return "공식 서버의 응답을 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.";
    case "no-results":
      return "공개 프로필 내용이 비어 있어요. PC 계정 ID와 크로스 세이브 주 계정을 확인해 주세요.";
    case "mismatch":
      return "입력한 계정 ID와 다른 계정의 정보가 돌아와서 표시하지 않았어요. ID를 다시 확인해 주세요.";
    case "too-big":
      return "공식 서버의 응답이 너무 커서(5MB 초과) 읽지 않았어요.";
    case "bad-response":
      return "공개 프로필 내용이 예상과 달라서 읽지 못했어요. 잠시 뒤 다시 시도해 주세요.";
  }
}

/** 오류 객체 → 화면 문구. 알 수 없는 오류도 원문을 보여 주지 않는다. */
export function messageOf(e: unknown): string {
  if (e instanceof OfficialProfileError) return officialErrorMessage(e.code, e.status);
  return officialErrorMessage("bad-response");
}

/**
 * 입력값 검사. 앞뒤 공백은 지우고(cleanId), 소문자로 바꾼 ID를 돌려준다.
 * 비어 있음 / 잘못된 문자 / 길이 오류를 구분한다.
 */
export function normalizeAccountId(raw: string): string {
  const id = cleanId(raw ?? "");
  if (!id) throw new OfficialProfileError("empty-id");
  if (/[^0-9a-fA-F]/.test(id)) throw new OfficialProfileError("bad-chars");
  if (id.length !== 24) throw new OfficialProfileError("bad-length");
  if (!isValidPlayerId(id)) throw new OfficialProfileError("bad-chars");
  return id.toLowerCase();
}

/** parseProfile(웹 공용)의 오류 코드 → 데스크톱 오류 코드 */
function fromProfileError(e: unknown): OfficialProfileError {
  if (e instanceof OfficialProfileError) return e;
  if (e instanceof ProfileError) {
    if (e.code === "mismatch") return new OfficialProfileError("mismatch");
    if (e.code === "no-results") return new OfficialProfileError("no-results");
  }
  return new OfficialProfileError("bad-response");
}

/**
 * 응답 본문을 최대 maxBytes까지만 읽는다. Content-Length가 없어도 읽는 도중에 크기를 센다.
 * signal이 취소되면 읽기를 멈춘다.
 */
export async function readLimited(res: Response, maxBytes: number, signal: AbortSignal): Promise<Uint8Array> {
  const len = Number(res.headers.get("content-length"));
  if (Number.isFinite(len) && len > maxBytes) {
    void res.body?.cancel().catch(() => {});
    throw new OfficialProfileError("too-big");
  }
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > maxBytes) throw new OfficialProfileError("too-big");
    return buf;
  }
  const reader = res.body.getReader();
  let onAbort = () => {};
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(new DOMException("aborted", "AbortError"));
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
  });
  aborted.catch(() => {});
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), aborted]);
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) throw new OfficialProfileError("too-big");
      chunks.push(value);
    }
  } catch (e) {
    void reader.cancel().catch(() => {});
    throw e;
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

/** 바이트 → JSON. Content-Type(text/html이어도)과 상관없이 본문을 JSON으로 읽는다. */
export function parseJsonBytes(bytes: Uint8Array): unknown {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new OfficialProfileError("bad-json");
  }
  text = text.replace(/^\uFEFF/, "").trim();
  if (!text) throw new OfficialProfileError("bad-json");
  try {
    return JSON.parse(text);
  } catch {
    throw new OfficialProfileError("bad-json");
  }
}

/** 공식 응답 모양 검사 후 웹과 같은 parseProfile로 읽는다. */
export function parseOfficialProfile(json: unknown, expectedId: string): ParsedProfile {
  if (typeof json !== "object" || json === null || Array.isArray(json) || !("Results" in json)) {
    throw new OfficialProfileError("bad-response");
  }
  if (!Array.isArray((json as { Results: unknown }).Results)) throw new OfficialProfileError("bad-response");
  try {
    return parseProfile(json, expectedId);
  } catch (e) {
    throw fromProfileError(e);
  }
}

export type FetchLike = (input: string, init?: RequestInit & { maxRedirections?: number; connectTimeout?: number }) => Promise<Response>;

export interface OfficialFetchOptions {
  /** 사용자의 '취소' 버튼 */
  signal?: AbortSignal;
  timeoutMs?: number;
  maxBytes?: number;
  /** 테스트용. 기본은 Tauri HTTP 플러그인의 fetch */
  fetchImpl?: FetchLike;
}

/**
 * 공식 서버에서 공개 프로필을 한 번 가져와 읽는다. 실패해도 다시 시도하지 않는다.
 * 시간 제한(15초)은 연결부터 본문을 다 읽을 때까지 전체에 걸린다.
 */
export async function fetchOfficialProfile(rawId: string, opts: OfficialFetchOptions = {}): Promise<ParsedProfile> {
  const id = normalizeAccountId(rawId);
  if (opts.signal?.aborted) throw new OfficialProfileError("aborted");

  const timeoutMs = opts.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, timeoutMs);
  const onUserAbort = () => ctl.abort();
  opts.signal?.addEventListener("abort", onUserAbort, { once: true });
  const stopped = () => new OfficialProfileError(timedOut ? "timeout" : "aborted");

  try {
    let res: Response;
    try {
      const doFetch: FetchLike = opts.fetchImpl ?? (tauriFetch as FetchLike);
      res = await doFetch(officialProfileUrl(id), {
        method: "GET",
        headers: { Accept: "application/json" },
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        maxRedirections: 0,
        connectTimeout: timeoutMs,
        signal: ctl.signal,
      });
    } catch {
      // 원래 오류(주소가 들어 있을 수 있음)는 버리고 코드만 남긴다.
      throw ctl.signal.aborted ? stopped() : new OfficialProfileError("network");
    }
    if (ctl.signal.aborted) throw stopped();

    const s = res.status;
    if (s !== 200) {
      void res.body?.cancel().catch(() => {});
      if (s === 403) throw new OfficialProfileError("forbidden", s);
      if (s === 404) throw new OfficialProfileError("not-found", s);
      if (s === 429) throw new OfficialProfileError("rate-limit", s);
      if (s >= 500 && s < 600) throw new OfficialProfileError("server", s);
      throw new OfficialProfileError("http", s);
    }

    let bytes: Uint8Array;
    try {
      bytes = await readLimited(res, opts.maxBytes ?? MAX_RESPONSE_BYTES, ctl.signal);
    } catch (e) {
      if (e instanceof OfficialProfileError) throw e;
      throw ctl.signal.aborted ? stopped() : new OfficialProfileError("network");
    }
    if (ctl.signal.aborted) throw stopped();
    return parseOfficialProfile(parseJsonBytes(bytes), id);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onUserAbort);
  }
}

// ---------- 화면용 요약 (웹과 같은 계산) ----------

export interface QuestRow {
  en: string;
  ko: string;
  reason: string;
}

export interface ProfileView {
  /** 화면 표시용 닉네임 (textContent로만 넣는다) */
  name: string;
  rankLabel: string;
  rows: XpRow[];
  /** 이름을 확인할 수 없는 경험치 기록 수 */
  unknown: number;
  frames: number;
  weapons: number;
  missions: MissionSummary;
  quests: QuestRow[];
  fetchedAt: Date;
}

const OFFICIAL_KO = new Map((officialQuests as { en: string; ko: string }[]).map((q) => [q.en, q.ko]));
const allQuests = (list: QuestEntry[]): QuestEntry[] => list.flatMap((q) => [q, ...allQuests(q.sides ?? [])]);
const ORDERED = allQuests([...ARCS.flatMap((a) => a.quests), ...FREE_SIDES]);

/** 퀘스트 한국어 이름: 퀘스트 순서 화면의 이름 → 공식 한국어 이름 → 영어 이름 */
export function questKo(en: string): string {
  return ORDERED.find((q) => q.en === en)?.ko ?? OFFICIAL_KO.get(en) ?? en;
}

/** 완료 추정 퀘스트 (웹과 같은 suggestQuests), 퀘스트 순서대로 */
export function questRows(p: Pick<ParsedProfile, "challenges" | "unlockedOperator" | "syndicates">): QuestRow[] {
  const order = (s: QuestSuggestion) => {
    const i = ORDERED.findIndex((q) => q.en === s.quest);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  return suggestQuests(p)
    .sort((a, b) => order(a) - order(b))
    .map((s) => ({ en: s.quest, ko: questKo(s.quest), reason: s.reason }));
}

export function toView(p: ParsedProfile, fetchedAt = new Date()): ProfileView {
  const all = xpRows(p.xp);
  const rows = all.filter((r) => r.item);
  return {
    name: p.displayName,
    rankLabel: rankLabel(p.masteryRank),
    rows,
    unknown: all.length - rows.length,
    frames: rows.filter((r) => r.item!.c === "frame").length,
    weapons: rows.filter((r) => r.item!.c !== "frame").length,
    missions: summarizeMissions(p.missions),
    quests: questRows(p),
    fetchedAt,
  };
}

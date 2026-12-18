// '내 진행도': 워프레임 공개 프로필 읽기.
// - WFCD 커뮤니티 API(api.warframestat.us) 응답과 공식 DE 원본 JSON을 같은 모양으로 바꾼다.
// - 사용자가 버튼을 눌렀을 때 한 번만 요청한다. 자동 재시도·반복 조회는 하지 않는다.
// - 계정 ID, 닉네임, 원본 응답은 여기서 저장하지 않는다 (화면에 잠깐 보여 줄 뿐).

export const PLAYER_ID_RE = /^[0-9a-fA-F]{24}$/;
export const WFCD_DOCS = "https://docs.warframestat.us/";
export const OFFICIAL_LOGIN = "https://www.warframe.com/ko/login";
/** 붙여 넣는 JSON 최대 길이 (글자 수). 보통 공개 프로필은 수백 KB 정도예요. */
export const MAX_JSON_CHARS = 5_000_000;
export const FETCH_TIMEOUT_MS = 15_000;

/** 앞뒤 공백만 지운다. 길이를 자르거나 고치지 않는다. */
export const cleanId = (raw: string) => raw.trim();
export const isValidPlayerId = (raw: string) => PLAYER_ID_RE.test(cleanId(raw));

/**
 * WFCD 주소. WFCD 앞단(Cloudflare)은 404 응답도 2분(max-age=120) 동안 저장해 둘 수 있다.
 * 같은 계정에서 404가 난 뒤 사용자가 '다시 조회'를 직접 눌렀을 때만 nonce(시각)를 붙인다.
 * 다만 저장되지 않은 새 요청에서도 404가 날 수 있어서, 이것만으로 해결되지는 않는다.
 */
export const wfcdProfileUrl = (id: string, nonce?: number) =>
  `https://api.warframestat.us/profile/${encodeURIComponent(id.toLowerCase())}?language=en${nonce ? `&_=${nonce}` : ""}`;
export const officialProfileUrl = (id: string) =>
  `https://api.warframe.com/cdn/getProfileViewingData.php?playerId=${encodeURIComponent(id.toLowerCase())}`;

export type ProfileErrorCode =
  | "empty-id"
  | "bad-id"
  | "no-consent"
  | "not-found"
  | "rate-limit"
  | "server"
  | "http"
  | "network"
  | "timeout"
  | "aborted"
  | "bad-response"
  | "mismatch"
  | "empty-json"
  | "bad-json"
  | "too-big"
  | "no-results"
  | "official-error"
  | "json-viewer"
  | "no-name"
  | "storage";

export class ProfileError extends Error {
  readonly code: ProfileErrorCode;
  readonly status?: number;
  constructor(code: ProfileErrorCode, status?: number) {
    super(code);
    this.code = code;
    this.status = status;
    this.name = "ProfileError";
  }
}

/** 오류를 뉴비도 이해할 수 있는 말로. */
export function errorMessage(code: ProfileErrorCode, status?: number): string {
  switch (code) {
    case "empty-id":
      return "워프레임 계정 ID를 입력해 주세요.";
    case "bad-id":
      return "계정 ID는 숫자와 영문 a~f로 된 24자리예요. 빠진 글자나 공백이 없는지 확인해 주세요.";
    case "no-consent":
      return "조회하려면 먼저 계정 ID를 WFCD에 보내는 데 동의해 주세요.";
    case "not-found":
      return "WFCD에서 프로필을 가져오지 못했어요(404). ID가 맞아도 생길 수 있어요. 아래에서 공식 프로필을 열고 내용을 붙여 넣으면 ID와 진행도를 확인할 수 있어요.";
    case "rate-limit":
      return "요청이 너무 많아 잠시 막혔어요(429). 몇 분 뒤에 다시 해 보거나 아래 '공식 프로필로 확인'을 이용해 주세요.";
    case "server":
      return `커뮤니티 서버에 문제가 생겼어요(${status ?? "500번대"}). 나중에 다시 해 보거나 아래 '공식 프로필로 확인'을 이용해 주세요.`;
    case "http":
      return `조회에 실패했어요(HTTP ${status ?? "오류"}). 아래 '공식 프로필로 확인'을 이용해 주세요.`;
    case "network":
      return "서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요. 광고 차단 프로그램이나 브라우저 보안 설정(CORS)이 막았을 수도 있어요.";
    case "timeout":
      return "15초 동안 응답이 없어서 멈췄어요. 잠시 뒤 다시 해 보거나 아래 '공식 프로필로 확인'을 이용해 주세요.";
    case "aborted":
      return "조회를 취소했어요.";
    case "bad-response":
      return "공개 프로필 내용이 예상과 달라서 읽지 못했어요. 아래 '공식 프로필로 확인'으로 공식 프로필을 붙여 넣어 보세요.";
    case "mismatch":
      return "입력한 계정 ID와 프로필의 계정 ID가 달라요. 다른 계정의 프로필일 수 있으니 저장하지 말고 ID를 다시 확인해 주세요.";
    case "empty-json":
      return "붙여 넣은 내용이 비어 있어요. 공식 프로필 새 탭에서 전체 선택 후 복사해 주세요 (Windows: Ctrl+A → Ctrl+C, Mac: Cmd+A → Cmd+C).";
    case "bad-json":
      return "붙여 넣은 내용을 읽지 못했어요. 일부만 복사됐을 수 있어요. 공식 프로필 새 탭에서 전체를 다시 복사해 주세요 (Windows: Ctrl+A → Ctrl+C, Mac: Cmd+A → Cmd+C).";
    case "too-big":
      return "붙여 넣은 내용이 너무 커요. 공식 프로필 페이지의 내용만 복사해 주세요.";
    case "no-results":
      return "공식 프로필의 Results가 비어 있어요. PC 계정 ID와 크로스 세이브의 주요 계정을 확인해 주세요. 맞다면 잠시 뒤 다시 열어 보세요.";
    case "official-error":
      return "프로필 대신 오류 메시지가 복사됐어요. PC 계정 ID를 확인하고 잠시 뒤 공식 프로필을 다시 열어 주세요.";
    case "json-viewer":
      return "화면에 표시된 항목만 복사됐어요. Firefox에서 ‘원본 데이터(Raw Data)’ 탭을 선택하고 ‘복사(Copy)’를 눌러 주세요.";
    case "no-name":
      return "프로필에 닉네임이 없어서 본인 계정인지 확인할 수 없어요. 공식 프로필을 다시 열어 전체 내용을 복사해 주세요.";
    case "storage":
      return "이 브라우저에서 저장이 막혀 있어서 기록하지 못했어요. 시크릿 모드이거나 사이트 데이터 저장이 꺼져 있는지 확인해 주세요.";
  }
}

export interface ParsedProfile {
  accountId: string;
  displayName: string;
  /** 게임 속 랭크 그대로 (31 이상은 레전더리 랭크) */
  masteryRank: number;
  xp: { path: string; xp: number }[];
  /** 응답에 미션 목록이 없거나 형식이 틀리면 undefined ('기록 없음'과 '0곳'을 구분한다) */
  missions?: { key: string; completes: number; tier: number }[];
  challenges: { name: string; progress: number }[];
  unlockedOperator: boolean;
  /** WFCD 이름 기준 (공식 원본의 Tag도 같은 이름으로 바꿈) */
  syndicates: { name: string; title: number }[];
}

/** 공식 원본 신디케이트 Tag → WFCD 이름 */
export const SYNDICATE_TAGS: Record<string, string> = {
  QuillsSyndicate: "Quills",
  ZarimanSyndicate: "The Holdfasts",
  KahlSyndicate: "Kahl's Garrison",
  EntratiLabSyndicate: "Cavia",
  HexSyndicate: "The Hex",
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const str = (v: unknown): string => (typeof v === "string" ? v : "");

type Mission = NonNullable<ParsedProfile["missions"]>[number];
/** 미션 목록. 배열이 아니면 '알 수 없음'(undefined)으로 둬서 저장된 기록을 0으로 덮어쓰지 않게 한다. */
const missionList = (v: unknown, read: (m: Obj) => Mission | undefined): Mission[] | undefined =>
  Array.isArray(v) ? v.flatMap((m) => (isObj(m) ? (read(m) ?? []) : [])) : undefined;

function mastery(v: unknown): number {
  const n = num(v);
  if (n === undefined || !Number.isInteger(n) || n < 0 || n > 60) throw new ProfileError("bad-response");
  return n;
}

function finish(p: ParsedProfile, expectedId?: string): ParsedProfile {
  if (!PLAYER_ID_RE.test(p.accountId)) throw new ProfileError("bad-response");
  if (!p.displayName.trim()) throw new ProfileError("no-name");
  if (expectedId && p.accountId.toLowerCase() !== cleanId(expectedId).toLowerCase()) throw new ProfileError("mismatch");
  return p;
}

/** WFCD /profile 응답 (필드가 맨 위에 있음) */
function fromWfcd(o: Obj): ParsedProfile {
  const loadout = isObj(o.loadout) ? o.loadout : {};
  return {
    accountId: str(o.accountId),
    displayName: str(o.displayName),
    masteryRank: mastery(o.masteryRank),
    xp: arr(loadout.xpInfo).flatMap((x) =>
      isObj(x) && str(x.uniqueName) && num(x.xp) !== undefined ? [{ path: str(x.uniqueName), xp: num(x.xp)! }] : [],
    ),
    missions: missionList(o.missions, (m) =>
      str(m.nodeKey) ? { key: str(m.nodeKey), completes: num(m.completes) ?? 0, tier: num(m.tier) ?? 0 } : undefined,
    ),
    challenges: arr(o.challengeProgress).flatMap((c) =>
      isObj(c) && str(c.name) && num(c.progress) !== undefined ? [{ name: str(c.name), progress: num(c.progress)! }] : [],
    ),
    unlockedOperator: o.unlockedOperator === true,
    syndicates: arr(o.syndicates).flatMap((s) =>
      isObj(s) && str(s.name) && num(s.title) !== undefined ? [{ name: str(s.name), title: num(s.title)! }] : [],
    ),
  };
}

/** 공식 DE getProfileViewingData 원본 (Results 배열 안에 계정 하나) */
function fromOfficial(o: Obj): ParsedProfile {
  if (!Array.isArray(o.Results)) throw new ProfileError("bad-response");
  const results = o.Results;
  if (results.length === 0) throw new ProfileError("no-results");
  if (results.length !== 1 || !isObj(results[0])) throw new ProfileError("bad-response"); // 여러 계정은 거부
  const r = results[0];
  const id = isObj(r.AccountId) ? str(r.AccountId.$oid) : "";
  const inv = isObj(r.LoadOutInventory) ? r.LoadOutInventory : {};
  return {
    accountId: id,
    displayName: str(r.DisplayName),
    masteryRank: mastery(r.PlayerLevel),
    xp: arr(inv.XPInfo).flatMap((x) => (isObj(x) && str(x.ItemType) && num(x.XP) !== undefined ? [{ path: str(x.ItemType), xp: num(x.XP)! }] : [])),
    missions: missionList(r.Missions, (m) =>
      str(m.Tag) ? { key: str(m.Tag), completes: num(m.Completes) ?? 0, tier: num(m.Tier) ?? 0 } : undefined,
    ),
    challenges: arr(r.ChallengeProgress).flatMap((c) =>
      isObj(c) && str(c.Name) && num(c.Progress) !== undefined ? [{ name: str(c.Name), progress: num(c.Progress)! }] : [],
    ),
    unlockedOperator: r.UnlockedOperator === true,
    syndicates: arr(r.Affiliations).flatMap((s) => {
      if (!isObj(s) || !str(s.Tag) || num(s.Title) === undefined) return [];
      return [{ name: SYNDICATE_TAGS[str(s.Tag)] ?? str(s.Tag), title: num(s.Title)! }];
    }),
  };
}

/** 이미 JSON.parse 한 값을 읽는다. expectedId가 있으면 계정이 같은지 확인한다. */
export function parseProfile(json: unknown, expectedId?: string): ParsedProfile {
  if (!isObj(json)) throw new ProfileError("bad-response");
  if ("Results" in json) return finish(fromOfficial(json), expectedId);
  if (typeof json.accountId === "string") return finish(fromWfcd(json), expectedId);
  // 혹시 { profile: {...} } 로 감싸서 올 때
  if (isObj(json.profile) && typeof json.profile.accountId === "string") return finish(fromWfcd(json.profile), expectedId);
  // 프로필 대신 오류 내용 ({"error": ...}, {"Error": ...}, {"message": ...} 등)
  if (["error", "Error", "message", "Message", "code"].some((k) => k in json)) throw new ProfileError("official-error");
  throw new ProfileError("bad-response");
}

/** 브라우저 메뉴 글자로 볼 수 있는 앞뒤 군더더기 최대 길이 */
const MAX_JUNK = 2000;

/**
 * Firefox JSON 트리 화면에서 전체 복사하면 구조가 사라진 '이름<탭>값' 표가 들어온다.
 * 이런 내용은 원래 JSON으로 되돌릴 수 없으니 따로 알려 준다.
 */
export function looksLikeJsonViewerTable(t: string): boolean {
  if (t.includes('"Results"') || t.includes('"accountId"')) return false;
  const lines = t.split(/\r?\n/).map((l) => l.trim());
  const keyLines = lines.filter((l) => /^(Results|AccountId|DisplayName|PlayerLevel|LoadOutInventory|Missions|\$oid)(\t|$)/.test(l)).length;
  return keyLines >= 2 && t.includes("\t");
}

/**
 * 붙여 넣은 글자에서 JSON 하나를 읽는다. eval 없이 JSON.parse만 쓴다.
 * 1) 그대로 읽기  2) 브라우저 메뉴 글자('Pretty-print', 'JSON 원본 데이터 헤더' 등)가 앞뒤에만 붙어 있으면
 * 첫 '{' 부터 마지막 '}' 까지를 한 덩어리로 읽기. 앞뒤 군더더기에 괄호·따옴표가 있거나, 덩어리가
 * JSON 하나가 아니면(잘린 JSON, 객체 여러 개) 고치거나 일부만 고르지 않고 거부한다.
 */
export function parseLoose(text: string): unknown {
  const t = text.replace(/^\uFEFF/, "").trim();
  try {
    return JSON.parse(t);
  } catch {
    /* 아래에서 군더더기를 떼고 다시 */
  }
  if (looksLikeJsonViewerTable(t)) throw new ProfileError("json-viewer");
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new ProfileError("bad-json");
  const junk = t.slice(0, a) + t.slice(b + 1);
  if (junk.length > MAX_JUNK || /[[\]{}"]/.test(junk)) throw new ProfileError("bad-json");
  try {
    return JSON.parse(t.slice(a, b + 1));
  } catch {
    throw new ProfileError("bad-json");
  }
}

/** 붙여 넣은 글자를 읽는다 (브라우저 안에서만). */
export function parseProfileText(text: string, expectedId?: string): ParsedProfile {
  if (text.length > MAX_JSON_CHARS) throw new ProfileError("too-big");
  if (!text.replace(/^\uFEFF/, "").trim()) throw new ProfileError("empty-json");
  return parseProfile(parseLoose(text), expectedId);
}

export interface FetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  /** 사용자가 '다시 조회'를 눌렀을 때만: 저장된 실패 응답을 건너뛰는 값 (보통 Date.now()) */
  bypassCache?: number;
  fetchImpl?: typeof fetch;
}

/**
 * WFCD API에서 공개 프로필을 한 번 가져온다. 실패해도 다시 시도하지 않는다.
 * 계정 ID는 콘솔이나 주소창에 남기지 않는다.
 */
export async function fetchProfile(rawId: string, opts: FetchOptions = {}): Promise<ParsedProfile> {
  const id = cleanId(rawId);
  if (!id) throw new ProfileError("empty-id");
  if (!PLAYER_ID_RE.test(id)) throw new ProfileError("bad-id");

  const ctl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl.abort();
  }, opts.timeoutMs ?? FETCH_TIMEOUT_MS);
  const onAbort = () => ctl.abort();
  // 이미 취소된 요청은 보내지 않는다
  if (opts.signal?.aborted) {
    clearTimeout(timer);
    throw new ProfileError("aborted");
  }
  opts.signal?.addEventListener("abort", onAbort);

  try {
    let res: Response;
    try {
      res = await (opts.fetchImpl ?? fetch)(wfcdProfileUrl(id, opts.bypassCache), {
        method: "GET",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
        redirect: "error",
        signal: ctl.signal,
        headers: { Accept: "application/json" },
      });
    } catch {
      throw new ProfileError(timedOut ? "timeout" : ctl.signal.aborted ? "aborted" : "network");
    }
    if (res.status === 404) throw new ProfileError("not-found", 404);
    if (res.status === 429) throw new ProfileError("rate-limit", 429);
    if (res.status >= 500) throw new ProfileError("server", res.status);
    if (!res.ok) throw new ProfileError("http", res.status);
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new ProfileError(timedOut ? "timeout" : ctl.signal.aborted ? "aborted" : "bad-response");
    }
    // 응답을 읽는 동안 취소·시간 초과됐다면 결과를 쓰지 않는다
    if (ctl.signal.aborted) throw new ProfileError(timedOut ? "timeout" : "aborted");
    // WFCD가 200 본문에 오류를 담아 보낼 때: {"error":"No Result","code":404}, {"error":"Too Many Requests","code":429}
    if (isObj(json) && typeof json.error === "string" && !("accountId" in json)) {
      const c = num(json.code);
      throw new ProfileError(c === 404 ? "not-found" : c === 429 ? "rate-limit" : "bad-response", c);
    }
    return parseProfile(json, id);
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener("abort", onAbort);
  }
}

// ---- 미션과 교차점 ----

/** 교차점 이름 → 도착 행성 */
export const JUNCTIONS: Record<string, string> = {
  EarthToVenusJunction: "금성",
  VenusToMercuryJunction: "수성",
  EarthToMarsJunction: "화성",
  MarsToPhobosJunction: "포보스",
  MarsToCeresJunction: "세레스",
  CeresToJupiterJunction: "목성",
  JupiterToEuropaJunction: "유로파",
  JupiterToSaturnJunction: "토성",
  SaturnToUranusJunction: "천왕성",
  UranusToNeptuneJunction: "해왕성",
  NeptuneToPlutoJunction: "명왕성",
  PlutoToErisJunction: "에리스",
  ErisToSednaJunction: "세드나",
  PlutoToSednaJunction: "세드나", // 예전 버전 이름
};
/** 화면에 보여 줄 행성 순서 */
export const JUNCTION_ORDER = ["금성", "수성", "화성", "포보스", "세레스", "목성", "유로파", "토성", "천왕성", "해왕성", "명왕성", "에리스", "세드나"];

export interface MissionSummary {
  /** 완료 기록이 있는 노드 수 (강철의 길 기록과 겹쳐도 한 번만 셈) */
  completed: number;
  /** 강철의 길(tier 1) 완료 기록이 있는 노드 수 */
  steelPath: number;
  /** 통과한 교차점의 도착 행성 (중복 제외, 지도 순서) */
  junctions: string[];
}

export function summarizeMissions(missions: NonNullable<ParsedProfile["missions"]>): MissionSummary {
  const all = new Set<string>();
  const steel = new Set<string>();
  const planets = new Set<string>();
  for (const m of missions) {
    if (!(m.completes >= 1)) continue;
    all.add(m.key);
    if (m.tier === 1) steel.add(m.key);
    const planet = JUNCTIONS[m.key];
    if (planet) planets.add(planet);
  }
  return { completed: all.size, steelPath: steel.size, junctions: JUNCTION_ORDER.filter((p) => planets.has(p)) };
}

// ---- 랭크 ----

/** 0~30은 MR, 31부터는 레전더리 랭크(LR 1, LR 2, ...) */
export function rankLabel(rank: number): string {
  return rank > 30 ? `LR ${rank - 30}` : `MR ${rank}`;
}
/** 무기 추천 계산에는 MR 30까지만 쓴다. */
export const mrForWeapons = (rank: number) => Math.max(0, Math.min(30, Math.floor(rank)));

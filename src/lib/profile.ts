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
 * WFCD 주소. WFCD 앞단(Cloudflare)은 404 응답도 2분(max-age=120) 동안 저장해 두기 때문에,
 * 한 번 실패한 뒤 바로 같은 주소로 다시 물으면 공식 서버에 다시 묻지 않고 같은 404를 돌려준다.
 * 사용자가 '다시 조회'를 직접 눌렀을 때만 nonce(시각)를 붙여 저장된 실패 응답을 건너뛴다.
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
      return "커뮤니티 서버(WFCD)가 공식 서버에서 프로필을 받아 오지 못했어요(404). ID가 맞아도 자주 생기는 일이에요. 아래 '공식 프로필 열기'로 내 닉네임이 보이면 ID는 맞는 거예요. 그 내용을 복사해 붙여 넣으면 바로 불러올 수 있어요.";
    case "rate-limit":
      return "요청이 너무 많아 잠시 막혔어요(429). 몇 분 뒤에 다시 해 보거나 'JSON으로 직접 불러오기'를 이용해 주세요.";
    case "server":
      return `커뮤니티 서버에 문제가 생겼어요(${status ?? "500번대"}). 나중에 다시 해 보거나 'JSON으로 직접 불러오기'를 이용해 주세요.`;
    case "http":
      return `조회에 실패했어요(HTTP ${status ?? "오류"}). 'JSON으로 직접 불러오기'를 이용해 주세요.`;
    case "network":
      return "서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요. 광고 차단 프로그램이나 브라우저 보안 설정(CORS)이 막았을 수도 있어요.";
    case "timeout":
      return "15초 동안 응답이 없어서 멈췄어요. 잠시 뒤 다시 해 보거나 'JSON으로 직접 불러오기'를 이용해 주세요.";
    case "aborted":
      return "조회를 취소했어요.";
    case "bad-response":
      return "공개 프로필 내용이 예상과 달라서 읽지 못했어요. 'JSON으로 직접 불러오기'로 공식 프로필을 붙여 넣어 보세요.";
    case "mismatch":
      return "입력한 계정 ID와 불러온 프로필의 계정이 달라요. ID를 다시 확인해 주세요.";
    case "empty-json":
      return "붙여 넣은 내용이 비어 있어요. 공식 프로필 페이지에서 전체 선택(Ctrl+A) 후 복사(Ctrl+C)해 주세요.";
    case "bad-json":
      return "붙여 넣은 내용을 읽지 못했어요. 일부만 복사됐을 수 있어요. 공식 프로필 페이지에서 Ctrl+A로 전체 선택한 뒤 다시 복사해 주세요.";
    case "too-big":
      return "붙여 넣은 내용이 너무 커요. 공식 프로필 페이지의 내용만 복사해 주세요.";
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
  missions: { key: string; completes: number; tier: number }[];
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

function mastery(v: unknown): number {
  const n = num(v);
  if (n === undefined || !Number.isInteger(n) || n < 0 || n > 60) throw new ProfileError("bad-response");
  return n;
}

function finish(p: ParsedProfile, expectedId?: string): ParsedProfile {
  if (!PLAYER_ID_RE.test(p.accountId)) throw new ProfileError("bad-response");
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
    missions: arr(o.missions).flatMap((m) =>
      isObj(m) && str(m.nodeKey) ? [{ key: str(m.nodeKey), completes: num(m.completes) ?? 0, tier: num(m.tier) ?? 0 }] : [],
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
  const results = arr(o.Results);
  if (results.length !== 1 || !isObj(results[0])) throw new ProfileError("bad-response");
  const r = results[0];
  const id = isObj(r.AccountId) ? str(r.AccountId.$oid) : "";
  const inv = isObj(r.LoadOutInventory) ? r.LoadOutInventory : {};
  return {
    accountId: id,
    displayName: str(r.DisplayName),
    masteryRank: mastery(r.PlayerLevel),
    xp: arr(inv.XPInfo).flatMap((x) => (isObj(x) && str(x.ItemType) && num(x.XP) !== undefined ? [{ path: str(x.ItemType), xp: num(x.XP)! }] : [])),
    missions: arr(r.Missions).flatMap((m) =>
      isObj(m) && str(m.Tag) ? [{ key: str(m.Tag), completes: num(m.Completes) ?? 0, tier: num(m.Tier) ?? 0 }] : [],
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
  throw new ProfileError("bad-response");
}

/**
 * 브라우저의 JSON 보기 화면에서 Ctrl+A로 복사하면 앞뒤에 'Pretty-print' 체크박스 글자나
 * 'JSON / 원본 데이터 / 헤더' 같은 탭 이름이 섞여 들어온다. 그대로 읽어 보고, 안 되면
 * 첫 '{' 부터 마지막 '}' 까지만 다시 읽어 본다.
 */
function parseLoose(t: string): unknown {
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) {
      try {
        return JSON.parse(t.slice(a, b + 1));
      } catch {
        /* 아래에서 오류 */
      }
    }
    throw new ProfileError("bad-json");
  }
}

/** 붙여 넣은 글자를 읽는다 (브라우저 안에서만). */
export function parseProfileText(text: string, expectedId?: string): ParsedProfile {
  if (text.length > MAX_JSON_CHARS) throw new ProfileError("too-big");
  const t = text.trim();
  if (!t) throw new ProfileError("empty-json");
  return parseProfile(parseLoose(t), expectedId);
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
  if (opts.signal?.aborted) ctl.abort();
  opts.signal?.addEventListener("abort", onAbort);

  try {
    let res: Response;
    try {
      res = await (opts.fetchImpl ?? fetch)(wfcdProfileUrl(id, opts.bypassCache), {
        method: "GET",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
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
    // WFCD는 가끔 200 대신 본문에 오류를 담아 보낸다: {"error":"No Result","code":404}
    if (isObj(json) && typeof json.error === "string" && !("accountId" in json)) {
      throw new ProfileError(json.code === 404 ? "not-found" : "bad-response", num(json.code));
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

export function summarizeMissions(missions: ParsedProfile["missions"]): MissionSummary {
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

// 내 진행도: 계정 ID 검증, 두 응답 형식 파싱, 조회 오류 처리, 미션 요약, 저장/삭제와 기존 기록 보존.
// 모든 계정 데이터는 가상의 값이에요.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  errorMessage,
  fetchProfile,
  isValidPlayerId,
  MAX_JSON_CHARS,
  mrForWeapons,
  parseProfile,
  officialProfileUrl,
  parseLoose,
  parseProfileText,
  ProfileError,
  rankLabel,
  summarizeMissions,
  wfcdProfileUrl,
  type ProfileErrorCode,
} from "../src/lib/profile";
import {
  clearProfile,
  countDone,
  getManualMr,
  getMr,
  getProfile,
  isDone,
  PROFILE_KEY,
  saveProfile,
  setDone,
  setMr,
} from "../src/lib/progress";

const ID = "5f0a1b2c3d4e5f60718293a4";
const OTHER = "aaaaaaaaaaaaaaaaaaaaaaaa";

const wfcd = (over: Record<string, unknown> = {}) => ({
  accountId: ID,
  displayName: "가상텐노<script>",
  masteryRank: 33,
  loadout: {
    xpInfo: [
      { uniqueName: "/Lotus/Weapons/Tenno/Rifle/Rifle", xp: 450000 },
      { uniqueName: "/Lotus/Powersuits/AntiMatter/Anti", xp: 900000 },
    ],
  },
  missions: [
    { nodeKey: "EarthToVenusJunction", completes: 3 },
    { nodeKey: "EarthToVenusJunction", completes: 1, tier: 1 },
    { nodeKey: "SolNode1", completes: 2 },
  ],
  challengeProgress: [{ name: "TheWarWithin", progress: 1 }],
  unlockedOperator: true,
  syndicates: [{ name: "Cavia", title: 2, standing: 10000 }],
  ...over,
});

const official = (over: Record<string, unknown> = {}) => ({
  Results: [
    {
      AccountId: { $oid: ID },
      DisplayName: "가상텐노<script>",
      PlayerLevel: 33,
      LoadOutInventory: {
        XPInfo: [
          { ItemType: "/Lotus/Weapons/Tenno/Rifle/Rifle", XP: 450000 },
          { ItemType: "/Lotus/Powersuits/AntiMatter/Anti", XP: 900000 },
        ],
      },
      Missions: [
        { Tag: "EarthToVenusJunction", Completes: 3 },
        { Tag: "EarthToVenusJunction", Completes: 1, Tier: 1 },
        { Tag: "SolNode1", Completes: 2 },
      ],
      ChallengeProgress: [{ Name: "TheWarWithin", Progress: 1 }],
      UnlockedOperator: true,
      Affiliations: [{ Tag: "EntratiLabSyndicate", Title: 2, Standing: 10000 }],
      GuildName: "비밀 클랜",
      ...over,
    },
  ],
  TechProjects: [],
});

describe("계정 ID 검증", () => {
  it("24자리 16진수만 통과 (대문자, 앞뒤 공백 허용)", () => {
    expect(isValidPlayerId(ID)).toBe(true);
    expect(isValidPlayerId(ID.toUpperCase())).toBe(true);
    expect(isValidPlayerId(`  ${ID}\n`)).toBe(true);
    expect(isValidPlayerId("")).toBe(false);
    expect(isValidPlayerId(ID.slice(1))).toBe(false);
    expect(isValidPlayerId(`${ID}0`)).toBe(false); // 자르지 않고 거부
    expect(isValidPlayerId("5f0a1b2c3d4e5f60718293ag")).toBe(false);
    expect(isValidPlayerId("닉네임텐노")).toBe(false);
    expect(isValidPlayerId("5f0a1b2c 3d4e5f60718293a4")).toBe(false);
  });
});

describe("응답 파싱", () => {
  it("WFCD 응답과 공식 DE 원본이 같은 결과", () => {
    const a = parseProfile(wfcd(), ID);
    const b = parseProfile(official(), ID);
    expect(a).toEqual(b);
    expect(a.masteryRank).toBe(33);
    expect(a.xp).toHaveLength(2);
    expect(a.syndicates).toEqual([{ name: "Cavia", title: 2 }]);
    expect(JSON.stringify(b)).not.toContain("비밀 클랜"); // 길드 정보는 읽지 않음
  });

  it("{ profile: {...} } 로 감싼 WFCD 응답도 읽는다", () => {
    expect(parseProfile({ profile: wfcd() }, ID).accountId).toBe(ID);
  });

  it("요청한 계정과 다르면 거부 (대소문자는 무시)", () => {
    expect(() => parseProfile(wfcd(), OTHER)).toThrow(expect.objectContaining({ code: "mismatch" }));
    expect(parseProfile(wfcd(), ID.toUpperCase()).accountId).toBe(ID);
  });

  it("빈 JSON, 잘린 JSON, 잘못된 숫자, 여러 계정은 거부", () => {
    const code = (f: () => unknown) => {
      try {
        f();
      } catch (e) {
        return (e as ProfileError).code;
      }
      return "ok";
    };
    expect(code(() => parseProfileText("   "))).toBe("empty-json");
    expect(code(() => parseProfileText(JSON.stringify(wfcd()).slice(0, 80)))).toBe("bad-json");
    expect(code(() => parseProfileText("{}"))).toBe("bad-response");
    expect(code(() => parseProfileText("[]"))).toBe("bad-response");
    expect(code(() => parseProfile(wfcd({ masteryRank: "12" })))).toBe("bad-response");
    expect(code(() => parseProfile(wfcd({ masteryRank: -1 })))).toBe("bad-response");
    expect(code(() => parseProfile(wfcd({ masteryRank: 3.5 })))).toBe("bad-response");
    expect(code(() => parseProfile(official({ PlayerLevel: null })))).toBe("bad-response");
    const two = official();
    two.Results.push(two.Results[0]);
    expect(code(() => parseProfile(two))).toBe("bad-response");
    expect(code(() => parseProfile({ Results: [] }))).toBe("no-results"); // 빈 Results는 따로 안내
    expect(code(() => parseProfile(wfcd({ accountId: "not-an-id" })))).toBe("bad-response");
    expect(code(() => parseProfileText(" ".repeat(MAX_JSON_CHARS + 1)))).toBe("too-big");
  });

  it("목록 안의 잘못된 항목은 건너뛰고 화면이 깨지지 않게 한다", () => {
    const p = parseProfile(
      wfcd({
        loadout: { xpInfo: [null, { uniqueName: "/x", xp: "1" }, { uniqueName: "/y", xp: Infinity }, { uniqueName: "/z", xp: 5 }] },
        missions: "oops",
        challengeProgress: [{ name: 1 }],
        syndicates: [{ name: "Cavia" }],
      }),
    );
    expect(p.xp).toEqual([{ path: "/z", xp: 5 }]);
    expect(p.missions).toBeUndefined(); // 형식이 틀리면 '0곳'이 아니라 '알 수 없음'
    expect(p.challenges).toEqual([]);
    expect(p.syndicates).toEqual([]);
  });

  it("미션 목록이 빠진 응답은 '0곳'이 아니라 '알 수 없음'으로 읽어 저장된 기록을 지키게 한다", () => {
    const { Missions: _drop, ...rest } = official().Results[0];
    expect(parseProfile({ Results: [rest] }, ID).missions).toBeUndefined();
    expect(parseProfile(wfcd({ missions: undefined }), ID).missions).toBeUndefined();
    // 빈 배열은 진짜로 기록이 없는 것
    expect(parseProfile(official({ Missions: [] }), ID).missions).toEqual([]);
  });

  it("브라우저 JSON 화면에서 복사할 때 섞이는 글자(Pretty-print 등)는 무시한다", () => {
    const body = JSON.stringify(official());
    expect(parseProfileText(`Pretty-print\n${body}`, ID).accountId).toBe(ID);
    expect(parseProfileText(`JSON\t원본 데이터\t헤더\n저장\t복사\n${body}\n`, ID).accountId).toBe(ID);
    expect(() => parseProfileText(`Pretty-print\n${body.slice(0, 200)}`)).toThrow(expect.objectContaining({ code: "bad-json" }));
  });

  it("ID 없이 붙여 넣은 공식 JSON도 읽는다", () => {
    expect(parseProfileText(JSON.stringify(official())).accountId).toBe(ID);
  });
});

describe("조회 (fetch)", () => {
  const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

  it("잘못된 ID는 요청하지 않는다", async () => {
    const f = vi.fn();
    await expect(fetchProfile("", { fetchImpl: f })).rejects.toMatchObject({ code: "empty-id" });
    await expect(fetchProfile("abc", { fetchImpl: f })).rejects.toMatchObject({ code: "bad-id" });
    await expect(fetchProfile(`${ID}ff`, { fetchImpl: f })).rejects.toMatchObject({ code: "bad-id" });
    expect(f).not.toHaveBeenCalled();
  });

  it("안전한 요청 옵션으로 한 번만 부른다", async () => {
    const f = vi.fn(async () => res(200, wfcd()));
    const p = await fetchProfile(` ${ID.toUpperCase()} `, { fetchImpl: f as unknown as typeof fetch });
    expect(p.masteryRank).toBe(33);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(wfcdProfileUrl(ID));
    expect(url).toBe(`https://api.warframestat.us/profile/${ID}?language=en`);
    expect(init).toMatchObject({ method: "GET", credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "error" });
    expect(init.headers).toMatchObject({ Accept: "application/json" });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("사용자가 다시 조회를 누를 때만 저장된 실패 응답을 건너뛰는 주소를 쓴다", async () => {
    const f = vi.fn(async () => res(200, wfcd()));
    await fetchProfile(ID, { fetchImpl: f as unknown as typeof fetch, bypassCache: 1234 });
    expect(f).toHaveBeenCalledTimes(1);
    expect((f.mock.calls[0] as unknown as [string])[0]).toBe(`https://api.warframestat.us/profile/${ID}?language=en&_=1234`);
    expect(wfcdProfileUrl(ID)).not.toContain("&_=");
  });

  it.each<[number, ProfileErrorCode]>([
    [404, "not-found"],
    [429, "rate-limit"],
    [500, "server"],
    [503, "server"],
    [403, "http"],
  ])("HTTP %i → %s, 자동 재시도 없음", async (status, code) => {
    const f = vi.fn(async () => res(status, { error: "x" }));
    await expect(fetchProfile(ID, { fetchImpl: f as unknown as typeof fetch })).rejects.toMatchObject({ code, status });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("네트워크/CORS 실패, 다른 계정 응답, 이상한 응답", async () => {
    const net = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(fetchProfile(ID, { fetchImpl: net as unknown as typeof fetch })).rejects.toMatchObject({ code: "network" });
    expect(net).toHaveBeenCalledTimes(1);
    const other = vi.fn(async () => res(200, wfcd({ accountId: OTHER })));
    await expect(fetchProfile(ID, { fetchImpl: other as unknown as typeof fetch })).rejects.toMatchObject({ code: "mismatch" });
    const weird = vi.fn(async () => new Response("<html>", { status: 200 }));
    await expect(fetchProfile(ID, { fetchImpl: weird as unknown as typeof fetch })).rejects.toMatchObject({ code: "bad-response" });
    const noResult = vi.fn(async () => res(200, { error: "No Result", code: 404 }));
    await expect(fetchProfile(ID, { fetchImpl: noResult as unknown as typeof fetch })).rejects.toMatchObject({ code: "not-found" });
  });

  const hang = (_url: string, init: RequestInit) =>
    new Promise<Response>((_, reject) => init.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));

  it("시간 초과와 취소를 구분한다", async () => {
    await expect(fetchProfile(ID, { fetchImpl: hang as unknown as typeof fetch, timeoutMs: 10 })).rejects.toMatchObject({ code: "timeout" });
    const ctl = new AbortController();
    const p = fetchProfile(ID, { fetchImpl: hang as unknown as typeof fetch, signal: ctl.signal });
    ctl.abort();
    await expect(p).rejects.toMatchObject({ code: "aborted" });
  });

  it("모든 오류에 한국어 안내가 있고, 404는 계정이 없다고 단정하지 않는다", () => {
    const codes: ProfileErrorCode[] = ["empty-id", "bad-id", "no-consent", "not-found", "rate-limit", "server", "http", "network", "timeout", "aborted", "bad-response", "mismatch", "empty-json", "bad-json", "too-big", "storage"];
    for (const c of codes) expect(errorMessage(c), c).toMatch(/[가-힣]/);
    expect(errorMessage("not-found")).toContain("ID가 맞아도");
    expect(errorMessage("not-found")).toContain("붙여 넣으면");
    expect(errorMessage("network")).toContain("CORS");
  });
});

describe("미션 요약", () => {
  it("완료 기록만, 노드 중복 제거, 강철의 길 구분, 전체 수를 부풀리지 않음", () => {
    const s = summarizeMissions([
      { key: "A", completes: 1, tier: 0 },
      { key: "A", completes: 4, tier: 1 },
      { key: "B", completes: 0, tier: 0 },
      { key: "C", completes: 2, tier: 1 },
      { key: "C", completes: 2, tier: 1 },
      { key: "D", completes: 1, tier: 0 },
    ]);
    expect(s).toEqual({ completed: 3, steelPath: 2, junctions: [] });
  });

  it("교차점은 도착 행성으로 바꾸고 중복 제거, 옛 세드나 교차점도 처리", () => {
    const s = summarizeMissions(
      ["ErisToSednaJunction", "PlutoToSednaJunction", "EarthToVenusJunction", "EarthToMarsJunction", "VenusToMercuryJunction", "MarsToPhobosJunction"].map((key) => ({
        key,
        completes: 1,
        tier: 0,
      })),
    );
    expect(s.junctions).toEqual(["금성", "수성", "화성", "포보스", "세드나"]);
    expect(summarizeMissions([{ key: "PlutoToSednaJunction", completes: 1, tier: 0 }]).junctions).toEqual(["세드나"]);
    expect(summarizeMissions([{ key: "EarthToVenusJunction", completes: 0, tier: 0 }]).junctions).toEqual([]);
  });
});

describe("랭크 표시", () => {
  it("MR 0~30, 31부터 LR", () => {
    expect(rankLabel(0)).toBe("MR 0");
    expect(rankLabel(30)).toBe("MR 30");
    expect(rankLabel(31)).toBe("LR 1");
    expect(rankLabel(33)).toBe("LR 3");
    expect(mrForWeapons(33)).toBe(30);
    expect(mrForWeapons(12)).toBe(12);
  });
});

// ---- 저장 ----

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? this.m.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}
let store: MemStorage;
beforeEach(() => {
  store = new MemStorage();
  vi.stubGlobal("localStorage", store);
});
afterEach(() => vi.unstubAllGlobals());

describe("저장과 기존 진행도 보호", () => {
  it("1~3. 직접 MR 5 → 불러온 MR 12 적용 → 삭제하면 5 → 직접 8로 바꾸면 직접 값 우선", () => {
    setMr(5);
    expect(getMr()).toBe(5);
    saveProfile({ rank: { value: 12, apply: true } });
    expect(getMr()).toBe(12);
    expect(getManualMr()).toBe(5);
    clearProfile();
    expect(getMr()).toBe(5);
    saveProfile({ rank: { value: 12, apply: true } });
    setMr(8);
    expect(getMr()).toBe(8);
    expect(getProfile()!.rank).toBe(12); // 실제 랭크는 그대로 보존
  });

  it("LR은 그대로 저장하고 무기 추천에는 30까지만", () => {
    saveProfile({ rank: { value: 33, apply: true } });
    expect(getProfile()!.rank).toBe(33);
    expect(getMr()).toBe(30);
  });

  it("무기 추천 적용을 끄면 직접 고른 랭크를 쓴다", () => {
    setMr(4);
    saveProfile({ rank: { value: 20, apply: false } });
    expect(getMr()).toBe(4);
  });

  it("4~6, 10. 기존 완료 유지, 확인한 퀘스트만 추가, 다시 해제 가능, 삭제해도 직접 기록 유지", () => {
    setDone("q:manual", true);
    saveProfile({ quests: ["q:imported", "q:imported2"] });
    expect(isDone("q:manual")).toBe(true);
    expect(isDone("q:imported")).toBe(true);
    expect(countDone(["q:manual", "q:imported", "q:imported2", "q:none"])).toBe(3);
    setDone("q:imported2", false); // 퀘스트 화면에서 해제
    expect(isDone("q:imported2")).toBe(false);
    expect(getProfile()!.quests).toEqual(["q:imported"]);
    clearProfile();
    expect(isDone("q:imported")).toBe(false);
    expect(isDone("q:manual")).toBe(true);
    expect(store.getItem("wfng-progress-v1")).toContain("q:manual");
  });

  it("7. 일부 항목만 다시 저장하면 고르지 않은 기존 기록은 그대로", () => {
    saveProfile({ rank: { value: 10, apply: true }, xp: [{ u: "/a", xp: 5 }], missions: { completed: 9, steelPath: 1, junctions: ["금성"] }, quests: ["q:1"] }, 1000);
    saveProfile({ rank: { value: 11, apply: true }, quests: ["q:2"] }, 2000);
    const p = getProfile()!;
    expect(p.rank).toBe(11);
    expect(p.xp).toEqual([{ u: "/a", xp: 5 }]);
    expect(p.missions!.completed).toBe(9);
    expect(p.quests).toEqual(["q:1", "q:2"]);
    expect(p.savedAt).toBe(2000);
  });

  it("개인정보(계정 ID, 닉네임, 원본)는 저장하지 않는다", () => {
    const parsed = parseProfile(official(), ID);
    const sum = summarizeMissions(parsed.missions!);
    saveProfile({ rank: { value: parsed.masteryRank, apply: true }, xp: parsed.xp.map((x) => ({ u: x.path, xp: x.xp })), missions: sum, quests: ["q:x"] });
    const all = [...store.m.values()].join("\n");
    expect(all).not.toContain(ID);
    expect(all).not.toContain("가상텐노");
    expect(all).not.toContain("비밀 클랜");
    expect(all).not.toContain("Results");
    expect([...store.m.keys()]).toEqual([PROFILE_KEY]);
    expect(Object.keys(JSON.parse(store.getItem(PROFILE_KEY)!)).sort()).toEqual(["applyRank", "missions", "quests", "rank", "savedAt", "v", "xp"]);
  });

  it("망가진 저장값은 무시한다", () => {
    store.setItem(PROFILE_KEY, "{oops");
    expect(getProfile()).toBeNull();
    store.setItem(PROFILE_KEY, JSON.stringify({ v: 1, savedAt: 1, rank: "x", xp: [{ u: 1 }], quests: [1, "q:a"] }));
    expect(getProfile()).toEqual({ v: 1, savedAt: 1, xp: [], quests: ["q:a"] });
    store.setItem("wfng-progress-v1", "[1,2]");
    expect(isDone("q:a")).toBe(true);
  });

  it("8. 조회 실패는 저장된 기록을 바꾸지 않는다", async () => {
    saveProfile({ rank: { value: 7, apply: true } }, 1);
    const before = store.getItem(PROFILE_KEY);
    await expect(fetchProfile(ID, { fetchImpl: (async () => new Response("", { status: 500 })) as unknown as typeof fetch })).rejects.toBeInstanceOf(ProfileError);
    expect(store.getItem(PROFILE_KEY)).toBe(before);
  });

  it("9. localStorage가 막혀도 오류 없이 동작하고 저장 실패를 알려 준다", () => {
    const boom = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
    expect(getMr()).toBe(0);
    expect(getProfile()).toBeNull();
    expect(isDone("q:x")).toBe(false);
    expect(saveProfile({ quests: ["q:x"] })).toBe(false);
    expect(setDone("q:x", true)).toBe(false);
    expect(clearProfile()).toBe(false);
    expect(() => setMr(5)).not.toThrow();
  });
});

// ---- 공식 프로필 붙여 넣기와 WFCD 404 대응 (2026-12-18 추가) ----

describe("공식 프로필 주소", () => {
  it("ID를 소문자로 바꿔 공식 주소를 만든다", () => {
    expect(officialProfileUrl(ID.toUpperCase())).toBe(`https://api.warframe.com/cdn/getProfileViewingData.php?playerId=${ID}`);
    expect(wfcdProfileUrl(ID.toUpperCase())).toBe(`https://api.warframestat.us/profile/${ID}?language=en`);
  });
});

describe("WFCD 조회 보강", () => {
  const res = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  const asFetch = (f: unknown) => f as typeof fetch;

  it("유효한 ID의 404는 not-found이고, 첫 요청에는 캐시 회피 값을 붙이지 않는다", async () => {
    const f = vi.fn(async () => res(404, { error: "No Result", code: 404 }));
    await expect(fetchProfile(ID, { fetchImpl: asFetch(f) })).rejects.toMatchObject({ code: "not-found" });
    expect((f.mock.calls[0] as unknown as [string])[0]).not.toContain("&_=");
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("200 본문 안의 404·429 오류", async () => {
    const nf = vi.fn(async () => res(200, { error: "No Result", code: 404 }));
    await expect(fetchProfile(ID, { fetchImpl: asFetch(nf) })).rejects.toMatchObject({ code: "not-found" });
    const tm = vi.fn(async () => res(200, { error: "Too Many Requests", code: 429 }));
    await expect(fetchProfile(ID, { fetchImpl: asFetch(tm) })).rejects.toMatchObject({ code: "rate-limit", status: 429 });
    expect(tm).toHaveBeenCalledTimes(1);
  });

  it("429는 다시 묻지 않는다", async () => {
    const f = vi.fn(async () => res(429, {}));
    await expect(fetchProfile(ID, { fetchImpl: asFetch(f) })).rejects.toMatchObject({ code: "rate-limit" });
    expect(f).toHaveBeenCalledTimes(1);
    expect((f.mock.calls[0] as unknown as [string])[0]).not.toContain("&_=");
  });

  it("이미 취소된 요청은 보내지 않는다", async () => {
    const f = vi.fn(async () => res(200, wfcd()));
    const ctl = new AbortController();
    ctl.abort();
    await expect(fetchProfile(ID, { fetchImpl: asFetch(f), signal: ctl.signal })).rejects.toMatchObject({ code: "aborted" });
    expect(f).not.toHaveBeenCalled();
  });

  it("응답을 읽는 중에 취소되면 늦게 온 결과를 쓰지 않는다", async () => {
    const ctl = new AbortController();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const slow = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => {
        await gate;
        return wfcd();
      },
    }));
    const p = fetchProfile(ID, { fetchImpl: asFetch(slow), signal: ctl.signal });
    await Promise.resolve();
    ctl.abort();
    release();
    await expect(p).rejects.toMatchObject({ code: "aborted" });
  });

  it("리디렉션은 따라가지 않는다 (redirect: error → 네트워크 오류로 안내)", async () => {
    const f = vi.fn(async (_u: string, init: RequestInit) => {
      if (init.redirect === "error") throw new TypeError("redirect");
      return res(200, wfcd());
    });
    await expect(fetchProfile(ID, { fetchImpl: asFetch(f) })).rejects.toMatchObject({ code: "network" });
  });
});

describe("붙여 넣은 JSON 읽기 (브라우저별)", () => {
  const body = JSON.stringify(official());
  const pretty = JSON.stringify(official(), null, 2);
  const codeOf = (f: () => unknown) => {
    try {
      f();
    } catch (e) {
      return (e as ProfileError).code;
    }
    return "ok";
  };

  it("Chrome Pretty-print 메뉴, 영문·한글 메뉴가 섞여도 읽는다", () => {
    expect(parseProfileText(`Pretty-print\n${pretty}`, ID).accountId).toBe(ID);
    expect(parseProfileText(`자동 줄바꿈\n${pretty}`, ID).accountId).toBe(ID);
    expect(parseProfileText(`JSON\tRaw Data\tHeaders\nSave\tCopy\tCollapse All\tExpand All\n${pretty}`, ID).accountId).toBe(ID);
  });

  it("Firefox 원본 데이터, Edge, WebKit 형식(그대로 JSON, BOM, 줄바꿈)", () => {
    expect(parseProfileText(pretty, ID).accountId).toBe(ID); // Firefox Raw Data → Copy
    expect(parseProfileText(`\uFEFF${body}`, ID).accountId).toBe(ID); // BOM
    expect(parseProfileText(`\r\n${pretty.replace(/\n/g, "\r\n")}\r\n`, ID).accountId).toBe(ID); // Windows 줄바꿈
  });

  it("Firefox JSON 트리를 복사한 표는 따로 알려 주고 복원하지 않는다", () => {
    const table = `Results\n0\nAccountId\n$oid\t"${ID}"\nDisplayName\t"Example"\nPlayerLevel\t8\nMissions\t[]\nStats\t{}`;
    expect(codeOf(() => parseProfileText(table))).toBe("json-viewer");
    expect(errorMessage("json-viewer")).toContain("원본 데이터(Raw Data)");
  });

  it("JSON 안의 중괄호·따옴표는 그대로 둔다", () => {
    const o = official({ DisplayName: '중괄호{}"따옴표"텐노' });
    const p = parseProfileText(`Pretty-print\n${JSON.stringify(o)}`, ID);
    expect(p.displayName).toBe('중괄호{}"따옴표"텐노');
  });

  it("빈 Results, 오류 내용, 다른 계정, 닉네임 없음", () => {
    expect(codeOf(() => parseProfileText(JSON.stringify({ Results: [] }), ID))).toBe("no-results");
    expect(codeOf(() => parseProfileText(JSON.stringify({ error: "Something" }), ID))).toBe("official-error");
    expect(codeOf(() => parseProfileText(body, OTHER))).toBe("mismatch");
    expect(codeOf(() => parseProfileText(JSON.stringify(official({ DisplayName: "" })), ID))).toBe("no-name");
    expect(codeOf(() => parseProfile(wfcd({ displayName: "  " })))).toBe("no-name");
    for (const c of ["no-results", "official-error", "no-name"] as const) expect(errorMessage(c)).toMatch(/[가-힣]/);
  });

  it("잘린 JSON, 여러 객체, 잘린 배열 안의 객체는 거부하고 일부만 고르지 않는다", () => {
    expect(codeOf(() => parseProfileText(body.slice(0, body.length - 5)))).toBe("bad-json");
    expect(codeOf(() => parseProfileText(`${body}\n${body}`))).toBe("bad-json");
    expect(codeOf(() => parseProfileText(`${body}{"x":1}`))).toBe("bad-json");
    // 잘린 Results 배열: 안쪽 객체 하나는 완전해도 읽지 않는다
    const cut = `{"Results":[${JSON.stringify(official().Results[0])},{"AccountId":`;
    expect(codeOf(() => parseProfileText(cut))).toBe("bad-json");
    expect(codeOf(() => parseProfileText(`Pretty-print "quoted" ${body}`))).toBe("bad-json");
  });

  it("너무 긴 입력은 읽지 않고, eval 없이 데이터로만 다룬다", () => {
    expect(codeOf(() => parseProfileText(" ".repeat(MAX_JSON_CHARS + 1)))).toBe("too-big");
    expect(codeOf(() => parseLoose("alert(1)"))).toBe("bad-json");
    expect(parseLoose('{"a":"<img src=x onerror=alert(1)>"}')).toEqual({ a: "<img src=x onerror=alert(1)>" });
  });

  it("오류 안내는 404를 없는 계정이라 하지 않고, 차단이라고 단정하지 않으며, 두 단축키를 모두 알려 준다", () => {
    expect(errorMessage("not-found")).toBe(
      "WFCD에서 프로필을 가져오지 못했어요(404). ID가 맞아도 생길 수 있어요. 아래에서 공식 프로필을 열고 내용을 붙여 넣으면 ID와 진행도를 확인할 수 있어요.",
    );
    expect(errorMessage("not-found")).not.toMatch(/막고|차단|없는 계정/);
    expect(errorMessage("bad-json")).toContain("Ctrl+A");
    expect(errorMessage("bad-json")).toContain("Cmd+A");
  });
});

describe("붙여 넣기 후 저장도 개인정보 없이", () => {
  it("공식 JSON으로 불러와 저장해도 ID·닉네임·원본은 남지 않고 기존 기록은 유지된다", () => {
    setMr(5);
    setDone("q:manual", true);
    const p = parseProfileText(`Pretty-print\n${JSON.stringify(official())}`, ID);
    saveProfile({ rank: { value: p.masteryRank, apply: true }, missions: summarizeMissions(p.missions!) });
    const all = [...store.m.values()].join("\n");
    expect(all).not.toContain(ID);
    expect(all).not.toContain("가상텐노");
    expect(isDone("q:manual")).toBe(true);
    expect(getManualMr()).toBe(5);
    expect(getMr()).toBe(30);
  });
});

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
    expect(code(() => parseProfile({ Results: [] }))).toBe("bad-response");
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
    expect(p.missions).toEqual([]);
    expect(p.challenges).toEqual([]);
    expect(p.syndicates).toEqual([]);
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
    expect(init).toMatchObject({ credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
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
    const sum = summarizeMissions(parsed.missions);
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

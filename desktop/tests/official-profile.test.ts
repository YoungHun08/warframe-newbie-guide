// 공식 프로필 조회(데스크톱): ID 검증, 요청 옵션, 응답 읽기, 오류 처리, 개인정보.
// 모든 계정 데이터는 가상의 값이에요. 실제 계정 ID나 닉네임을 넣지 마세요.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchOfficialProfile,
  MAX_RESPONSE_BYTES,
  messageOf,
  normalizeAccountId,
  officialErrorMessage,
  OfficialProfileError,
  questKo,
  questRows,
  toView,
  type FetchLike,
  type OfficialErrorCode,
} from "../src/lib/official-profile";
import { officialProfileUrl, parseProfile } from "../../src/lib/profile";

import { FAKE_ID, OTHER_ID, officialJson } from "./fixtures";

const ok = (body: unknown, headers: Record<string, string> = { "content-type": "application/json" }) =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), { status: 200, headers });

const fetchOk = (body: unknown = officialJson(), headers?: Record<string, string>) => vi.fn<FetchLike>(async () => ok(body, headers));

async function codeOf(p: Promise<unknown>): Promise<OfficialErrorCode | undefined> {
  try {
    await p;
  } catch (e) {
    return e instanceof OfficialProfileError ? e.code : undefined;
  }
  return undefined;
}

/** signal이 취소되면 거부하는 가짜 fetch (응답이 오지 않는 서버) */
const hangingFetch = vi.fn<FetchLike>(
  (_url, init) =>
    new Promise((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new Error(`aborted ${officialProfileUrl(FAKE_ID)}`)));
    }),
);

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("계정 ID 검증", () => {
  it("올바른 24자리 ID는 그대로", () => {
    expect(normalizeAccountId(FAKE_ID)).toBe(FAKE_ID);
  });
  it("대문자는 소문자로, 앞뒤 공백은 제거", () => {
    expect(normalizeAccountId("  0123456789ABCDEF01234567 \n")).toBe(FAKE_ID);
    expect(normalizeAccountId("\t0123456789AbCdEf01234567")).toBe(FAKE_ID);
  });
  it("빈 값, 길이 오류, 잘못된 문자를 구분", () => {
    const code = (v: string) => {
      try {
        normalizeAccountId(v);
      } catch (e) {
        return (e as OfficialProfileError).code;
      }
    };
    expect(code("")).toBe("empty-id");
    expect(code("    ")).toBe("empty-id");
    expect(code("0123456789abcdef")).toBe("bad-length");
    expect(code(FAKE_ID + "0")).toBe("bad-length");
    expect(code("0123456789abcdef0123456g")).toBe("bad-chars");
    expect(code("0123456789ab cdef01234567")).toBe("bad-chars");
    expect(code('0123456789abcdef0123456"')).toBe("bad-chars");
  });
  it("잘못된 ID는 요청을 보내지 않는다", async () => {
    const f = fetchOk();
    for (const bad of ["", "xyz", "0123456789abcdef0123456z", FAKE_ID + "aa"]) {
      await expect(fetchOfficialProfile(bad, { fetchImpl: f })).rejects.toBeInstanceOf(OfficialProfileError);
    }
    expect(f).not.toHaveBeenCalled();
  });
});

describe("요청", () => {
  it("공식 주소로 한 번만, 정해진 옵션으로 요청한다", async () => {
    const f = fetchOk();
    await fetchOfficialProfile("  0123456789ABCDEF01234567 ", { fetchImpl: f });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0];
    expect(url).toBe(`https://api.warframe.com/cdn/getProfileViewingData.php?playerId=${FAKE_ID}`);
    expect(init).toMatchObject({
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      maxRedirections: 0,
      connectTimeout: 15_000,
    });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });
  it("실패해도 자동으로 다시 요청하지 않는다", async () => {
    const f = vi.fn<FetchLike>(async () => new Response("", { status: 500 }));
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f }))).toBe("server");
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("응답 읽기", () => {
  it("정상 공식 JSON을 웹과 같은 parseProfile 결과로 읽는다", async () => {
    const p = await fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk() });
    expect(p).toEqual(parseProfile(officialJson(), FAKE_ID));
    expect(p.accountId).toBe(FAKE_ID);
    expect(p.masteryRank).toBe(33);
  });
  it("Content-Type이 text/html이어도 본문 JSON을 읽는다", async () => {
    const p = await fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(officialJson(), { "content-type": "text/html; charset=UTF-8" }) });
    expect(p.displayName).toContain("가상텐노");
  });
  it("BOM이 붙은 본문도 읽는다", async () => {
    const p = await fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk("\uFEFF" + JSON.stringify(officialJson()), { "content-type": "text/html" }) });
    expect(p.accountId).toBe(FAKE_ID);
  });
  it("대문자 AccountId도 같은 계정으로 본다", async () => {
    const p = await fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(officialJson({}, FAKE_ID.toUpperCase())) });
    expect(p.displayName).toBeTruthy();
  });
  it("다른 계정의 데이터는 막는다", async () => {
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(officialJson({}, OTHER_ID)) }))).toBe("mismatch");
  });
  it("Results가 비었거나 없거나 여러 개면 거부", async () => {
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk({ Results: [] }) }))).toBe("no-results");
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk({ Error: "x" }) }))).toBe("bad-response");
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk({ Results: {} }) }))).toBe("bad-response");
    const two = { Results: [...officialJson().Results, ...officialJson().Results] };
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(two) }))).toBe("bad-response");
    // WFCD 모양(맨 위 accountId)은 공식 응답이 아니므로 받지 않는다
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk({ accountId: FAKE_ID, displayName: "a", masteryRank: 1 }) }))).toBe("bad-response");
  });
  it("닉네임이 없거나 랭크가 이상하면 거부", async () => {
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(officialJson({ DisplayName: " " })) }))).toBe("bad-response");
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(officialJson({ PlayerLevel: "30" })) }))).toBe("bad-response");
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(officialJson({ PlayerLevel: -1 })) }))).toBe("bad-response");
  });
  it("JSON이 아니면 bad-json", async () => {
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk("<html>error</html>", { "content-type": "text/html" }) }))).toBe("bad-json");
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk("") }))).toBe("bad-json");
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk('{"Results": [') }))).toBe("bad-json");
  });
});

describe("HTTP 오류", () => {
  const cases: [number, OfficialErrorCode][] = [
    [403, "forbidden"],
    [404, "not-found"],
    [429, "rate-limit"],
    [500, "server"],
    [502, "server"],
    [503, "server"],
    [400, "http"],
    [301, "http"],
  ];
  it.each(cases)("HTTP %i → %s", async (status, code) => {
    const f = vi.fn<FetchLike>(async () => new Response(status === 301 ? null : "secret body", { status }));
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f }))).toBe(code);
  });
  it("연결 실패는 network", async () => {
    const f = vi.fn<FetchLike>(async () => {
      throw new Error(`error sending request for url (${officialProfileUrl(FAKE_ID)})`);
    });
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f }))).toBe("network");
  });
});

describe("취소와 시간 초과", () => {
  it("사용자가 취소하면 aborted", async () => {
    const user = new AbortController();
    const p = fetchOfficialProfile(FAKE_ID, { fetchImpl: hangingFetch, signal: user.signal });
    user.abort();
    expect(await codeOf(p)).toBe("aborted");
  });
  it("이미 취소된 요청은 보내지 않는다", async () => {
    const user = new AbortController();
    user.abort();
    const f = fetchOk();
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f, signal: user.signal }))).toBe("aborted");
    expect(f).not.toHaveBeenCalled();
  });
  it("응답이 없으면 15초 뒤 timeout", async () => {
    vi.useFakeTimers();
    const p = fetchOfficialProfile(FAKE_ID, { fetchImpl: hangingFetch });
    const code = codeOf(p);
    await vi.advanceTimersByTimeAsync(14_999);
    await vi.advanceTimersByTimeAsync(2);
    expect(await code).toBe("timeout");
  });
  it("본문을 읽는 시간도 제한에 들어간다", async () => {
    vi.useFakeTimers();
    // 헤더만 오고 본문이 끝나지 않는 서버
    const f = vi.fn<FetchLike>(async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("{")); } }), { status: 200 }));
    const code = codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f }));
    await vi.advanceTimersByTimeAsync(15_001);
    expect(await code).toBe("timeout");
  });
  it("본문을 읽는 중에 취소해도 aborted", async () => {
    const user = new AbortController();
    const f = vi.fn<FetchLike>(async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("{")); } }), { status: 200 }));
    const p = fetchOfficialProfile(FAKE_ID, { fetchImpl: f, signal: user.signal });
    await new Promise((r) => setTimeout(r, 5));
    user.abort();
    expect(await codeOf(p)).toBe("aborted");
  });
});

describe("응답 크기 제한", () => {
  it("Content-Length가 5MB를 넘으면 읽지 않는다", async () => {
    const f = vi.fn<FetchLike>(async () => new Response("{}", { status: 200, headers: { "content-length": String(MAX_RESPONSE_BYTES + 1) } }));
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f }))).toBe("too-big");
  });
  it("Content-Length가 없어도 읽는 도중 5MB를 넘으면 멈춘다", async () => {
    let pulled = 0;
    const chunk = new Uint8Array(1024 * 1024).fill(32);
    const body = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled++;
        if (pulled > 20) c.close();
        else c.enqueue(chunk);
      },
    });
    const f = vi.fn<FetchLike>(async () => new Response(body, { status: 200 }));
    expect(await codeOf(fetchOfficialProfile(FAKE_ID, { fetchImpl: f }))).toBe("too-big");
    expect(pulled).toBeLessThanOrEqual(8); // 끝까지 읽지 않고 멈춤
  });
  it("5MB 이하는 정상으로 읽는다", async () => {
    const json = officialJson();
    const text = JSON.stringify(json) + " ".repeat(MAX_RESPONSE_BYTES - JSON.stringify(json).length - 10);
    const p = await fetchOfficialProfile(FAKE_ID, { fetchImpl: fetchOk(text) });
    expect(p.accountId).toBe(FAKE_ID);
  });
});

describe("개인정보: 오류 문구에 ID·주소·서버 응답이 없다", () => {
  const all: OfficialErrorCode[] = [
    "empty-id", "bad-length", "bad-chars", "forbidden", "not-found", "rate-limit", "server", "http",
    "network", "timeout", "aborted", "bad-json", "no-results", "mismatch", "too-big", "bad-response",
  ];
  it.each(all)("%s 문구", (c) => {
    const m = officialErrorMessage(c, 500);
    expect(m).toMatch(/[가-힣]/);
    expect(m).not.toContain(FAKE_ID);
    expect(m).not.toContain("api.warframe.com");
    expect(m).not.toContain("getProfileViewingData");
  });
  it("실제 실패에서 나온 오류에도 ID, 주소, 원본 응답이 없다", async () => {
    const log = vi.spyOn(console, "log");
    const warn = vi.spyOn(console, "warn");
    const error = vi.spyOn(console, "error");
    const failures: FetchLike[] = [
      async () => {
        throw new Error(`dns error ${officialProfileUrl(FAKE_ID)}`);
      },
      async () => new Response(`denied for ${FAKE_ID}`, { status: 403 }),
      async () => ok(`<html>${FAKE_ID}</html>`),
      async () => ok(officialJson({}, OTHER_ID)),
    ];
    for (const f of failures) {
      try {
        await fetchOfficialProfile(FAKE_ID.toUpperCase(), { fetchImpl: f });
        expect.unreachable();
      } catch (e) {
        const text = `${messageOf(e)} ${(e as Error).message} ${String(e)}`.toLowerCase();
        expect(text).not.toContain(FAKE_ID);
        expect(text).not.toContain(OTHER_ID);
        expect(text).not.toContain("warframe.com");
        expect(text).not.toContain("<html>");
      }
    }
    for (const spy of [log, warn, error]) {
      for (const call of spy.mock.calls) expect(JSON.stringify(call).toLowerCase()).not.toContain(FAKE_ID);
    }
  });
  it("알 수 없는 오류도 원문을 보여 주지 않는다", () => {
    expect(messageOf(new Error(`boom ${FAKE_ID}`))).not.toContain(FAKE_ID);
  });
});

describe("화면용 요약", () => {
  const view = toView(parseProfile(officialJson(), FAKE_ID), new Date(0));
  it("랭크 표기 (31부터 LR)", () => {
    expect(view.rankLabel).toBe("LR 3");
    expect(toView(parseProfile(officialJson({ PlayerLevel: 5 }), FAKE_ID)).rankLabel).toBe("MR 5");
    expect(toView(parseProfile(officialJson({ PlayerLevel: 30 }), FAKE_ID)).rankLabel).toBe("MR 30");
    expect(toView(parseProfile(officialJson({ PlayerLevel: 31 }), FAKE_ID)).rankLabel).toBe("LR 1");
  });
  it("장비: 0 제외, 중복은 큰 값, 경험치 순, 모르는 장비는 따로 셈", () => {
    expect(view.rows[0].item?.k).toBe("라보스");
    expect(view.rows[0].xp).toBe(1_600_000);
    expect(view.rows.map((r) => r.xp)).toEqual([...view.rows.map((r) => r.xp)].sort((a, b) => b - a));
    expect(view.frames).toBe(1);
    expect(view.weapons).toBe(6);
    expect(view.unknown).toBe(1);
  });
  it("미션: 강철의 길 노드는 전체 수에서 한 번만, 교차점은 통과한 것만", () => {
    expect(view.missions.completed).toBe(3);
    expect(view.missions.steelPath).toBe(1);
    expect(view.missions.junctions).toEqual(["금성", "화성"]);
  });
  it("완료 추정 퀘스트: 한국어 이름과 근거, 쓰지 않는 단서는 무시", () => {
    const names = view.quests.map((q) => q.ko);
    expect(names).toContain("두 번째 꿈");
    expect(names).toContain("내면의 전쟁");
    expect(names).toContain("새로운 전쟁");
    expect(names).not.toContain(questKo("The Duviri Paradox"));
    const dream = view.quests.find((q) => q.en === "The Second Dream")!;
    expect(dream.reason).toBe("퀘스트 완료 도전 과제를 달성했어요.");
    expect(view.quests.find((q) => q.en === "The War Within")!.reason).toContain("퀼 신디케이트");
    expect(view.quests.find((q) => q.en === "The New War")!.reason).toContain("보상 칭호");
    // 퀘스트 순서대로
    expect(names.indexOf("두 번째 꿈")).toBeLessThan(names.indexOf("내면의 전쟁"));
  });
  it("퀘스트 한국어 이름", () => {
    expect(questKo("The Second Dream")).toBe("두 번째 꿈");
    expect(questKo("The War Within")).toBe("내면의 전쟁");
    expect(questKo("The New War")).toBe("새로운 전쟁");
    expect(questKo("Angels Of The Zariman")).toBe("자리만의 천사들");
    expect(questKo("The Duviri Paradox")).toBe("두비리의 역설");
    expect(questKo("The Hex")).toBe("헥스");
  });
  it("단서가 없으면 빈 목록 (미완료로 판단하지 않음)", () => {
    expect(questRows({ challenges: [], unlockedOperator: false, syndicates: [] })).toEqual([]);
  });
});

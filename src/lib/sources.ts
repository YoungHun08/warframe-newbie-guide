// 데스크톱 앱(desktop/)도 이 파일을 그대로 가져다 쓴다. 바꿀 때는 desktop 테스트도 함께 돌려 주세요.
// 실시간 정보를 받을 곳을 순서대로 물어보고, 늦거나 실패하면 다음 곳으로 넘어간다.
import { fromTennoTools, TENNO_TOOLS_URL } from "./tenno-tools";
import { dataAge, fetchWorldState, type FetchLike, type WorldState } from "./worldstate";

export type Source = (fetchFn: FetchLike) => Promise<WorldState>;

/** JSON을 받아 convert로 바꾸는 곳 하나. 브라우저에서 headers를 붙이면 CORS 사전 요청이 생기므로 앱에서만 쓴다. */
export const source = (url: string, convert: (raw: unknown, now: number) => WorldState, headers?: Record<string, string>): Source => async (fetchFn) => {
  const res = await fetchFn(url, headers && { headers });
  if (!res.ok) throw new Error(`실시간 정보 조회 실패 (HTTP ${res.status})`);
  return convert(await res.json(), Date.now());
};

export const tennoTools = source(TENNO_TOOLS_URL, fromTennoTools);
export const warframeStat: Source = fetchWorldState;

function timeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, no) => (t = setTimeout(() => no(new Error("응답이 너무 늦어요")), ms)))]).finally(() => clearTimeout(t));
}

/** 오래되지 않은 정보를 주는 첫 번째 곳의 답. 모두 오래됐으면 그중 가장 새 것, 모두 실패하면 첫 오류. */
export async function fetchLatest(fetchFn: FetchLike, sources: Source[], limitMs = 10_000): Promise<WorldState> {
  let best: WorldState | undefined;
  let error: unknown;
  for (const s of sources) {
    try {
      const ws = await timeout(s(fetchFn), limitMs);
      if (!dataAge(ws)?.stale) return ws;
      if (!best || Date.parse(ws.timestamp) > Date.parse(best.timestamp)) best = ws;
    } catch (e) {
      error ??= e;
    }
  }
  if (best) return best;
  throw error;
}

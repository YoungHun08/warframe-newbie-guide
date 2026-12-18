// 같은 종류의 요청을 여러 번 보낼 때 마지막 요청의 응답만 쓰게 하는 도우미.
// 새 요청을 시작하거나 cancel()을 부르면 이전 요청은 취소되고, 늦게 도착한 응답은 버려진다.

export interface LatestTicket {
  signal: AbortSignal;
  /** 이 요청이 아직 마지막 요청이고 취소되지 않았는지 */
  isCurrent: () => boolean;
}

export function latestOnly() {
  let ctl: AbortController | null = null;
  let seq = 0;
  return {
    start(): LatestTicket {
      ctl?.abort();
      const mine = new AbortController();
      const my = ++seq;
      ctl = mine;
      return { signal: mine.signal, isCurrent: () => my === seq && !mine.signal.aborted };
    },
    cancel() {
      seq++;
      ctl?.abort();
      ctl = null;
    },
  };
}

/**
 * 같은 작업이 겹쳐 돌지 않게 한다. 도는 중에 또 부르면, 끝난 뒤 딱 한 번만 더 돌린다.
 * (자동 조회 중에 새로고침을 눌러도 같은 알림이 두 번 가지 않고, 바꾼 설정은 다음 조회에 반영된다.)
 */
export function singleFlight(job: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | undefined;
  let again = false;
  return () => {
    if (running) {
      again = true;
      return running;
    }
    running = (async () => {
      try {
        do {
          again = false;
          await job();
        } while (again);
      } finally {
        running = undefined;
      }
    })();
    return running;
  };
}

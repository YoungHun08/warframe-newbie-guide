import type { Settings } from "./settings";

export function createPoller(getSettings: () => Settings, run: (snapshot: Settings) => Promise<void>) {
  let active: Promise<void> | undefined;

  async function drain() {
    try {
      // 설정 저장 시 객체가 교체된다. 이전 조회와 겹치지 않게 최신 설정만 다시 처리한다.
      let snapshot: Settings;
      do {
        snapshot = getSettings();
        await run(snapshot);
      } while (snapshot !== getSettings());
    } finally {
      active = undefined;
    }
  }

  // 발송 기록을 저장할 때까지 타이머와 새로고침이 같은 작업을 기다린다.
  return () => (active ??= drain());
}

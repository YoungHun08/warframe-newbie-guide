import { expect, it, vi } from "vitest";
import { createPoller } from "../src/lib/poll";
import { deliverNew } from "../src/lib/rules";
import { DEFAULT_SETTINGS } from "../src/lib/settings";

const getSettings = () => DEFAULT_SETTINGS;

it("자동 조회가 알림을 보내는 동안 여러 번 새로고침해도 한 번만 보낸다", async () => {
  const notice = { id: "alert", title: "알럿", body: "", expiresAt: 2000 };
  let sent: Record<string, number> = {};
  const send = vi.fn(async () => true);
  const run = vi.fn(async () => {
    sent = await deliverNew([notice], sent, 1000, send);
  });
  const poll = createPoller(getSettings, run);

  const automatic = poll();
  await Promise.all([automatic, poll(), poll()]);
  expect(send).toHaveBeenCalledTimes(1);
  expect(run).toHaveBeenCalledTimes(1);
  expect(sent).toEqual({ alert: 2000 });

  await poll();
  expect(run).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenCalledTimes(1);
});

it("조회 중 설정을 여러 번 저장하면 기존 조회가 끝난 뒤 최신 설정으로 한 번 더 조회한다", async () => {
  let settings = DEFAULT_SETTINGS;
  const seen: number[] = [];
  const poll = createPoller(() => settings, async (snapshot) => {
    seen.push(snapshot.pollMinutes);
  });
  const first = poll();
  settings = { ...settings, pollMinutes: 4 };
  const second = poll();
  settings = { ...settings, pollMinutes: 5 };
  await Promise.all([first, second, poll()]);
  expect(seen).toEqual([DEFAULT_SETTINGS.pollMinutes, 5]);
});

it("조회가 실패해도 다음 새로고침을 허용한다", async () => {
  const run = vi.fn(async () => {}).mockRejectedValueOnce(new Error("offline"));
  const poll = createPoller(getSettings, run);
  await expect(poll()).rejects.toThrow("offline");
  await poll();
  expect(run).toHaveBeenCalledTimes(2);
});

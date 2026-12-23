// 새 버전 확인과 설치. 배포 방법은 README의 '새 버전 내보내기'를 본다.
// 설치는 사용자가 버튼을 눌렀을 때만 하고, 받은 파일은 플러그인이 서명을 확인한 뒤에만 쓴다.

import { getVersion } from "@tauri-apps/api/app";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Store } from "@tauri-apps/plugin-store";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { progressText } from "./lib/progress-text";
import { singleFlight } from "./lib/single-flight";

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const EVERY = 6 * 60 * 60_000;
/** 받다가 멈추면 이만큼 뒤에 포기한다. 느린 인터넷도 있어서 넉넉하게 둔다. */
const DOWNLOAD_LIMIT = 20 * 60_000;
/** 업데이트 직전에 적어 두는 표시. 다시 켜졌을 때 창을 띄우고 결과를 알려 준다. */
const MARK = "updatingTo";

let found: Update | undefined;
let installing = false;
let result: "new" | "latest" | "failed" = "latest";

function banner(text: string, button?: string) {
  $("#update").hidden = false;
  $("#update-text").textContent = text;
  $("#update-now").hidden = !button;
  if (button) $("#update-now").textContent = button;
}

const close = (u?: Update) => void u?.close().catch(() => {});

/** 새 버전이 있으면 안내를 띄운다. 확인이 겹치면 늦게 온 옛 답이 새 답을 덮을 수 있어서 한 번에 하나만 한다. */
const look = singleFlight(async () => {
  if (installing) return;
  try {
    const next = (await check({ timeout: 20_000 })) ?? undefined;
    // 확인하는 사이에 설치를 시작했으면 설치 중인 것을 건드리지 않는다.
    if (installing) return close(next);
    if (next) banner(`새 버전 ${next.version}이 나왔어요.`, "업데이트");
    else if (found) $("#update").hidden = true;
    close(found);
    found = next;
    result = next ? "new" : "latest";
  } catch (e) {
    console.warn("update check", e);
    result = "failed";
  }
});

const RESULT_TEXT = {
  new: "새 버전이 있어요. 맨 위의 업데이트 버튼을 눌러 주세요.",
  latest: "지금이 최신 버전이에요.",
  failed: "새 버전을 확인하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.",
};

async function lookAsked() {
  const status = $("#update-status");
  status.textContent = "확인하는 중이에요.";
  await look();
  status.textContent = installing ? "" : RESULT_TEXT[result];
}

async function install(store: Store) {
  const update = found;
  if (!update || installing) return;
  installing = true;
  try {
    let total: number | undefined;
    let got = 0;
    banner(progressText(0));
    await update.download(
      (e) => {
        if (e.event === "Started") total = e.data.contentLength;
        if (e.event === "Progress") banner(progressText((got += e.data.chunkLength), total));
      },
      { timeout: DOWNLOAD_LIMIT },
    );
    banner("설치하는 중이에요. 앱이 곧 다시 켜져요.");
    await store.set(MARK, update.version);
    await store.save();
  } catch (e) {
    console.warn("update download", e);
    installing = false;
    banner("업데이트하지 못했어요. 지금 버전은 그대로 쓸 수 있어요.", "다시 시도");
    return;
  }
  // 윈도우는 설치 프로그램을 켜기 전에 창과 트레이 아이콘부터 치운다. 그래서 설치가 실패해도
  // 앱을 다시 켜야 하고, 실패했다는 안내는 다시 켜진 뒤 finishUpdate가 보여 준다.
  await update.install().catch((e) => console.warn("update install", e));
  await invoke("restart_app");
}

/** 업데이트하고 다시 켜진 것이면 창을 띄우고 결과를 알려 준다. */
async function finishUpdate(store: Store, version: string) {
  const target = await store.get<string>(MARK);
  if (!target) return;
  if (target === version) {
    banner(`새 버전 ${version}으로 업데이트했어요.`);
    window.setTimeout(() => {
      if (!found) $("#update").hidden = true;
    }, 20_000);
  } else {
    $("#update-status").textContent = `지난번에 ${target} 설치를 끝내지 못했어요.`;
    banner(`새 버전 ${target} 설치를 끝내지 못했어요. 지금 버전은 그대로 쓸 수 있어요.`);
  }
  // 창 없이 자동 실행된 앱이었어도 업데이트를 누른 사람에게는 창을 보여 준다.
  await getCurrentWindow().show();
  await getCurrentWindow().setFocus();
  await store.delete(MARK);
  await store.save();
}

export async function startUpdates(store: Store) {
  const version = await getVersion();
  $("#version").textContent = version;
  $("#update-now").addEventListener("click", () => void install(store));
  $("#update-check").addEventListener("click", () => void lookAsked());
  window.setInterval(() => void look(), EVERY);

  await finishUpdate(store, version).catch((e) => console.warn("finish update", e));
  // 설치에 실패한 직후라면 안내를 읽을 시간을 주고 나서 업데이트 버튼을 다시 보여 준다.
  if ($("#update").hidden) await look();
  else window.setTimeout(() => void look(), 10_000);
}

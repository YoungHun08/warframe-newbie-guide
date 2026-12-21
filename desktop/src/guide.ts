// "길잡이" 탭: 웹사이트를 같은 출처의 iframe으로 보여 준다.
// 앱 창 안에서는 새 창이 열리지 않으므로, 바깥 링크는 기본 브라우저로 넘긴다.
import { openUrl } from "@tauri-apps/plugin-opener";
import { APP_QUERY } from "@web/lib/in-app";

/** 바깥 웹 주소인지. 윈도우에서는 앱 자신의 주소도 http://라서 출처를 함께 본다. */
const isWeb = (url: string) => /^https?:\/\//.test(url) && new URL(url).origin !== location.origin;
const open = (url: string) => void openUrl(url).catch((e) => console.warn("open", url, e));

function connect(frame: HTMLIFrameElement) {
  const win = frame.contentWindow as (Window & typeof globalThis) | null;
  const doc = frame.contentDocument;
  if (!win || !doc) return;
  win.open = (url) => {
    const to = String(url ?? "");
    if (isWeb(to)) open(to);
    return null;
  };
  doc.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a");
    if (!a || !isWeb(a.href)) return;
    e.preventDefault();
    open(a.href);
  });
  // 앱에 이미 제목이 있어서 사이트 이름은 숨긴다.
  const style = doc.createElement("style");
  style.textContent = ".top .brand { display: none; }";
  doc.head.append(style);
}

/** 처음 열 때만 불러온다. 다시 열면 보던 화면이 그대로 있다. */
export function showGuide(frame: HTMLIFrameElement) {
  if (frame.src) return;
  frame.addEventListener("load", () => connect(frame));
  frame.src = `/guide/index.html?${APP_QUERY}`;
}

import "./style.css";
import { renderFrames } from "./pages/frames";
import { renderGuides } from "./pages/guides";
import { renderHome } from "./pages/home";
import { renderLearn } from "./pages/learn";
import { renderProfile } from "./pages/profile";
import { renderQuests } from "./pages/quests";
import { renderWeapons } from "./pages/weapons";

const app = document.querySelector<HTMLElement>("#app")!;
// 화면을 떠날 때 할 정리 (예: 실시간 현황의 진행 중인 요청 취소)
let leave: (() => void) | undefined;

// 주소는 #guides, #frames, #frame-12 처럼 단순한 이름만 쓴다 (어디에 올려도 링크가 깨지지 않게).
function route() {
  const hash = location.hash.replace(/^#/, "");
  const frame = hash.match(/^frame-(\d+)$/);
  const read = hash.match(/^read-([a-z0-9-]+)$/);
  const section = frame ? "frames" : read ? "learn" : hash || "home";
  leave?.();
  leave = undefined;
  document.querySelectorAll<HTMLAnchorElement>("#nav a, a.me-btn").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#${section}`));
  // 페이지마다 새 컨테이너를 만들어서 이전 페이지의 타이머가 스스로 멈추게 한다.
  const page = document.createElement("div");
  app.replaceChildren(page);
  switch (section) {
    case "learn":
      return renderLearn(page, read?.[1]);
    case "quests":
      return renderQuests(page);
    case "weapons":
      return renderWeapons(page);
    case "profile":
      leave = renderProfile(page);
      return;
    case "guides":
      return renderGuides(page);
    case "frames":
      return renderFrames(page, frame ? +frame[1] : undefined);
    case "tools":
      return import("./pages/tools").then((m) => m.renderTools(page));
    case "live":
      return import("./pages/live").then((m) => {
        const cleanup = m.renderLive(page);
        // 불러오는 사이 다른 화면으로 옮겼다면 바로 정리한다
        if (app.contains(page)) leave = cleanup;
        else cleanup();
      });
    default:
      return renderHome(page);
  }
}

// 이미지가 안 뜨면(오프라인, 미리보기 등) 숨기고 첫 글자 자리표시자를 보여준다.
document.addEventListener(
  "error",
  (e) => {
    const t = e.target as HTMLElement;
    if (t instanceof HTMLImageElement) t.classList.add("broken");
  },
  true,
);

window.addEventListener("hashchange", () => {
  route();
  window.scrollTo(0, 0);
});
route();

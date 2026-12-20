import "./style.css";
import { renderHome } from "./pages/home";

const app = document.querySelector<HTMLElement>("#app")!;
// 화면을 떠날 때 할 정리 (예: 실시간 현황의 진행 중인 요청 취소)
let leave: (() => void) | undefined;

// 주소는 #guides, #frames, #frame-12 처럼 단순한 이름만 쓴다 (어디에 올려도 링크가 깨지지 않게).
async function route() {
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
  page.innerHTML = '<p role="status">불러오는 중…</p>';
  try {
    switch (section) {
      case "learn": {
        const m = await import("./pages/learn");
        if (page.isConnected) m.renderLearn(page, read?.[1]);
        return;
      }
      case "quests": {
        const m = await import("./pages/quests");
        if (page.isConnected) m.renderQuests(page);
        return;
      }
      case "weapons": {
        const m = await import("./pages/weapons");
        if (page.isConnected) m.renderWeapons(page);
        return;
      }
      case "profile": {
        const m = await import("./pages/profile");
        if (page.isConnected) leave = m.renderProfile(page);
        return;
      }
      case "guides": {
        const m = await import("./pages/guides");
        if (page.isConnected) m.renderGuides(page);
        return;
      }
      case "frames": {
        const m = await import("./pages/frames");
        if (page.isConnected) m.renderFrames(page, frame ? +frame[1] : undefined);
        return;
      }
      case "tools": {
        const m = await import("./pages/tools");
        if (page.isConnected) m.renderTools(page);
        return;
      }
      case "live": {
        const m = await import("./pages/live");
        if (page.isConnected) leave = m.renderLive(page);
        return;
      }
      default:
        renderHome(page);
    }
  } catch {
    if (!page.isConnected) return;
    page.innerHTML = '<p role="alert">화면을 불러오지 못했어요.</p><button class="btn">다시 시도</button>';
    page.querySelector("button")!.onclick = () => location.reload();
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

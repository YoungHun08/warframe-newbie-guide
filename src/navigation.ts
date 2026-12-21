import { icon } from "./icons";

const groups = [
  { label: "시작하기", symbol: "ship", links: [["home", "로드맵"], ["learn", "뉴비 가이드"], ["quests", "퀘스트 순서"], ["weapons", "무기 성장"], ["nodes", "강철의 길 준비"]] },
  { label: "찾아보기", symbol: "search", links: [["guides", "공략 찾기"], ["frames", "워프레임"], ["tools", "팔기 전에 확인"]] },
];

export function navigation(nav: HTMLElement) {
  nav.innerHTML = groups.map(({ label, symbol, links }, i) => `
    <div class="nav-group">
      <button aria-controls="menu-${i}" aria-expanded="false">${icon(symbol)}${label}</button>
      <div id="menu-${i}" class="submenu" hidden>
        ${links.map(([id, text]) => `<a href="#${id}">${text}</a>`).join("")}
      </div>
    </div>`).join("") + `
    <a href="#live">${icon("live")}지금 게임</a>
    <a href="#profile">${icon("user")}내 진행도</a>`;

  const buttons = nav.querySelectorAll("button");
  const desktop = matchMedia("(min-width: 761px) and (hover: hover)");
  function open(target?: HTMLButtonElement) {
    buttons.forEach((button) => {
      button.setAttribute("aria-expanded", String(button === target));
      button.nextElementSibling!.toggleAttribute("hidden", button !== target);
    });
  }
  buttons.forEach((button) => {
    const group = button.parentElement!;
    group.onmouseenter = () => { if (desktop.matches) open(button); };
    group.onmouseleave = () => { if (desktop.matches && !group.querySelector("a:focus-visible")) open(); };
    button.onclick = (event) => {
      const hoverClick = event.detail && desktop.matches;
      open(hoverClick || button.getAttribute("aria-expanded") === "false" ? button : undefined);
    };
  });
  document.addEventListener("click", (e) => {
    if (!(e.target as Element).closest(".nav-group button")) open();
  });
  document.addEventListener("focusin", (e) => {
    const group = (e.target as Element).closest(".nav-group");
    if (!group?.querySelector('[aria-expanded="true"]')) open();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      nav.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      open();
    }
  });
  return (section: string) => {
    open();
    for (const link of nav.querySelectorAll("a")) {
      if (link.hash === "#" + section) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  };
}

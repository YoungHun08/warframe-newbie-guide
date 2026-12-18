// 상단 탭 전환. 패널을 숨기기만 하고 지우지 않으므로, 탭을 오가도 각 탭의 내용과 상태가 그대로 남는다.
export function bindTabs(doc: Document = document): void {
  const tabs = [...doc.querySelectorAll<HTMLButtonElement>(".top nav .tab[data-tab]")];
  for (const b of tabs) {
    b.addEventListener("click", () => {
      for (const x of tabs) x.classList.toggle("active", x === b);
      doc.querySelectorAll<HTMLElement>(".tab-panel").forEach((p) => (p.hidden = p.id !== `tab-${b.dataset.tab}`));
    });
  }
}

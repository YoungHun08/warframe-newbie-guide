// 강철의 길 준비: 해금 조건과 깨야 하는 노드를 행성별로 체크한다.
import { NODE_NEEDS, PLANET_NEEDS, UNLOCK_NEEDS } from "../content/steel-path";
import { findGuide } from "../lib/guides";
import { ALL_NODES, NODES_CHECKED, PLANETS, type StarNode } from "../lib/nodes";
import { doneNodes, getProfile, setNodesDone } from "../lib/progress";
import { icon } from "../icons";
import { esc, guideLi, showSaveFailed } from "../ui";

function nodeHtml(n: StarNode, done: boolean): string {
  const need = NODE_NEEDS[n.id] ?? (n.type.includes("아크윙") ? "'아크윙' 퀘스트 완료 필요" : "");
  return `<li class="node ${done ? "done" : ""}"><label>
    <input type="checkbox" data-node="${esc(n.id)}" ${done ? "checked" : ""}/>
    <span><b>${esc(n.name)}</b><small>${esc(n.type)}${n.type !== "교차점" && n.lv[1] ? ` · 적 레벨 ${n.lv[0]}~${n.lv[1]}` : ""}</small>
    ${need ? `<small class="node-need">${esc(need)}</small>` : ""}</span>
  </label></li>`;
}

export function renderNodes(root: HTMLElement) {
  let done = doneNodes();
  const left = (nodes: StarNode[]) => nodes.filter((n) => !done.has(n.id)).length;
  const first = PLANETS.find((p) => left(p.nodes));
  const m = getProfile()?.missions;
  const guide = findGuide("강철의 길, 중재 해금");

  root.innerHTML = `
    <div class="page-head"><h1>${icon("star")} 강철의 길 준비</h1><a class="pf-link" href="#profile">${icon("user")}내 진행도 →</a></div>
    <p class="muted">강철의 길은 별자리 지도를 거의 다 깨야 열리는 어려운 모드예요. 깬 노드(지도에 표시된 미션 지점)를 체크하면서 남은 곳을 확인하세요.</p>
    <section class="card node-sum">
      <div class="row between"><b id="n-total"></b><span class="muted" id="n-left" aria-live="polite"></span></div>
      <div class="bar"><i id="n-bar"></i></div>
      <p class="small muted">${
        m?.nodes
          ? "내 진행도에서 불러온 미션 기록이 체크돼 있어요. 그 뒤에 깬 노드는 직접 체크하거나 다시 불러오세요. 체크를 해제해도 다시 불러오면 깬 노드는 또 체크돼요."
          : m
            ? "예전에 불러온 기록에는 노드 이름이 없어요. <a href=\"#profile\">내 진행도</a>에서 다시 불러와 저장하면 깬 노드가 자동으로 체크돼요."
            : "<a href=\"#profile\">내 진행도</a>에서 미션 기록을 불러와 저장하면 깬 노드가 자동으로 체크돼요. (PC 계정)"
      }</p>
    </section>
    <section class="card"><h2>${icon("check")} 여는 조건</h2>
      <ol class="node-needs">${UNLOCK_NEEDS.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>
      <p class="note tip">${icon("bulb")}<span>가장 정확한 건 게임 안이에요. 릴레이의 테신에게 "강철의 길"을 물어보면 아직 못 깬 노드가 있는 행성과 필요한 퀘스트를 알려 줘요. 행성은 한 번에 3곳까지만 나오니, 다 깨고 다시 물어보세요.</span></p>
    </section>
    <div class="node-bar">
      <label class="inline"><input type="checkbox" id="n-only"/> 남은 노드만 보기</label>
      <button type="button" class="btn ghost" id="n-toggle">모두 펼치기</button>
    </div>
    <p class="muted" id="n-empty" hidden>모든 노드를 깼어요! 이제 릴레이의 테신을 만나 보세요.</p>
    ${PLANETS.map(
      (p) => `<details class="arc" data-planet="${p.id}" ${p === first ? "open" : ""}>
        <summary>${esc(p.name)}<span class="bar"><i></i></span><span class="node-count"></span></summary>
        ${PLANET_NEEDS[p.id] ? `<p class="muted">${esc(PLANET_NEEDS[p.id])}</p>` : ""}
        <ul class="nodes">${p.nodes.map((n) => nodeHtml(n, done.has(n.id))).join("")}</ul>
        <button type="button" class="btn ghost" data-all="${p.id}"></button>
      </details>`,
    ).join("")}
    ${guide ? `<div class="card"><h2>커뮤니티 공략</h2><ul class="guides">${guideLi(guide)}</ul></div>` : ""}
    <p class="muted small">${esc(NODES_CHECKED)} 기준 · 출처: 공식 위키 <a href="https://wiki.warframe.com/w/The_Steel_Path" target="_blank" rel="noreferrer">The Steel Path</a>. 자리만, 횔바니아, 연구소, 레일잭, 타우처럼 필요 없는 곳은 뺐어요. 미션 이름은 영어 기준으로 적었어요.</p>`;

  const only = root.querySelector<HTMLInputElement>("#n-only")!;
  const arcs = [...root.querySelectorAll<HTMLDetailsElement>("[data-planet]")];
  const toggle = root.querySelector<HTMLButtonElement>("#n-toggle")!;

  const refresh = () => {
    done = doneNodes();
    const rest = left(ALL_NODES);
    const total = ALL_NODES.length;
    root.querySelector("#n-total")!.textContent = `${total - rest}/${total} 노드`;
    root.querySelector("#n-left")!.textContent = rest ? `${rest}곳 남았어요` : "모두 완료!";
    root.querySelector<HTMLElement>("#n-bar")!.style.width = `${((total - rest) / total) * 100}%`;
    PLANETS.forEach((p, i) => {
      const n = p.nodes.length - left(p.nodes);
      arcs[i].querySelector(".node-count")!.textContent = `${n}/${p.nodes.length}`;
      arcs[i].querySelector<HTMLElement>("summary .bar i")!.style.width = `${(n / p.nodes.length) * 100}%`;
      arcs[i].querySelector("[data-all]")!.textContent = n === p.nodes.length ? `${p.name} 체크 모두 해제` : `${p.name} 모두 완료로 체크`;
    });
    root.querySelector<HTMLElement>("#n-empty")!.hidden = !(only.checked && !rest);
    root.querySelectorAll<HTMLInputElement>("[data-node]").forEach((cb) => {
      cb.checked = done.has(cb.dataset.node!);
      cb.closest(".node")!.classList.toggle("done", cb.checked);
    });
  };
  // 잘못 눌렀을 때 바로 되돌릴 수 있게, 하나씩 체크한 노드는 바로 숨기지 않는다. 행성 전체를 바꾸면 다시 거른다.
  const filter = () => {
    root.querySelectorAll<HTMLElement>(".node").forEach((li) => (li.hidden = only.checked && li.classList.contains("done")));
    PLANETS.forEach((p, i) => (arcs[i].hidden = only.checked && !left(p.nodes)));
  };
  const save = (ids: string[], on: boolean) => {
    root.querySelector(".save-failed")?.remove();
    const ok = setNodesDone(ids, on);
    refresh();
    if (!ok) showSaveFailed(root);
  };

  root.querySelectorAll<HTMLInputElement>("[data-node]").forEach((cb) => cb.addEventListener("change", () => save([cb.dataset.node!], cb.checked)));
  root.querySelectorAll<HTMLButtonElement>("[data-all]").forEach((b) =>
    b.addEventListener("click", () => {
      const p = PLANETS.find((x) => x.id === b.dataset.all)!;
      const on = left(p.nodes) > 0;
      if (!on && !confirm(`${p.name}의 체크를 모두 해제할까요?`)) return;
      // 이미 깬 노드는 빼고 저장한다. 불러온 기록까지 직접 체크한 것으로 바뀌면 다른 계정으로 바꿔도 남는다.
      save(p.nodes.filter((n) => !on || !done.has(n.id)).map((n) => n.id), on);
      filter();
      if (b.closest("details")!.hidden) only.focus({ preventScroll: true });
    }),
  );
  only.addEventListener("change", () => {
    refresh();
    filter();
  });
  const label = () => (toggle.textContent = arcs.every((a) => a.open) ? "모두 접기" : "모두 펼치기");
  arcs.forEach((a) => a.addEventListener("toggle", label));
  toggle.addEventListener("click", () => {
    const open = !arcs.every((a) => a.open);
    arcs.forEach((a) => (a.open = open));
    label();
  });
  refresh();
}

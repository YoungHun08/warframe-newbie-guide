// 강철의 길 준비: 해금 조건과 깨야 하는 노드를 행성별로 체크한다.
import { NODE_NEEDS, PLANET_NEEDS, UNLOCK_NEEDS } from "../content/steel-path";
import { findGuide } from "../lib/guides";
import { canSync, syncNodes, type SyncResult } from "../lib/node-sync";
import { ALL_NODES, NODES_CHECKED, PLANETS, type StarNode } from "../lib/nodes";
import { errorMessage, officialProfileUrl, ProfileError, readClipboard } from "../lib/profile";
import { doneNodes, getProfile, getRememberedId, setNodesDone } from "../lib/progress";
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

const SYNC_FAIL: Record<Extract<SyncResult, { ok: false }>["reason"], string> = {
  setup: "기억해 둔 계정이나 저장된 기록이 없어요. 내 진행도에서 한 번 불러와 저장해 주세요.",
  "no-missions": "복사한 내용에 깬 미션 기록이 없어서 아무것도 바꾸지 않았어요. 공식 프로필을 다시 열어 전체를 복사해 주세요.",
  older: "저장된 것보다 기록이 적어서 아무것도 바꾸지 않았어요. 예전에 복사한 내용일 수 있으니 공식 프로필을 다시 열어 복사해 주세요. 그래도 같으면 내 진행도에서 확인하고 저장해 주세요.",
  storage: errorMessage("storage"),
};

/** 깬 노드 자동 체크. 계정을 기억하고 있으면 바로 쓰고, 아니면 처음 한 번 할 일을 알려 준다. */
function syncHtml(): string {
  if (!canSync())
    return `<section class="card node-sync"><h2>${icon("user")} 깬 노드 한꺼번에 체크하기</h2>
      <p>하나씩 체크하지 않아도 돼요. 처음 한 번만 <a href="#profile">내 진행도</a>에서 기록을 불러와 저장하면서 <b>이 기기에서 계정 ID 기억하기</b>를 켜 주세요. ${
        getProfile()?.missions?.nodes ? "지금은 전에 불러온 기록이 체크돼 있어요. ID를 기억해 두면" : "깬 노드가 자동으로 체크되고,"
      } 다음부터는 여기서 바로 할 수 있어요. (PC 계정)</p>
      <a class="btn" href="#profile">내 진행도 불러오기 →</a></section>`;
  return `<section class="card node-sync"><h2>${icon("user")} 깬 노드 한꺼번에 체크하기</h2>
    <ol>
      <li><button type="button" class="btn ghost" id="n-open">공식 프로필 열기 ↗</button></li>
      <li>새 탭에서 전체 선택하고 복사 <span class="muted"><span class="node-key">Windows <kbd>Ctrl</kbd>+<kbd>A</kbd> → <kbd>Ctrl</kbd>+<kbd>C</kbd></span> <span class="node-key">Mac <kbd>Cmd</kbd>+<kbd>A</kbd> → <kbd>Cmd</kbd>+<kbd>C</kbd></span> <span class="node-key">휴대폰은 길게 눌러 전체 선택 → 복사</span></span></li>
      <li><button type="button" class="btn" id="n-sync">복사한 기록으로 체크</button></li>
    </ol>
    <p class="pf-msg" id="n-sync-msg" role="status" aria-live="polite"></p>
    <p class="muted small">직접 체크한 노드는 지워지지 않아요. 방금 깬 노드는 공식 프로필에 늦게 나올 수 있어요. 체크를 해제한 노드도 기록에 있으면 다시 체크돼요. 잘 안 되면 <a href="#profile">내 진행도</a>에서 직접 붙여 넣을 수 있어요.</p>
  </section>`;
}

/** 화면을 그리고, 다른 화면으로 갈 때 부를 정리 함수를 돌려준다. */
export function renderNodes(root: HTMLElement): () => void {
  let done = doneNodes();
  const left = (nodes: StarNode[]) => nodes.filter((n) => !done.has(n.id)).length;
  const first = PLANETS.find((p) => left(p.nodes));
  const guide = findGuide("강철의 길, 중재 해금");

  root.innerHTML = `
    <div class="page-head"><h1>${icon("star")} 강철의 길 준비</h1><a class="pf-link" href="#profile">${icon("user")}내 진행도 →</a></div>
    <p class="muted">강철의 길은 별자리 지도를 거의 다 깨야 열리는 어려운 모드예요. 깬 노드(지도에 표시된 미션 지점)를 체크하면서 남은 곳을 확인하세요.</p>
    <section class="card node-sum">
      <div class="row between"><b id="n-total"></b><span class="muted" id="n-left" aria-live="polite"></span></div>
      <div class="bar"><i id="n-bar"></i></div>
    </section>
    ${syncHtml()}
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
      const all = arcs[i].querySelector<HTMLElement>("[data-all]")!;
      delete all.dataset.sure;
      all.textContent = n === p.nodes.length ? `${p.name} 체크 모두 해제` : `${p.name} 모두 완료로 체크`;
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
      // 데스크톱 앱에서는 confirm() 창이 뜨지 않아서, 한 번 더 누르는 것으로 확인한다.
      if (!on && b.dataset.sure === undefined) {
        b.dataset.sure = String(Date.now());
        b.textContent = `한 번 더 누르면 ${p.name} 체크를 모두 해제해요`;
        window.setTimeout(refresh, 5000);
        return;
      }
      // 실수로 빠르게 두 번 누른 것은 확인으로 보지 않는다.
      if (!on && Date.now() - Number(b.dataset.sure) < 600) return;
      // 이미 깬 노드는 빼고 저장한다. 불러온 기록까지 직접 체크한 것으로 바뀌면 다른 계정으로 바꿔도 남는다.
      // 다른 탭에서 방금 바뀌었을 수 있어서 저장된 기록을 다시 읽는다.
      const now = doneNodes();
      save(p.nodes.filter((n) => !on || !now.has(n.id)).map((n) => n.id), on);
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

  const say = (text: string, kind: "error" | "ok") => {
    const el = root.querySelector<HTMLElement>("#n-sync-msg")!;
    el.textContent = text;
    el.className = `pf-msg ${kind}`;
  };
  root.querySelector("#n-open")?.addEventListener("click", () => {
    const id = getRememberedId();
    if (!id) return say(SYNC_FAIL.setup, "error");
    say("", "ok");
    window.open(officialProfileUrl(id), "_blank", "noopener,noreferrer");
  });
  const sync = root.querySelector<HTMLButtonElement>("#n-sync");
  sync?.addEventListener("click", async () => {
    sync.disabled = true; // 붙여 넣기 허용을 묻는 동안 두 번 누르지 않게
    say("", "ok");
    try {
      const text = await readClipboard();
      if (!root.isConnected) return; // 그사이 다른 화면으로 갔으면 저장하지 않는다
      const r = syncNodes(text);
      if (!r.ok) return say(SYNC_FAIL[r.reason], "error");
      refresh();
      filter();
      say(`${r.added ? `새로 체크된 노드 ${r.added}곳` : "새로 체크할 노드가 없어요"} · ${r.left ? `남은 노드 ${r.left}곳` : "모두 완료!"}`, "ok");
    } catch (e) {
      const code = e instanceof ProfileError ? e.code : "bad-response";
      say(
        code === "clipboard"
          ? "복사한 내용을 읽지 못했어요. 아래 '내 진행도'에서 직접 붙여 넣어 주세요."
          : code === "mismatch"
            ? "기억해 둔 계정과 다른 계정의 기록이라 아무것도 바꾸지 않았어요. 계정을 바꾸려면 내 진행도에서 불러와 주세요."
            : errorMessage(code),
        "error",
      );
    } finally {
      sync.disabled = false;
    }
  });

  // 다른 탭에서 체크하거나 불러오면 이 화면도 맞춘다.
  const onStorage = () => {
    refresh();
    filter();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

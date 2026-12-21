// 기록 옮기기: 체크한 것과 불러온 진행도를 글자로 복사하거나 파일로 저장해서, 앱·다른 브라우저로 옮기거나 되살린다.
import { exportBackup, hasRecords, parseBackup, restoreBackup, type Backup } from "../../lib/progress";
import { errorMessage } from "../../lib/profile";
import { HERE, IN_APP } from "../../lib/in-app";
import { icon } from "../../icons";
import { fmt } from "./shared";

export function transferHtml(): string {
  return `<section class="card pf-move"><h2>${icon("scroll")} 기록 옮기기</h2>
    <p class="muted">직접 체크한 것과 불러온 진행도를 ${IN_APP ? "웹사이트에서 앱으로 가져오거나" : "앱이나 다른 브라우저로 옮기거나"}, 지워질 때를 대비해 보관할 수 있어요. 계정 ID는 들어가지 않아요.</p>
    <h3>내보내기</h3>
    <div class="row">
      <button type="button" class="btn" id="mv-copy">기록 복사</button>
      ${IN_APP ? "" : '<button type="button" class="btn ghost" id="mv-file">파일로 저장</button>'}
    </div>
    <textarea id="mv-out" rows="3" readonly hidden aria-label="내보낸 기록"></textarea>
    <p class="pf-msg" id="mv-out-msg" role="status" hidden></p>
    <h3>가져오기</h3>
    <p class="muted small">${IN_APP ? "웹사이트의 내 진행도에서" : "기록이 있는 곳의 내 진행도에서"} '기록 복사'를 누른 뒤 여기에 붙여 넣으세요 (Windows: Ctrl+V, Mac: Cmd+V).</p>
    <textarea id="mv-in" rows="3" autocomplete="off" spellcheck="false" placeholder="복사한 기록을 여기에 붙여 넣으세요" aria-label="가져올 기록"></textarea>
    <div class="row">
      <button type="button" class="btn" id="mv-read">붙여 넣은 기록 확인</button>
      <label class="btn ghost mv-pick">저장한 파일 고르기<input type="file" id="mv-pick" accept=".json,application/json,text/plain"/></label>
    </div>
    <p class="pf-msg" id="mv-in-msg" role="status" hidden></p>
    <div class="mv-confirm" id="mv-confirm" hidden>
      <p id="mv-what"></p>
      <div class="row"><button type="button" class="btn" id="mv-yes">이 기록으로 바꾸기</button><button type="button" class="btn ghost" id="mv-no">취소</button></div>
    </div>
  </section>`;
}

/** 가져올 기록에 무엇이 들어 있는지 한 줄로 */
export function describeBackup(b: Backup): string {
  const keys = Object.keys(b.progress);
  const nodes = new Set([...keys.filter((k) => k.startsWith("node:")).map((k) => k.slice(5)), ...(b.profile?.missions?.nodes ?? [])]).size;
  const checks = new Set([...keys.filter((k) => !k.startsWith("node:")), ...(b.profile?.quests ?? [])]).size;
  const rank = b.profile?.applyRank && b.profile.rank !== undefined ? b.profile.rank : b.mr;
  const gear = b.profile?.xp?.length ?? 0;
  return [`퀘스트·로드맵 ${fmt(checks)}개`, `깬 노드 ${fmt(nodes)}곳`, `랭크 ${rank}`, gear && `장비 경험치 ${fmt(gear)}개`].filter(Boolean).join(", ");
}

export function bindTransfer(root: HTMLElement, onRestored: () => void) {
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const say = (id: string, text: string, kind: "error" | "ok" = "error") => {
    const el = $(id);
    el.textContent = text;
    el.className = `pf-msg ${kind}`;
    el.hidden = !text;
  };
  const empty = () => {
    if (hasRecords()) return false;
    say("mv-out-msg", "아직 내보낼 기록이 없어요.");
    return true;
  };

  $("mv-copy").addEventListener("click", async () => {
    if (empty()) return;
    const text = exportBackup();
    const out = $<HTMLTextAreaElement>("mv-out");
    try {
      await navigator.clipboard.writeText(text);
      out.hidden = true;
      say("mv-out-msg", "기록을 복사했어요. 옮길 곳의 내 진행도 → 기록 옮기기에 붙여 넣으세요.", "ok");
    } catch {
      // 자동 복사가 막혀 있으면 직접 복사하게 글자를 골라 준다.
      out.value = text;
      out.hidden = false;
      out.focus();
      out.select();
      say("mv-out-msg", "자동으로 복사하지 못했어요. 위 글자를 모두 골라 직접 복사해 주세요 (Windows: Ctrl+C, Mac: Cmd+C).");
    }
  });
  root.querySelector("#mv-file")?.addEventListener("click", () => {
    if (empty()) return;
    const url = URL.createObjectURL(new Blob([exportBackup()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `warframe-guide-${new Date().toLocaleDateString("sv-SE")}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    say("mv-out-msg", "기록을 파일로 저장했어요. 다운로드 폴더를 확인해 주세요.", "ok");
  });

  let ready: Backup | null = null;
  const cancel = () => {
    ready = null;
    $("mv-confirm").hidden = true;
  };
  const read = (text: string) => {
    cancel();
    if (!text.trim()) return say("mv-in-msg", "먼저 복사한 기록을 붙여 넣어 주세요.");
    ready = parseBackup(text);
    if (!ready) return say("mv-in-msg", "길잡이에서 내보낸 기록이 아니거나 일부만 복사됐어요. '기록 복사'를 다시 눌러 전체를 붙여 넣어 주세요.");
    say("mv-in-msg", "");
    const when = new Date(ready.at).toLocaleString("ko-KR", { dateStyle: "long", timeStyle: "short" });
    $("mv-what").textContent = `${when}에 내보낸 기록이에요: ${describeBackup(ready)}.${hasRecords() ? ` 지금 ${HERE}에 있는 기록은 사라지고 이 기록으로 바뀌어요.` : ""}`;
    $("mv-confirm").hidden = false;
    $("mv-yes").focus();
  };
  $("mv-in").addEventListener("input", cancel);
  $("mv-read").addEventListener("click", () => read($<HTMLTextAreaElement>("mv-in").value));
  $("mv-pick").addEventListener("change", async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ""; // 같은 파일을 다시 골라도 읽게
    if (!file) return;
    const text = await file.text().catch(() => "?");
    if (root.contains($("mv-confirm"))) read(text);
  });
  $("mv-no").addEventListener("click", cancel);
  $("mv-yes").addEventListener("click", () => {
    if (!ready) return;
    if (!restoreBackup(ready)) return say("mv-in-msg", errorMessage("storage"));
    onRestored();
  });
}

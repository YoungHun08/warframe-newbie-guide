// 내 진행도: 공개 프로필을 불러와서 확인한 것만 이 브라우저에 저장하고, 퀘스트 순서·무기 성장과 연결한다.
// 닉네임·원본은 저장하지 않고, 계정 ID는 '기억하기'를 켰을 때만 저장한다. 프로필은 사용자가 복사한 내용만 읽는다.
export { questPicks, type QuestPick } from "./profile/review";
import { EXAMPLE_PROFILE } from "../content/profile-example";
import { cleanId, errorMessage, isValidPlayerId, officialProfileUrl, parseProfile, parseProfileText, ProfileError, readClipboard, type ParsedProfile, type ProfileErrorCode } from "../lib/profile";
import { xpRows } from "../lib/profile-items";
import { clearProfile, forgetId, getProfile, getRememberedId, rememberId, savedState, saveProfile, type ProfileUpdate } from "../lib/progress";
import { bindSearch } from "./profile/shared";
import { toReview, type Review, reviewHtml } from "./profile/review";
import { formHtml } from "./profile/input";
import { savedHtml } from "./profile/saved";
import { bindTransfer } from "./profile/transfer";

function showMsg(el: HTMLElement | null, text: string, kind: "error" | "info" | "ok" = "error") {
  if (!el) return;
  el.textContent = text;
  el.className = `pf-msg ${kind}`;
  el.hidden = !text;
}

// ---- 화면 ----

/** 화면을 그리고, 다른 화면으로 갈 때 부를 정리 함수를 돌려준다 (늦게 끝난 클립보드 읽기 무시). */
export function renderProfile(root: HTMLElement): () => void {
  let mode: "form" | "review" | "saved" = getProfile() ? "saved" : "form";
  let review: Review | null = null;
  let reviewState = ""; // 확인 화면을 열 때 저장돼 있던 기록
  let seq = 0; // 화면을 옮길 때마다 바뀌는 번호. 그 전에 시작한 클립보드 읽기 결과는 버린다.

  const go = (next: typeof mode) => {
    seq++;
    mode = next;
    draw();
    window.scrollTo(0, 0);
    // 화면이 통째로 바뀌므로 키보드·화면 낭독기 사용자를 새 제목으로 데려간다.
    const h1 = root.querySelector<HTMLElement>("h1");
    if (h1) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  };

  const startReview = (p: ParsedProfile, example: boolean, idMatched: boolean) => {
    reviewState = savedState();
    review = toReview(p, example, idMatched);
    go("review");
  };

  const fail = (e: unknown, msgEl: HTMLElement | null) => {
    const code: ProfileErrorCode = e instanceof ProfileError ? e.code : "bad-response";
    showMsg(msgEl, errorMessage(code));
    return code;
  };

  const restored = () => {
    go(getProfile() ? "saved" : "form");
    const note = document.createElement("p");
    note.setAttribute("role", "status");
    root.querySelector("h1")?.after(note);
    showMsg(note, "기록을 가져왔어요. 퀘스트 순서, 강철의 길, 무기 성장에서 바로 볼 수 있어요.", "ok");
  };

  const drawForm = () => {
    const savedId = getRememberedId();
    root.innerHTML = formHtml(!!getProfile(), savedId);
    bindTransfer(root, restored);
    const idEl = root.querySelector<HTMLInputElement>("#pf-id")!;
    const msg = root.querySelector<HTMLElement>("#pf-msg");
    const jsonMsg = root.querySelector<HTMLElement>("#pf-json-msg");

    root.querySelector('[data-act="show-saved"]')?.addEventListener("click", (e) => {
      e.preventDefault();
      go("saved");
    });

    root.querySelector("#pf-forget")?.addEventListener("click", () => {
      if (!forgetId()) return showMsg(msg, errorMessage("storage"));
      idEl.value = "";
      root.querySelector("#pf-remembered")?.remove();
      showMsg(msg, "기억해 둔 계정 ID를 지웠어요.", "ok");
    });

    idEl.addEventListener("input", () => {
      showMsg(msg, "");
      showMsg(jsonMsg, "");
    });

    root.querySelector("#pf-example")!.addEventListener("click", () => startReview(parseProfile(EXAMPLE_PROFILE), true, false));

    root.querySelector("#pf-open")!.addEventListener("click", () => {
      const id = cleanId(idEl.value);
      if (!isValidPlayerId(id)) return showMsg(msg, errorMessage(id ? "bad-id" : "empty-id"));
      showMsg(msg, "");
      window.open(officialProfileUrl(id), "_blank", "noopener,noreferrer");
    });

    /** 복사한 내용을 읽어 확인 화면으로. ID를 입력했으면 같은 계정인지도 확인한다. */
    const importText = (text: string) => {
      const id = cleanId(idEl.value);
      if (id && !isValidPlayerId(id)) throw new ProfileError("bad-id");
      startReview(parseProfileText(text, id || undefined), false, !!id);
    };

    const clip = root.querySelector<HTMLButtonElement>("#pf-clip")!;
    clip.addEventListener("click", async () => {
      const my = seq;
      clip.disabled = true; // 허용 여부를 묻는 동안 두 번 누르지 않게
      showMsg(jsonMsg, "");
      try {
        const text = await readClipboard();
        if (my === seq) importText(text);
      } catch (e) {
        if (my !== seq) return;
        if (fail(e, jsonMsg) === "clipboard") root.querySelector<HTMLDetailsElement>("#pf-json")!.open = true;
      } finally {
        clip.disabled = false;
      }
    });

    root.querySelector("#pf-parse")!.addEventListener("click", () => {
      const text = root.querySelector<HTMLTextAreaElement>("#pf-text")!;
      try {
        importText(text.value);
        text.value = ""; // 원본은 남기지 않는다
      } catch (e) {
        fail(e, jsonMsg);
      }
    });
  };

  const drawReview = (r: Review) => {
    root.innerHTML = reviewHtml(r);
    bindSearch(root, r.rows);
    const count = () => {
      root.querySelector("#pf-qcount")!.textContent = String(root.querySelectorAll("input[data-quest]:checked").length);
    };
    root.querySelectorAll("input[data-quest]").forEach((cb) => cb.addEventListener("change", count));
    const rankCb = root.querySelector<HTMLInputElement>('input[data-save="rank"]')!;
    const apply = root.querySelector<HTMLInputElement>("#pf-apply")!;
    rankCb.addEventListener("change", () => {
      apply.disabled = !rankCb.checked;
    });
    root.querySelector("#pf-back")!.addEventListener("click", () => {
      review = null;
      go(getProfile() ? "saved" : "form");
    });
    root.querySelector("#pf-save")!.addEventListener("click", () => {
      const msg = root.querySelector<HTMLElement>("#pf-save-msg");
      if (r.example) return showMsg(msg, "예시는 저장할 수 없어요.");
      const picked = (k: string) => !!root.querySelector<HTMLInputElement>(`input[data-save="${k}"]`)?.checked;
      const quests = [...root.querySelectorAll<HTMLInputElement>("input[data-quest]:checked")].map((c) => c.dataset.quest!);
      const u: ProfileUpdate = {};
      if (picked("rank")) u.rank = { value: r.rank, apply: apply.checked };
      if (picked("xp")) u.xp = r.rows.map((x) => ({ u: x.path, xp: x.xp }));
      if (picked("missions") && r.missions) u.missions = r.missions;
      if (quests.length) u.quests = quests;
      if (!u.rank && !u.xp && !u.missions && !u.quests) return showMsg(msg, "저장할 기록을 하나 이상 골라 주세요.");
      const relation = r.relation === "unknown" ? root.querySelector<HTMLInputElement>('input[name="pf-relation"]:checked')?.value : r.relation;
      if (!relation) {
        showMsg(msg, "이미 저장된 기록과 같은 계정인지 먼저 골라 주세요.");
        root.querySelector<HTMLInputElement>('input[name="pf-relation"]')!.focus();
        return;
      }
      // 확인하는 동안 다른 탭에서 계정이나 기록을 바꿨으면 두 계정이 섞일 수 있어서 저장하지 않는다.
      if (savedState() !== reviewState)
        return showMsg(msg, "확인하는 동안 다른 탭에서 저장된 기록이 바뀌었어요. 기록이 섞이지 않게 저장하지 않았어요. 이 화면을 새로 고친 뒤 다시 불러와 주세요.");
      if (!saveProfile(u, Date.now(), relation === "different")) return showMsg(msg, errorMessage("storage"));
      reviewState = savedState(); // 아래에서 ID 저장만 실패해도 다시 누를 수 있게
      // 기억하기를 켰으면 이 계정 ID만 저장하고, 껐으면 기억해 둔 ID를 지운다.
      const remember = root.querySelector<HTMLInputElement>("#pf-remember");
      if (remember) {
        if (!(remember.checked ? rememberId(r.accountId) : forgetId())) return showMsg(msg, errorMessage("storage"));
      }
      review = null;
      go("saved");
    });
    count();
  };

  const drawSaved = () => {
    root.innerHTML = savedHtml();
    bindTransfer(root, restored);
    const p = getProfile()!;
    const shown = savedState();
    // 다른 탭에서 바뀐 기록을 모르고 지우지 않게, 바뀌었으면 새 기록을 보여 주고 다시 묻는다.
    const changed = () => {
      if (savedState() === shown) return false;
      go(getProfile() ? "saved" : "form");
      const note = document.createElement("p");
      note.setAttribute("role", "alert");
      root.querySelector("h1")?.after(note);
      showMsg(note, "다른 탭에서 저장된 기록이 바뀌어서 아무것도 지우지 않았어요. 지금 저장된 기록을 확인해 주세요.");
      return true;
    };
    bindSearch(root, xpRows((p.xp ?? []).map((x) => ({ path: x.u, xp: x.xp }))).filter((r) => r.item));
    root.querySelector("#pf-again")!.addEventListener("click", () => go("form"));
    root.querySelector("#pf-forget")?.addEventListener("click", () => {
      if (changed()) return;
      if (!forgetId()) return showMsg(root.querySelector("#pf-forget-msg"), errorMessage("storage"));
      go("saved");
    });
    const box = root.querySelector<HTMLElement>("#pf-confirm")!;
    root.querySelector("#pf-clear")!.addEventListener("click", () => {
      box.hidden = false;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    root.querySelector("#pf-clear-no")!.addEventListener("click", () => (box.hidden = true));
    root.querySelector("#pf-clear-yes")!.addEventListener("click", () => {
      if (changed()) return;
      if (!clearProfile()) return showMsg(root.querySelector("#pf-clear-msg"), errorMessage("storage"));
      go("form");
    });
  };

  const draw = () => {
    if (mode === "review" && review) return drawReview(review);
    if (mode === "saved" && getProfile()) return drawSaved();
    mode = "form";
    drawForm();
  };

  draw();
  return () => {
    seq++;
  };
}

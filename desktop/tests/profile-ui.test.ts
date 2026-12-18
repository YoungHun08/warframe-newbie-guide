// @vitest-environment happy-dom
// '내 진행도' 화면: 조회 흐름, 중복 요청 차단, 취소, 검색·필터, 교차점, 퀘스트, 결과 지우기, 탭 이동.
// 모든 계정 데이터는 가상의 값이에요.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { filterRows, mountProfile, type ProfileController } from "../src/profile";
import { bindTabs } from "../src/tabs";
import { toView, type FetchLike } from "../src/lib/official-profile";
import { parseProfile } from "../../src/lib/profile";
import { FAKE_ID, officialJson } from "./fixtures";

vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: vi.fn(async () => {}) }));
vi.mock("@tauri-apps/plugin-http", () => ({
  fetch: vi.fn(async () => {
    throw new Error("기본 fetch는 테스트에서 쓰면 안 돼요");
  }),
}));

const okFetch = () => vi.fn<FetchLike>(async () => new Response(JSON.stringify(officialJson()), { status: 200, headers: { "content-type": "text/html" } }));
const flush = () => new Promise((r) => setTimeout(r, 0));

let root: HTMLElement;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
const type = (v: string) => {
  $<HTMLInputElement>("#pf-id").value = v;
};
const submit = () => $<HTMLFormElement>(".pf-form").dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
const visible = (sel: string) => !$(sel).hidden;

beforeEach(() => {
  document.body.innerHTML = '<section id="tab-profile"></section>';
  root = document.getElementById("tab-profile")!;
});

describe("조회 흐름", () => {
  it("처음 화면: 입력란, 안내, 도움말, 궤도 SVG", () => {
    mountProfile(root, { fetchImpl: okFetch() });
    expect($("h2").textContent).toBe("내 진행도 불러오기");
    expect($<HTMLInputElement>("#pf-id").placeholder).toBe("24자리 계정 ID 입력");
    expect(root.textContent).toContain("ID와 조회 결과는 앱에 저장하지 않습니다.");
    expect($("summary").textContent).toBe("계정 ID는 어디서 찾나요?");
    expect(root.querySelector("svg.pf-orbit")).not.toBeNull();
    expect(root.querySelector("img")).toBeNull(); // 외부 이미지 없음
    expect(visible(".pf-result")).toBe(false);
  });

  it("도움말: gid/_gid 구분, 보장 불가, 비밀번호·쿠키 공유 금지, 공식 홈페이지 열기", async () => {
    const openUrl = vi.fn();
    mountProfile(root, { fetchImpl: okFetch(), openUrl });
    const help = $(".pf-help").textContent!;
    expect(help).toContain("_gid");
    expect(help).toContain("gid");
    expect(help).toContain("보장할 수 없어요");
    expect(help).toContain("비밀번호");
    expect(help).toContain("쿠키 전체");
    $<HTMLButtonElement>(".pf-open-site").click();
    expect(openUrl).toHaveBeenCalledWith("https://www.warframe.com/ko/login");
  });

  it("Enter(제출) 한 번에 요청 한 번, 성공하면 ID를 지우고 결과 표시", async () => {
    const f = okFetch();
    const c = mountProfile(root, { fetchImpl: f, now: () => new Date(2026, 11, 18, 15, 30) });
    type(`  ${FAKE_ID.toUpperCase()} `);
    submit();
    expect(c.state()).toBe("loading");
    await vi.waitFor(() => expect(c.state()).toBe("done"));
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toContain(`playerId=${FAKE_ID}`);
    expect($<HTMLInputElement>("#pf-id").value).toBe("");
    expect(visible(".pf-result")).toBe(true);
    expect(visible(".pf-load")).toBe(false);
    expect($(".pf-rank").textContent).toBe("LR 3");
    // 닉네임은 글자 그대로 (HTML로 해석하지 않음)
    expect($(".pf-name").textContent).toBe("가상텐노<img src=x onerror=alert(1)>");
    expect(root.querySelector(".pf-name img")).toBeNull();
    expect($(".pf-when").textContent).toContain("PC 공개 프로필");
    const stat = (k: string) => $(`[data-stat="${k}"]`).textContent;
    expect([stat("frames"), stat("weapons"), stat("completed"), stat("steel"), stat("junctions")]).toEqual(["1", "6", "3", "1", "2"]);
    expect($(".pf-unknown").textContent).toContain("1개");
  });

  it("조회 중: 입력·버튼 비활성, 안내 문구, 취소 버튼, 중복 요청 차단", async () => {
    let release!: (r: Response) => void;
    const f = vi.fn<FetchLike>(() => new Promise<Response>((r) => (release = r)));
    const c = mountProfile(root, { fetchImpl: f });
    type(FAKE_ID);
    submit();
    submit();
    void c.load();
    $<HTMLButtonElement>(".pf-submit").click();
    expect(f).toHaveBeenCalledTimes(1);
    expect($<HTMLInputElement>("#pf-id").disabled).toBe(true);
    expect($<HTMLButtonElement>(".pf-submit").disabled).toBe(true);
    expect(visible(".pf-cancel")).toBe(true);
    expect(visible(".pf-status")).toBe(true);
    expect($(".pf-status").textContent).toBe("공식 프로필을 불러오고 있어요…");
    release(new Response(JSON.stringify(officialJson()), { status: 200 }));
    await vi.waitFor(() => expect(c.state()).toBe("done"));
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("취소하면 안내하고 다시 조회할 수 있다", async () => {
    const f = vi.fn<FetchLike>(
      (_u, init) => new Promise((_, rej) => init?.signal?.addEventListener("abort", () => rej(new Error("abort")))),
    );
    const c = mountProfile(root, { fetchImpl: f });
    type(FAKE_ID);
    submit();
    $<HTMLButtonElement>(".pf-cancel").click();
    await vi.waitFor(() => expect(c.state()).toBe("idle"));
    expect($(".pf-error").textContent).toBe("조회를 취소했어요.");
    expect($<HTMLInputElement>("#pf-id").disabled).toBe(false);
    expect($<HTMLInputElement>("#pf-id").value).toBe(FAKE_ID); // 실패·취소 때는 다시 시도할 수 있게 남긴다
    expect(visible(".pf-cancel")).toBe(false);
    submit();
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("입력 오류는 요청 없이 안내", async () => {
    const f = okFetch();
    mountProfile(root, { fetchImpl: f });
    type("");
    submit();
    expect($(".pf-error").textContent).toBe("워프레임 계정 ID를 입력해 주세요.");
    type("1234");
    submit();
    expect($(".pf-error").textContent).toContain("24자리");
    type("0123456789abcdef0123456z");
    submit();
    expect($(".pf-error").textContent).toContain("a~f");
    expect(f).not.toHaveBeenCalled();
  });

  it("서버 오류는 ID 없이 안내하고, 다른 탭 기능에 영향을 주지 않는다", async () => {
    const f = vi.fn<FetchLike>(async () => new Response("nope", { status: 429 }));
    const c = mountProfile(root, { fetchImpl: f });
    type(FAKE_ID);
    submit();
    await vi.waitFor(() => expect($(".pf-error").hidden).toBe(false));
    expect(c.state()).toBe("idle");
    expect($(".pf-error").textContent).toContain("429");
    expect($(".pf-error").textContent).not.toContain(FAKE_ID);
    expect(document.body.textContent).not.toContain("nope");
  });
});

describe("결과 상세", () => {
  let c: ProfileController;
  beforeEach(async () => {
    c = mountProfile(root, { fetchImpl: okFetch() });
    type(FAKE_ID);
    submit();
    await vi.waitFor(() => expect(c.state()).toBe("done"));
  });
  const names = () => [...root.querySelectorAll(".pf-equip .pf-eq b")].map((b) => b.textContent);

  it("장비 목록: 한국어 이름, 종류, 쉼표 경험치, 높은 순", () => {
    expect(names()[0]).toBe("라보스");
    const first = root.querySelector(".pf-equip .pf-eq")!;
    expect(first.querySelector("small")!.textContent).toBe("Lavos · 워프레임");
    expect(first.querySelector(".pf-xp")!.textContent).toBe("1,600,000 XP");
    expect($(".pf-count").textContent).toBe("7개 장비");
  });

  it("장비 종류 필터", () => {
    const sel = $<HTMLSelectElement>(".pf-cat");
    expect([...sel.options].map((o) => o.textContent)).toEqual(["모든 장비", "워프레임", "주무기", "보조무기", "근접무기", "아크건", "아크 근접무기", "센티넬 무기"]);
    const pick = (v: string) => {
      sel.value = v;
      sel.dispatchEvent(new Event("change"));
      return names();
    };
    expect(pick("frame")).toEqual(["라보스"]);
    expect(pick("primary")).toEqual(["시뮬러"]);
    expect(pick("secondary")).toEqual(["아크리드"]);
    expect(pick("melee")).toEqual(["태양과 달"]);
    expect(pick("archgun")).toEqual(["쿠바 아얀가"]);
    expect(pick("archmelee")).toEqual(["오노릭스"]);
    expect(pick("sentinel")).toEqual(["크라이오트라"]);
    expect(pick("all")).toHaveLength(7);
  });

  it("장비 검색: 한국어·영어, 결과 없음 안내", () => {
    const s = $<HTMLInputElement>(".pf-search");
    const find = (v: string) => {
      s.value = v;
      s.dispatchEvent(new Event("input"));
      return names();
    };
    expect(find("시뮬")).toEqual(["시뮬러"]);
    expect(find("simulor")).toEqual(["시뮬러"]);
    expect(find("SUN &")).toEqual(["태양과 달"]);
    expect(find("없는장비")).toEqual([]);
    expect($(".pf-equip").textContent).toContain("검색 결과가 없어요.");
    expect($(".pf-count").textContent).toBe("0개 장비");
  });

  it("상세 메뉴 전환과 교차점 배지", () => {
    expect(visible('[data-pane="equip"]')).toBe(true);
    $<HTMLButtonElement>('[data-sub="junctions"]').click();
    expect(visible('[data-pane="equip"]')).toBe(false);
    expect(visible('[data-pane="junctions"]')).toBe(true);
    expect([...root.querySelectorAll(".pf-badge")].map((b) => b.textContent)).toEqual(["금성", "화성"]);
  });

  it("완료 추정 퀘스트: 개수, 이름, 근거, 안내 문구", () => {
    $<HTMLButtonElement>('[data-sub="quests"]').click();
    expect(visible('[data-pane="quests"]')).toBe(true);
    expect($(".pf-quest-note").textContent).toBe("공개 프로필에는 퀘스트 완료 목록이 없어요. 아래 단서는 게임에서 직접 확인해 주세요.");
    const items = [...root.querySelectorAll(".pf-quest")].map((li) => [li.querySelector("b")!.textContent, li.querySelector("span")!.textContent]);
    expect($(".pf-quest-count").textContent).toBe(`완료 추정 퀘스트 ${items.length}개`);
    expect(items).toContainEqual(["두 번째 꿈", "퀘스트 완료 도전 과제를 달성했어요."]);
    expect(items.find(([n]) => n === "내면의 전쟁")![1]).toContain("퀼 신디케이트");
    expect(items.find(([n]) => n === "새로운 전쟁")![1]).toContain("보상 칭호");
  });

  it("결과 지우기: 결과·입력값 제거, 처음 화면으로", () => {
    $<HTMLButtonElement>(".pf-clear").click();
    expect(c.state()).toBe("idle");
    expect(visible(".pf-result")).toBe(false);
    expect(visible(".pf-load")).toBe(true);
    expect(visible(".pf-help")).toBe(true);
    expect($<HTMLInputElement>("#pf-id").value).toBe("");
    expect(root.querySelectorAll(".pf-eq, .pf-badge, .pf-quest")).toHaveLength(0);
    expect($(".pf-name").textContent).toBe("");
    expect(root.textContent).not.toContain("가상텐노");
  });
});

describe("빈 상태", () => {
  it("기록이 하나도 없는 프로필도 화면이 깨지지 않는다", async () => {
    const empty = officialJson({ LoadOutInventory: {}, Missions: [], ChallengeProgress: [], UnlockedOperator: false, Affiliations: [] });
    const f = vi.fn<FetchLike>(async () => new Response(JSON.stringify(empty), { status: 200 }));
    const c = mountProfile(root, { fetchImpl: f });
    type(FAKE_ID);
    submit();
    await vi.waitFor(() => expect(c.state()).toBe("done"));
    expect($(".pf-equip").textContent).toContain("경험치 기록이 있는 장비가 없어요.");
    expect($(".pf-junctions").textContent).toContain("통과한 교차점 기록이 없어요.");
    expect($(".pf-quests").textContent).toContain("단서가 없어요");
    expect($(".pf-quest-count").textContent).toBe("완료 추정 퀘스트 0개");
  });
});

describe("filterRows", () => {
  it("종류와 검색어를 함께 적용", () => {
    const rows = toView(parseProfile(officialJson(), FAKE_ID)).rows;
    expect(filterRows(rows, "", "all")).toHaveLength(7);
    expect(filterRows(rows, "lavos", "frame")).toHaveLength(1);
    expect(filterRows(rows, "lavos", "primary")).toHaveLength(0);
  });
});

describe("탭 이동 후 기존 기능 유지", () => {
  it("실제 index.html: 메뉴 순서, 탭 전환, 다른 탭 내용과 진행도 결과가 그대로 남음", async () => {
    const html = readFileSync(join(import.meta.dirname, "..", "index.html"), "utf8");
    document.body.innerHTML = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
    const navText = [...document.querySelectorAll(".top nav button")].map((b) => b.textContent!.trim());
    expect(navText).toEqual(["지금 현황", "내 진행도", "알림 설정", "시세 검색"]);

    bindTabs(document);
    root = document.getElementById("tab-profile")!;
    const c = mountProfile(root, { fetchImpl: okFetch() });
    const priceBtn = document.getElementById("open-price")!;
    const priceClick = vi.fn();
    priceBtn.addEventListener("click", priceClick);
    document.getElementById("baro")!.textContent = "바로 정보";

    const tab = (t: string) => document.querySelector<HTMLButtonElement>(`.tab[data-tab="${t}"]`)!.click();
    const shown = () => [...document.querySelectorAll<HTMLElement>(".tab-panel")].filter((p) => !p.hidden).map((p) => p.id);

    expect(shown()).toEqual(["tab-status"]);
    tab("profile");
    expect(shown()).toEqual(["tab-profile"]);
    expect(document.querySelector(".tab.active")!.textContent).toBe("내 진행도");

    type(FAKE_ID);
    submit();
    await vi.waitFor(() => expect(c.state()).toBe("done"));
    // 진행도 결과의 상세 메뉴(.pf-sub)는 상단 탭과 섞이지 않는다
    $<HTMLButtonElement>('[data-sub="quests"]').click();
    expect(shown()).toEqual(["tab-profile"]);

    tab("settings");
    expect(shown()).toEqual(["tab-settings"]);
    expect(document.querySelector("#settings-form [name=platform]")).not.toBeNull();
    tab("status");
    expect(shown()).toEqual(["tab-status"]);
    expect(document.getElementById("baro")!.textContent).toBe("바로 정보");
    tab("profile");
    expect(c.state()).toBe("done"); // 앱이 켜져 있는 동안 메모리에 남음
    expect($(".pf-rank").textContent).toBe("LR 3");

    priceBtn.click(); // 시세 검색 버튼은 탭이 아니라 창 열기 버튼 그대로
    expect(priceClick).toHaveBeenCalledTimes(1);
    expect(shown()).toEqual(["tab-profile"]);
  });
});

// 팔기 전에 확인: 재료로 쓰이는 무기, 지금 파밍 가능한 프라임, 시세 검색 링크.
import tables from "../data/tables.json";
import { norm } from "../lib/guides";
import { ITEMS, marketUrl } from "../lib/items";
import { $, esc } from "../ui";
import { materials, searchWeapons } from "../lib/materials";
import { icon } from "../icons";

interface PrimeGroup {
  status: string;
  category: string;
  items: string[];
}
const PRIMES = tables.primes as { checked: string; nextResurgence: string | null; groups: PrimeGroup[] };

const primeStyle: Record<string, string> = {
  "영구 미단종": "sell", "단종 예정순": "check", "프라임 레전드 (상시)": "sell", "리서전스 (복각)": "returning",
  "바로 키티어 전용 성유물": "trader", "바로 키티어가 완제품 판매 (성유물 X)": "trader",
  "성유물 없이 얻는 프라임": "check",
};

const STATUS_HELP: Record<string, string> = {
  "영구 미단종": "언제든 성유물로 파밍할 수 있어요. 닉스·발키르·세르노스·히코우·벤카·신도는 레일잭 미션의 보관함에서 나오는 성유물이 필요해요.",
  "단종 예정순": "지금은 성유물로 얻을 수 있어요. 새 프라임이 나올 때마다 앞에 있는 것부터 단종되니, 앞쪽 것이 필요하면 서두르세요.",
  "프라임 레전드 (상시)": "단종되지 않게 새로 풀린 예전 프라임이에요. 성유물은 '타우' 퀘스트까지 끝내야 갈 수 있는 페리타에서 나와서, 뉴비는 플레이어와 거래하는 편이 빨라요.",
  "리서전스 (복각)": "프라임 리서전스(복각)로 잠깐 다시 얻을 수 있어요.",
  "바로 키티어 전용 성유물": "새 성유물은 바로 키티어(2주마다 오는 상인)가 가져올 때만 살 수 있어요.",
  "바로 키티어가 완제품 판매 (성유물 X)": "바로 키티어가 가끔 완제품으로 팔아요. 올 때마다 파는 물건이 달라요.",
  "성유물 없이 얻는 프라임": "성유물이 아니라 후반 콘텐츠에서 얻어요. 워 프라임은 '옥빛의 그림자: 성좌들', 나머지는 '옛 평화' 퀘스트를 끝낸 뒤에 도전할 수 있어요.",
};

const RESURGENCE = "리서전스 (복각)";

/** "2026-12-11" 같은 교체 날짜가 지났으면 true. 교체 당일까지는 아직 맞는 목록으로 본다. */
export function isPast(day: string | null, now = Date.now()): boolean {
  const t = day ? Date.parse(day) : NaN;
  return Number.isFinite(t) && now >= t + 24 * 3600_000;
}

export function renderTools(root: HTMLElement) {
  const outdated = isPast(PRIMES.nextResurgence);
  root.innerHTML = `
    <h1>${icon("tag")} 팔기 전에 확인</h1>
    <section class="card">
      <input id="mq" type="search" aria-label="무기 이름 검색" placeholder="무기 이름 검색 · 라토, 브래튼, Lex" />
      <p class="muted small">제작 재료 기준이에요. 팔기 전 숙련도와 재획득 난이도도 확인하세요.</p>
      <div id="results" aria-live="polite"></div>
      <details><summary>전체 목록 보기 · 재료 무기 ${materials.length}개</summary>
        <table class="mat"><thead><tr><th>보관할 무기</th><th>제작 경로와 메모</th></tr></thead><tbody>
          ${materials.map((m) => `<tr><td>${esc(m.material)}</td><td>${[...m.targets, ...m.memo].map(esc).join(", ")}</td></tr>`).join("")}
        </tbody></table>
      </details>
    </section>

    <section class="card">
      <h2>프라임 획득 현황${outdated ? " (갱신 필요)" : ""}</h2>
      ${
        outdated
          ? `<p class="note warn">${icon("warn")}<span>이 표는 <b>${esc(PRIMES.checked)}</b>에 확인한 거예요. 그 뒤로 프라임 리서전스(복각)와 단종 목록이 바뀌었을 수 있으니 게임에서 꼭 확인해 주세요.</span></p>`
          : PRIMES.nextResurgence
            ? `<p>다음 프라임 리서전스(복각) 교체일 · <b>${esc(PRIMES.nextResurgence)}</b> <span class="muted small">(${esc(PRIMES.checked)} 확인)</span></p>`
            : ""
      }
      <div id="primes"></div>
      <p class="muted small">${outdated ? `여기에 없는 프라임도 ${esc(PRIMES.checked)} 이후에 다시 풀렸을 수 있어요.` : "여기에 없는 프라임은 지금 단종된 거예요."} 단종된 성유물도 이미 갖고 있거나 거래로 사서 열면 얻을 수 있어요. 출처: 공식 드랍 테이블(warframestat.us)과 공식 위키</p>
    </section>

    <section class="card">
      <h2>시세 검색</h2>
      <p class="muted">아이템을 고르면 warframe.market의 시세 페이지가 새 창으로 열려요.</p>
      <input id="pq" type="search" aria-label="시세를 볼 아이템 이름 검색" placeholder="아이템 이름 (한글 또는 영어), 예: 애쉬 프라임 세트" />
      <ul id="pres" class="plain"></ul>
    </section>`;

  const input = $<HTMLInputElement>("#mq", root);
  const results = $("#results", root);
  input.addEventListener("input", () => {
    const found = searchWeapons(input.value);
    results.innerHTML = found.slice(0, 12).map(({ name, material, status }) => `
      <article class="sale-card">
        <div class="row between"><b>${esc(name)}</b><span class="state ${status}">${
          status === "keep" ? "팔지 마세요" : status === "check" ? "제작 경로 확인" : "제작 재료 아님"
        }</span></div>
        ${material ? material.targets.map((t) => `<span class="tag">→ ${esc(t)}</span>`).join("") +
          material.memo.map((m) => `<small>${esc(m)}</small>`).join("") :
          `<small>${status === "check" ? "제작 경로에 등장해요. 전체 목록에서 확인하세요." : "재료 목록에는 없어요. 팔기 전에 랭크 30까지 키웠는지, 다시 구하기 쉬운지 확인하세요. 브래튼·라토 같은 기본 무기는 나중에 인카논으로 강해질 수 있어요."}</small>`}
      </article>`).join("");
    if (found.length > 12) results.insertAdjacentHTML("beforeend", "12개까지만 표시해요. 이름을 더 입력하세요.");
    if (input.value.trim() && !found.length) results.textContent = "목록에서 찾지 못했어요. 판매 전 게임에서 확인하세요.";
  });

  const statuses = [...new Set(PRIMES.groups.map((g) => g.status))];
  $("#primes", root).innerHTML = statuses
    .map((s) => {
      const groups = PRIMES.groups.filter((g) => g.status === s && g.items.length);
      if (!groups.length) return "";
      return `<div class="prime-group"><h3><span class="state ${primeStyle[s]}">${esc(s)}</span>${outdated && s === RESURGENCE ? ' <span class="tag warn">지난 목록</span>' : ""}</h3><p class="muted small">${esc(STATUS_HELP[s] ?? "")}</p>
        ${groups.map((g) => `<p><span class="tag">${esc(g.category)}</span> ${g.items.map((name) => `<span class="state ${primeStyle[s]}">${esc(name)}</span>`).join(" ")}</p>`).join("")}</div>`;
    })
    .join("");

  $<HTMLInputElement>("#pq", root).addEventListener("input", (e) => {
    const n = norm((e.target as HTMLInputElement).value);
    const found = n ? ITEMS.filter((i) => norm(i.k).includes(n) || norm(i.e).includes(n)).slice(0, 12) : [];
    $("#pres", root).innerHTML = found
      .map((i) => `<li><a href="${marketUrl(i.s)}" target="_blank" rel="noreferrer">${esc(i.k)}</a> <span class="muted small">${esc(i.e)}</span></li>`)
      .join("") || (n ? '<li class="muted">찾는 아이템이 없어요. 이름을 다시 확인해 주세요.</li>' : "");
  });
}

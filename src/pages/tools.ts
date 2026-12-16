// 팔기 전에 확인: 재료로 쓰이는 무기, 지금 파밍 가능한 프라임, 시세 검색 링크.
import tables from "../data/tables.json";
import { norm } from "../lib/guides";
import { ITEMS, marketUrl } from "../lib/items";
import { $, esc } from "../ui";

interface Material {
  material: string;
  usedFor: string[];
}
interface PrimeGroup {
  status: string;
  category: string;
  items: string[];
}
const MATERIALS = tables.materials as Material[];
const PRIMES = tables.primes as { nextResurgence: string | null; groups: PrimeGroup[] };

const STATUS_HELP: Record<string, string> = {
  "영구 미단종": "언제든 성유물로 파밍할 수 있어요.",
  "단종 예정순": "곧 성유물 드랍이 끝나요. 앞에 있을수록 먼저 단종돼요. 필요하면 서두르세요.",
  "리서전스 (복각)": "지금 프라임 리서전스(복각)로 잠깐 다시 얻을 수 있어요.",
  "바로 키티어 전용 성유물": "바로 키티어(2주마다 오는 상인)에게서만 구할 수 있어요.",
};

export function renderTools(root: HTMLElement) {
  root.innerHTML = `
    <h1>팔기 전에 확인</h1>
    <section class="card">
      <h2>이 무기, 팔아도 될까?</h2>
      <p class="muted">다른 무기를 만들 때 재료로 들어가는 무기들이에요. 팔거나 녹이면 다시 구해야 하니, 결과 무기를 만들 때까지 보관하세요.</p>
      <input id="mq" type="search" placeholder="무기 이름 검색 (예: 라토, 바이퍼)" />
      <table class="mat"><thead><tr><th>재료 무기 (팔지 말기)</th><th>이걸로 만드는 것</th></tr></thead><tbody id="mats"></tbody></table>
    </section>

    <section class="card">
      <h2>지금 파밍할 수 있는 프라임</h2>
      ${PRIMES.nextResurgence ? `<p>다음 프라임 리서전스(복각) 교체: <b>${esc(PRIMES.nextResurgence)}</b> <span class="muted small">(시트 기준, 지난 날짜면 시트가 아직 갱신되지 않은 거예요)</span></p>` : ""}
      <div id="primes"></div>
      <p class="muted small">"파밍 가능"은 해당 프라임이 나오는 성유물을 지금 얻을 수 있다는 뜻이에요. 단종된 성유물도 이미 갖고 있거나 거래로 사서 열면 얻을 수 있어요.</p>
    </section>

    <section class="card">
      <h2>시세 검색</h2>
      <p class="muted">아이템을 고르면 warframe.market의 시세 페이지가 새 창으로 열려요.</p>
      <input id="pq" type="search" placeholder="아이템 이름 (한글 또는 영어), 예: 애쉬 프라임 세트" />
      <ul id="pres" class="plain"></ul>
    </section>`;

  const drawMats = (f: string) => {
    const n = norm(f);
    $("#mats", root).innerHTML = MATERIALS.filter((m) => !n || norm(m.material + m.usedFor.join(" ")).includes(n))
      .map((m) => `<tr><td><b>${esc(m.material)}</b></td><td>${m.usedFor.map(esc).join(", ")}</td></tr>`)
      .join("") || `<tr><td colspan="2" class="muted">목록에 없어요. 재료로 쓰이지 않는 무기일 가능성이 높아요.</td></tr>`;
  };
  $<HTMLInputElement>("#mq", root).addEventListener("input", (e) => drawMats((e.target as HTMLInputElement).value));
  drawMats("");

  const statuses = [...new Set(PRIMES.groups.map((g) => g.status))];
  $("#primes", root).innerHTML = statuses
    .map((s) => {
      const groups = PRIMES.groups.filter((g) => g.status === s && g.items.length);
      if (!groups.length) return "";
      return `<div class="prime-group"><h3>${esc(s)}</h3><p class="muted small">${esc(STATUS_HELP[s] ?? "")}</p>
        ${groups.map((g) => `<p><span class="tag">${esc(g.category)}</span> ${g.items.map(esc).join(", ")}</p>`).join("")}</div>`;
    })
    .join("");

  $<HTMLInputElement>("#pq", root).addEventListener("input", (e) => {
    const n = norm((e.target as HTMLInputElement).value);
    const found = n ? ITEMS.filter((i) => norm(i.k).includes(n) || norm(i.e).includes(n)).slice(0, 12) : [];
    $("#pres", root).innerHTML = found
      .map((i) => `<li><a href="${marketUrl(i.s)}" target="_blank" rel="noreferrer">${esc(i.k)}</a> <span class="muted small">${esc(i.e)}</span></li>`)
      .join("");
  });
}

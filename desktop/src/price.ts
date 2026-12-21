import { esc } from "@web/lib/format";
// 시세 검색 창: warframe.market 아이템 목록을 한 번 받아 두고, 선택한 아이템의 시세를 보여준다.

import { fetch } from "@tauri-apps/plugin-http";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { openUrl } from "@tauri-apps/plugin-opener";
import { getPrice, loadItems, marketUrl, searchItems, type MarketItem } from "./lib/market";
import { latestOnly } from "../../src/lib/latest";

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
let items: MarketItem[] = [];
let current: MarketItem | undefined;
// 아이템을 빠르게 바꾸면 이전 아이템의 결과나 오류가 늦게 올 수 있다. 마지막 것만 보여 준다.
const requests = latestOnly();

const plat = (n?: number) => (n === undefined ? "-" : `${n} 플래티넘`);
const STATUS_KO: Record<string, string> = { ingame: "게임 중", online: "온라인" };

function showResults() {
  const found = searchItems(items, $<HTMLInputElement>("#q").value);
  $("#results").innerHTML = found
    .map((it, i) => `<li><button data-i="${i}">${esc(it.ko)} <span class="muted small">${esc(it.en)}</span></button></li>`)
    .join("");
  $("#results")
    .querySelectorAll<HTMLButtonElement>("button")
    .forEach((b) => b.addEventListener("click", () => void pick(found[+b.dataset.i!])));
}

async function pick(it: MarketItem) {
  current = it;
  const req = requests.start();
  $("#results").innerHTML = "";
  $("#detail").hidden = false;
  $("#d-name").textContent = it.ko;
  for (const id of ["#d-low", "#d-avg", "#d-median"]) $(id).textContent = "...";
  $("#d-sellers").innerHTML = "";
  $("#d-volume").textContent = "";
  try {
    const p = await getPrice(it.slug, fetch, req.signal);
    if (!req.isCurrent()) return;
    $("#d-low").textContent = plat(p.lowestIngame);
    $("#d-avg").textContent = plat(p.avgTop5);
    $("#d-median").textContent = plat(p.median48h);
    $("#d-volume").textContent = p.volume48h !== undefined ? `최근 48시간 거래 ${p.volume48h}건` : "최근 거래 통계 없음";
    $("#d-sellers").innerHTML =
      p.sellers.map((s) => `<li><b>${esc(String(s.platinum))}p</b> ${esc(String(s.name))} <span class="muted small">${esc(STATUS_KO[s.status] ?? String(s.status))}</span></li>`).join("") ||
      `<li class="muted">지금 접속 중인 판매자가 없어요.</li>`;
  } catch (e) {
    if (!req.isCurrent()) return;
    $("#d-volume").textContent = `시세를 불러오지 못했어요. (${e instanceof Error ? e.message : e})`;
  }
}

let loading = false;
/** 아이템 목록을 불러온다. 켤 때 인터넷이 안 됐어도 창을 다시 열거나 '다시 시도'를 누르면 불러온다. */
async function loadList() {
  if (loading || items.length) return;
  loading = true;
  $("#retry").hidden = true;
  $("#status").textContent = "아이템 목록을 불러오는 중...";
  try {
    items = await loadItems(fetch);
    $("#status").textContent = `${items.length.toLocaleString()}개 아이템 검색 가능`;
    if ($<HTMLInputElement>("#q").value.trim()) showResults();
  } catch (e) {
    $("#status").textContent = `아이템 목록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요. (${e instanceof Error ? e.message : e})`;
    $("#retry").hidden = false;
  } finally {
    loading = false;
  }
}

async function init() {
  const q = $<HTMLInputElement>("#q");
  q.addEventListener("input", showResults);
  q.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $<HTMLButtonElement>("#results button")?.click();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") void getCurrentWindow().hide();
  });
  $("#d-open").addEventListener("click", () => current && void openUrl(marketUrl(current.slug)));
  // 창이 다시 보일 때 바로 입력할 수 있게
  void getCurrentWindow().onFocusChanged(({ payload }) => {
    if (payload) {
      q.focus();
      q.select();
      void loadList();
    }
  });
  $("#retry").addEventListener("click", () => void loadList());
  await loadList();
}

void init();

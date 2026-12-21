// warframe.market 공개 API로 아이템 검색과 시세 조회.
// API 이용 규칙상 초당 3회 이하로만 호출한다 (사용자가 버튼을 누를 때만 호출).

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const API = "https://api.warframe.market";
/** warframe.market는 User-Agent가 없거나 일반 라이브러리 이름이면 403을 돌려준다. */
export const USER_AGENT = "wf-newbie-alert/0.1 (desktop app)";

export interface MarketItem {
  slug: string;
  en: string;
  ko: string;
  thumb?: string;
}

export interface Order {
  platinum: number;
  quantity: number;
  user: { ingameName: string; status: string; reputation: number };
}

export interface PriceSummary {
  /** 게임 접속 중인 판매자의 최저가 */
  lowestIngame?: number;
  /** 최저가 판매자 5명의 평균 */
  avgTop5?: number;
  sellers: { name: string; platinum: number; status: string }[];
  /** 최근 48시간 거래 중앙값과 거래량 (통계가 없으면 undefined) */
  median48h?: number;
  volume48h?: number;
}

export async function loadItems(fetchFn: FetchLike): Promise<MarketItem[]> {
  const res = await fetchFn(`${API}/v2/items`, { headers: { Language: "ko", Platform: "pc", "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`아이템 목록 조회 실패 (HTTP ${res.status})`);
  const body = (await res.json()) as {
    data: { slug: string; i18n: Record<string, { name: string; thumb?: string }> }[];
  };
  return body.data.map((d) => ({
    slug: d.slug,
    en: d.i18n.en?.name ?? d.slug,
    ko: d.i18n.ko?.name ?? d.i18n.en?.name ?? d.slug,
    thumb: d.i18n.en?.thumb,
  }));
}

/** 한글/영어 이름에서 검색. 앞에서부터 맞는 것을 먼저 보여준다. */
export function searchItems(items: MarketItem[], query: string, limit = 12): MarketItem[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return [];
  const qNoSpace = q.replace(/ /g, "");
  const scored: { item: MarketItem; score: number }[] = [];
  for (const item of items) {
    const ko = item.ko.toLowerCase();
    const en = item.en.toLowerCase();
    let score = -1;
    if (ko === q || en === q) score = 0;
    else if (ko.startsWith(q) || en.startsWith(q)) score = 1;
    else if (ko.includes(q) || en.includes(q)) score = 2;
    else if (ko.replace(/ /g, "").includes(qNoSpace)) score = 3;
    if (score >= 0) scored.push({ item, score });
  }
  scored.sort((a, b) => a.score - b.score || a.item.ko.length - b.item.ko.length);
  return scored.slice(0, limit).map((s) => s.item);
}

export function summarize(sell: Order[]): Omit<PriceSummary, "median48h" | "volume48h"> {
  const active = sell
    // 외부 응답이라 가격이 정말 숫자인지 확인한다
    .filter((o) => Number.isFinite(o.platinum) && (o.user.status === "ingame" || o.user.status === "online"))
    .sort((a, b) => a.platinum - b.platinum);
  const ingame = active.filter((o) => o.user.status === "ingame");
  const top5 = active.slice(0, 5);
  return {
    lowestIngame: ingame[0]?.platinum,
    avgTop5: top5.length ? Math.round(top5.reduce((s, o) => s + o.platinum, 0) / top5.length) : undefined,
    sellers: top5.map((o) => ({ name: o.user.ingameName, platinum: o.platinum, status: o.user.status })),
  };
}

export async function getPrice(slug: string, fetchFn: FetchLike): Promise<PriceSummary> {
  const res = await fetchFn(`${API}/v2/orders/item/${encodeURIComponent(slug)}/top`, {
    headers: { Platform: "pc", Crossplay: "true", "User-Agent": USER_AGENT },
  });
  if (!res.ok) throw new Error(`시세 조회 실패 (HTTP ${res.status})`);
  const body = (await res.json()) as { data: { sell: Order[] } };
  const summary: PriceSummary = summarize(body.data.sell ?? []);

  try {
    const st = await fetchFn(`${API}/v1/items/${encodeURIComponent(slug)}/statistics`, { headers: { "User-Agent": USER_AGENT } });
    if (st.ok) {
      const j = (await st.json()) as {
        payload: { statistics_closed: { "48hours": { median: number; volume: number }[] } };
      };
      const rows = j.payload.statistics_closed["48hours"] ?? [];
      if (rows.length) {
        summary.volume48h = rows.reduce((s, r) => s + r.volume, 0);
        const sorted = rows.map((r) => r.median).sort((a, b) => a - b);
        summary.median48h = sorted[Math.floor(sorted.length / 2)];
      }
    }
  } catch {
    // 통계는 없어도 최저가만으로 충분하다.
  }
  return summary;
}

export const marketUrl = (slug: string) => `https://warframe.market/items/${slug}`;

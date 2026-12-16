// 오디스 코덱스(커뮤니티 공략 목록 시트)에서 뽑은 공략 링크 목록과 검색.
import raw from "../data/guides.json";

export interface Guide {
  /** 시트의 탭 이름 */
  tab: string;
  /** 탭 안의 큰 분류 (예: "🍼 기초 가이드", 워프레임 이름) */
  cat: string;
  /** 작은 분류 (예: "메인 퀘스트") */
  sub: string;
  title: string;
  /** "2025.05.01" 형식, 없을 수 있음 */
  date: string;
  url: string;
}

export const GUIDES: Guide[] = raw as Guide[];
export const TABS = [...new Set(GUIDES.map((g) => g.tab))];

/** 띄어쓰기, 대소문자, 기호를 무시하고 비교하기 위한 정규화 */
export const norm = (s: string) => s.toLowerCase().replace(/[\s()[\]{}.,·/\-_|★※❗]+/g, "");

export function parseDate(d: string): number | undefined {
  const m = d.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : undefined;
}

/** 2년 넘은 글은 게임 변경으로 내용이 바뀌었을 수 있다. */
export function isOld(g: Guide, now = Date.now()): boolean {
  const t = parseDate(g.date);
  return t !== undefined && now - t > 2 * 365 * 24 * 3600 * 1000;
}

export interface GuideQuery {
  text?: string;
  tab?: string;
  cat?: string;
  sort?: "sheet" | "newest";
}

export function searchGuides(list: Guide[], q: GuideQuery): Guide[] {
  const words = (q.text ?? "").split(/\s+/).map(norm).filter(Boolean);
  let out = list.filter(
    (g) =>
      (!q.tab || g.tab === q.tab) &&
      (!q.cat || g.cat === q.cat) &&
      words.every((w) => norm(`${g.title} ${g.cat} ${g.sub}`).includes(w)),
  );
  if (q.sort === "newest") out = [...out].sort((a, b) => (parseDate(b.date) ?? 0) - (parseDate(a.date) ?? 0));
  return out;
}

/** 제목 일부로 공략 하나를 찾는다 (로드맵에서 사용). 없으면 undefined. */
export function findGuide(titlePart: string, list = GUIDES): Guide | undefined {
  const n = norm(titlePart);
  return list.find((g) => norm(g.title).includes(n));
}

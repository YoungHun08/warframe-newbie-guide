import type { Guide } from "./guides";

export function parseDate(d: string): number | undefined {
  const m = d.match(/^(\d{4})\.(\d{1,2})\.(\d{1,2})/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : undefined;
}

/** 2년 넘은 글은 게임 변경으로 내용이 바뀌었을 수 있다. */
export function isOld(g: Guide, now = Date.now()): boolean {
  const t = parseDate(g.date);
  return t !== undefined && now - t > 2 * 365 * 24 * 3600 * 1000;
}

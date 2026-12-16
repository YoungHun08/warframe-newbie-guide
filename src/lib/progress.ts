// 체크리스트 진행 상황을 브라우저(localStorage)에 저장한다. 서버로 보내지 않는다.
const KEY = "wfng-progress-v1";

function read(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const isDone = (id: string) => !!read()[id];

export function setDone(id: string, done: boolean) {
  const p = read();
  if (done) p[id] = true;
  else delete p[id];
  localStorage.setItem(KEY, JSON.stringify(p));
}

export const countDone = (ids: string[]) => ids.filter(isDone).length;

// 무기 성장 화면에서 고른 내 마스터리 랭크 (0~30). 저장이 막혀도 화면이 깨지지 않게 한다.
const MR_KEY = "wfng-mr";

export function getMr(): number {
  try {
    const n = Number(localStorage.getItem(MR_KEY));
    return Number.isInteger(n) && n >= 0 && n <= 30 ? n : 0;
  } catch {
    return 0;
  }
}

export function setMr(mr: number) {
  const n = Math.min(30, Math.max(0, Math.round(Number(mr) || 0)));
  try {
    localStorage.setItem(MR_KEY, String(n));
  } catch {
    /* 저장이 막힌 환경: 이번 화면에서만 쓴다 */
  }
}

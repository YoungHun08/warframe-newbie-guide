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

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function left(iso: string): string {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "곧";
  return duration(Math.round(ms / 60000));
}

/** 분 → "1일 2시간 3분", 딱 떨어지면 "2시간" */
export function duration(m: number): string {
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  return [d && `${d}일`, h && `${h}시간`, (mm || !m) && `${mm}분`].filter(Boolean).join(" ");
}

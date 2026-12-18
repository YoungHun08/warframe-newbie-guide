// 간단한 선 아이콘 모음 (인라인 SVG). 외부 아이콘 폰트 없이 쓰기 위해 직접 그렸다.
const P: Record<string, string> = {
  ship: '<path d="M3 14l9-9 9 9-4 1-5 5-5-5z"/><circle cx="12" cy="12" r="1.6"/>',
  planet: '<circle cx="12" cy="12" r="6"/><path d="M2.5 15.5c3 2 16 -2 19-7"/>',
  mod: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 8h6M9 12h6M10 16h4"/>',
  crystal: '<path d="M12 2l6 7-6 13-6-13z"/><path d="M6 9h12"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M9 9.5c0-1.4 1.3-2 3-2s3 .8 3 2-1.3 1.6-3 2-3 .8-3 2 1.3 2 3 2 3-.6 3-2"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  relic: '<path d="M12 3l7 4v10l-7 4-7-4V7z"/><path d="M12 3v18M5 7l7 4 7-4"/>',
  book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v14"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
  helmet: '<path d="M5 13c0-5 3-9 7-9s7 4 7 9v4l-3 3H8l-3-3z"/><path d="M8 12h8"/>',
  shield: '<path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  scroll: '<path d="M6 4h10a2 2 0 012 2v12a2 2 0 01-2 2H7"/><path d="M6 4a2 2 0 00-2 2v1h4V6a2 2 0 00-2-2zM9 9h6M9 13h6"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.4"/>',
  live: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 000 8.4M16.2 7.8a6 6 0 010 8.4M5 5a10 10 0 000 14M19 5a10 10 0 010 14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0012 3z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  moon: '<path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/>',
  trader: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/><path d="M9 4l3-2 3 2"/>',
  rifle: '<path d="M2 11h15l3-2h2v3l-3 1H9l-1 4H5l1-4H2z"/><path d="M12 13v2"/>',
  pistol: '<path d="M4 8h15v4H11l-1 6H6l1-6H4z"/><path d="M11 12l1 2h2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7"/>',
  swords: '<path d="M4 4l10 10M4 4h4M4 4v4M20 4L10 14M20 4h-4M20 4v4M7 17l-3 3M17 17l3 3M8 14l2 2M16 14l-2 2"/>',
};

export function icon(name: keyof typeof P | string, cls = ""): string {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] ?? P.book}</svg>`;
}

/** WFCD 이미지 CDN. 이미지가 안 뜨면(오프라인 등) CSS가 자리표시자를 보여준다. */
export const imgUrl = (name: string) => `https://cdn.warframestat.us/img/${encodeURIComponent(name)}`;

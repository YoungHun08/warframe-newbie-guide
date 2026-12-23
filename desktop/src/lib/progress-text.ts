/** 내려받는 정도. 전체 크기를 모르면 받은 양만 보여 준다. */
export function progressText(got: number, total?: number): string {
  if (total) return `새 버전을 받는 중이에요. ${Math.min(100, Math.floor((got / total) * 100))}%`;
  return got ? `새 버전을 받는 중이에요. ${(got / 1_000_000).toFixed(1)}MB` : "새 버전을 받는 중이에요.";
}

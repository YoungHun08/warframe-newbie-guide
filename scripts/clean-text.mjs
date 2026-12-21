// 게임 설명글에서 화면에 보이면 안 되는 표시를 정리한다.
// - <DT_FIRE_COLOR> 같은 아이콘 태그는 지우고 <br>은 줄바꿈으로 바꾼다.
// - |VAL| 같은 자리표시자는 데이터에 실제 수치가 없어서 ○로 비워 둔다 (화면에서 뜻을 안내한다).
export const cleanText = (s) =>
  (s ?? "")
    .replace(/\s*<br\s*\/?>\s*/gi, "\n\n")
    .replace(/<\/?[A-Z][A-Z0-9_]*>\s*/g, "")
    .replace(/\|[A-Z0-9_]+\|/g, "○")
    .trim();

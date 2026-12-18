// 브라우저 저장소(localStorage) 접근을 한곳에서 감싼다.
// 시크릿 모드나 사이트 데이터 저장이 꺼진 환경에서는 접근만 해도 예외가 나므로,
// 읽기 실패는 '값 없음'으로, 쓰기 실패는 false로 돌려줘서 화면이 깨지지 않게 한다.

export function getItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 저장에 성공하면 true. 실패하면 false를 돌려주니 화면에서 사용자에게 알려 줘야 한다. */
export function setItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key: string): boolean {
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

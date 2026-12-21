// 웹사이트가 데스크톱 앱의 "길잡이" 탭 안에서 열렸는지 알려 준다 (desktop/src/guide.ts가 주소에 표시를 붙인다).
import type { WorldState } from "./worldstate";

export const APP_QUERY = "app";
export const IN_APP = typeof location !== "undefined" && window.parent !== window && new URLSearchParams(location.search).has(APP_QUERY);
/** 기록이 저장되는 곳을 부르는 말 */
export const HERE = IN_APP ? "이 앱" : "이 브라우저";

declare global {
  interface Window {
    /** 앱의 메인 화면이 마지막으로 받은 실시간 정보 */
    wfLatestState?: () => WorldState | undefined;
  }
}

/** 앱 안이면 앱이 이미 받아 둔 정보. 웹사이트이거나 아직 없으면 undefined. */
export const appState = (): WorldState | undefined => (IN_APP ? window.parent.wfLatestState?.() : undefined);

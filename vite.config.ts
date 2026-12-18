/// <reference types="vitest/config" />
import { defineConfig } from "vite";

// base "./" : GitHub Pages 같은 하위 경로나 파일로 열어도 동작하도록 상대 경로로 빌드
// test.exclude : desktop/ 테스트는 데스크톱 폴더에서 자기 의존성(happy-dom 등)으로 따로 돌린다.
export default defineConfig({
  base: "./",
  test: { exclude: ["**/node_modules/**", "**/dist/**", "desktop/**"] },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { define } from "../build-data.ts";

// 웹사이트(저장소 맨 위 폴더)를 그대로 빌드해서 앱의 "길잡이" 탭에 넣는다.
// public/에 두면 개발 실행과 배포 빌드 모두 /guide/index.html 로 열 수 있다.
const root = fileURLToPath(new URL("..", import.meta.url));
export default defineConfig({
  root,
  define,
  base: "./",
  resolve: { alias: { "@web": fileURLToPath(new URL("../src", import.meta.url)) } },
  build: { outDir: fileURLToPath(new URL("./public/guide", import.meta.url)), emptyOutDir: true },
});

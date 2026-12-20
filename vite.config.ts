import { fileURLToPath } from "node:url";
import { homeData } from "./home-data.ts";
import { defineConfig } from "vite";

// base "./" : GitHub Pages 같은 하위 경로나 파일로 열어도 동작하도록 상대 경로로 빌드
export default defineConfig({
  define: { __HOME__: JSON.stringify(homeData) },
  resolve: { alias: { "@web": fileURLToPath(new URL("./src", import.meta.url)) } },
  base: "./",
});

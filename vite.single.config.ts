import { homeData } from "./home-data.ts";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// 내 컴퓨터에서 더블클릭으로 여는 용도: 모든 코드와 데이터를 HTML 파일 하나에 넣는다.
export default defineConfig({
  define: { __HOME__: JSON.stringify(homeData) },
  base: "./",
  plugins: [viteSingleFile()],
  build: { outDir: "dist-single" },
});

import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  resolve: { alias: { "@web": fileURLToPath(new URL("../src", import.meta.url)) } },
  clearScreen: false,
  // 메인 창(index.html)과 시세 검색 창(price.html) 두 페이지를 빌드한다.
  build: {
    rollupOptions: {
      input: { main: "index.html", price: "price.html" },
    },
  },
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    // 이름표·월드 상태 코드는 웹사이트(../src/lib)와 같이 쓴다. 개발 서버가 그 폴더를 읽을 수 있게 허용한다.
    fs: { allow: [".."] },
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));

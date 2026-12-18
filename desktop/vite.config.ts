import { defineConfig } from "vite";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 메인 창(index.html)과 시세 검색 창(price.html) 두 페이지를 빌드한다.
  build: {
    rollupOptions: {
      input: { main: "index.html", price: "price.html" },
    },
  },
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    // 웹사이트의 공용 코드(../src/lib, ../src/data)를 개발 서버에서도 읽을 수 있게 한다.
    fs: { allow: [".."] },
    port: 1420,
    strictPort: true,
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

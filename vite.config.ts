import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    host: process.env.TAURI_DEV_HOST || "localhost",
    port: 1420,
    strictPort: true,
    // Evita recargas de Vite mientras Cargo compila
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    // WebView2 y Android System WebView se actualizan solos; 111 cubre color-mix y View Transitions
    target: "chrome111",
    minify: process.env.TAURI_ENV_DEBUG === "true" ? false : "esbuild",
    sourcemap: process.env.TAURI_ENV_DEBUG === "true",
    // Las fuentes van como archivo para respetar la CSP
    assetsInlineLimit: 0,
  },
});

import { defineConfig } from "vitest/config";

// Pruebas sin navegador: jsdom para el DOM y fake-indexeddb para la base local
export default defineConfig({
  test: { environment: "jsdom", include: ["tests/**/*.test.ts"], setupFiles: ["tests/setup.ts"] },
});

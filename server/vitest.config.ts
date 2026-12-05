import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    coverage: {
      include: ["src/**/*.ts"],
      // Puntos de entrada (arrancan el servidor o un script) y código generado
      exclude: ["src/**/*.test.ts", "src/generated/**", "src/index.ts", "src/db.ts", "src/scripts/**"],
      reporter: ["text", "html", "lcov"],
    },
  },
});

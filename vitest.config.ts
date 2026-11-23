import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    typecheck: { enabled: true },
    environment: "jsdom",
    environmentOptions: {
      jsdom: { url: "https://example.com/observatory" },
    },
    coverage: {
      include: ["src/**/*.ts", "dist/**/*.js"],
      exclude: ["dist/rolldown-runtime-*.js"],
      excludeAfterRemap: true,
      reporter: ["text", "html", "lcovonly"],
    },
  },
});

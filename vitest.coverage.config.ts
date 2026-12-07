import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const buildVariant = process.env.REVEALGDB_BUILD === "debug" ? "debug" : "release";
const isDebugBuild =
  process.env.REVEALGDB_DEBUG === "true" ||
  (process.env.REVEALGDB_BUILD === undefined && process.env.NODE_ENV === "development");

const coverageInclude = [
  "src/main/**/*.ts",
  "src/preload/**/*.ts",
  "src/renderer/**/*.ts",
  "src/renderer/**/*.tsx",
];

const coverageExclude = [
  "**/*.d.ts",
  "tests/**",
  "src/**/__tests__/**",
  "src/**/*.{test,spec}.{ts,tsx}",
  "src/renderer/**/*-test.tsx",
  "src/renderer/test-helpers/**",
  "scripts/**",
  "reports/**",
  "docs/**",
  "out/**",
  "dist/**",
  "dist_electron/**",
  "build/**",
  "src/renderer/*.html",
];

const buildDefines = {
  __REVEALGDB_BUILD__: JSON.stringify(buildVariant),
  __REVEALGDB_DEBUG__: JSON.stringify(isDebugBuild),
};

export default defineConfig({
  plugins: [react()],
  define: buildDefines,
  test: {
    globals: true,
    environment: "jsdom",
    include: ["tests/vite/renderer/secondary.test.tsx"],
    setupFiles: ["./vitest.setup.ts"],
    hookTimeout: 30000,
    testTimeout: 30000,
    coverage: {
      provider: "istanbul",
      clean: false,
      include: coverageInclude,
      exclude: coverageExclude,
      reporter: ["text-summary", "json", "json-summary"],
      reportsDirectory: "./.coverage-tmp",
    },
  },
});

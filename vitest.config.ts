import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    // Database tests build a fresh database from every migration; under a parallel full run on a
    // laptop that passes 30s.
    testTimeout: 120_000,
    hookTimeout: 120_000,
    include: [
      "src/**/*.test.{ts,tsx}",
      "scripts/**/*.test.ts",
      "supabase/tests/**/*.test.ts",
    ],
  },
});

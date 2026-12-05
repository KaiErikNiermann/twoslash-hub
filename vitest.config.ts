import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // The TypeScript and Svelte backends load a compiler on first use.
    testTimeout: 30_000,
  },
});

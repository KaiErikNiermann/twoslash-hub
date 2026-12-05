/** knip: unused files, exports and dependencies. */
import type { KnipConfig } from "knip";

const config: KnipConfig = {
  workspaces: {
    ".": {
      entry: ["src/index.ts", "src/svelte.ts", "src/client/popups.ts"],
      project: ["src/**/*.ts", "test/**/*.ts"],
      // Run as a binary through pnpm exec, never imported.
      ignoreDependencies: ["jscpd"],
    },
  },
  // The docs site, rendered from svelte-docs-template, has its own lint gate.
  ignoreWorkspaces: ["docs"],
};

export default config;

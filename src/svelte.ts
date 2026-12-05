/**
 * Svelte components through `twoslash-svelte`, in-process. A separate entry
 * point (`@appulsauce/twoslash-hub/svelte`), so sites without Svelte blocks
 * need neither `svelte` nor `twoslash-svelte` installed.
 */

import ts from "typescript";
import { createTwoslasher, type CreateTwoslashSvelteOptions } from "twoslash-svelte";

import type { Backend } from "./backend.ts";
import { lazy, packageVersion } from "./versions.ts";

/** A backend for `svelte` blocks; `options` are `twoslash-svelte`'s own. */
export function svelte(options: CreateTwoslashSvelteOptions = {}): Backend {
  const twoslasher = createTwoslasher(options);
  const version = lazy(
    () => `twoslash-svelte@${packageVersion("twoslash-svelte")} svelte@${packageVersion("svelte")} typescript@${ts.version}`,
  );
  return {
    id: "svelte",
    get version() {
      return version();
    },
    langs: ["svelte"],
    run: (code, _lang, execute) => twoslasher(code, "svelte", execute),
  };
}

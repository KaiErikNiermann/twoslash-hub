/** TypeScript and JavaScript through the `twoslash` package, in-process. */

import { createTwoslasher, type TwoslashOptions } from "twoslash";
import ts from "typescript";

import type { Backend } from "./backend.ts";
import { lazy, packageVersion } from "./versions.ts";

const LANGS = ["ts", "tsx", "js", "jsx", "mts", "cts"] as const;

/**
 * A backend for TypeScript and JavaScript blocks. `options` are `twoslash`'s
 * own (`compilerOptions`, `handbookOptions`, `extraFiles`...); the transformer's
 * `twoslashOptions` are merged over them per block.
 */
export function typescript(options: TwoslashOptions = {}): Backend {
  const twoslasher = createTwoslasher(options);
  const version = lazy(() => `twoslash@${packageVersion("twoslash")} typescript@${ts.version}`);
  return {
    id: "typescript",
    get version() {
      return version();
    },
    langs: LANGS,
    run: (code, lang, execute) => twoslasher(code, lang, execute),
  };
}

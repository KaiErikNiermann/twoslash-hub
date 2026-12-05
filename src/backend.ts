/**
 * What a language backend is to the hub: something that turns one code block
 * into Twoslash nodes, synchronously, since Shiki's transformers are
 * synchronous.
 */

import type { TwoslashShikiReturn } from "@shikijs/twoslash";
import type { TwoslashExecuteOptions } from "twoslash";

export type { TwoslashShikiReturn } from "@shikijs/twoslash";
export type { TwoslashExecuteOptions } from "twoslash";

export interface Backend {
  /** Names the backend in errors and in the cache key. */
  readonly id: string;
  /**
   * Changes whenever the same code could give other nodes: the backend's own
   * version, its compiler's or language server's version, its settings.
   * Part of the cache key, so a cached result never outlives what made it.
   */
  readonly version: string;
  /** The code block languages it takes, after Shiki's alias mapping (`ts`, not `typescript`). */
  readonly langs: readonly string[];
  /**
   * The block's code with its Twoslash notation (`// ---cut---`, `^?`, `// @errors`),
   * and the options the transformer was given. Returns the code to show and its nodes.
   */
  run(code: string, lang: string, options: TwoslashExecuteOptions | undefined): TwoslashShikiReturn;
}

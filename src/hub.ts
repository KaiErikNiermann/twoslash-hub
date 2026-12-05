/**
 * The hub: one twoslasher that hands each code block to the backend
 * registered for its language, and the Shiki transformer built on it.
 */

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  createTransformerFactory,
  rendererRich,
  type RendererRichOptions,
  type TransformerTwoslashOptions,
  type TwoslashShikiFunction,
  type TwoslashShikiReturn,
  type TwoslashTypesCache,
} from "@shikijs/twoslash";
import type { ShikiTransformer } from "shiki";

import type { Backend } from "./backend.ts";

export interface TwoslashHub {
  /** The languages some backend takes. */
  readonly langs: readonly string[];
  /** Runs a block through its language's backend; throws for a language none takes. */
  readonly twoslasher: TwoslashShikiFunction;
  /** The backend for a language, if one is registered. */
  backendFor(lang: string): Backend | undefined;
}

/** Builds a hub from backends; a language claimed by two backends is an error. */
export function createTwoslashHub(backends: readonly Backend[]): TwoslashHub {
  if (backends.length === 0) throw new Error("twoslash-hub: no backends given");
  const byLang = new Map<string, Backend>();
  for (const backend of backends) {
    if (backend.langs.length === 0) throw new Error(`twoslash-hub: backend ${backend.id} takes no languages`);
    for (const lang of backend.langs) {
      const taken = byLang.get(lang);
      if (taken) throw new Error(`twoslash-hub: ${lang} is claimed by both ${taken.id} and ${backend.id}`);
      byLang.set(lang, backend);
    }
  }
  const backendFor = (lang: string): Backend | undefined => byLang.get(lang);
  return {
    langs: byLang.keys().toArray(),
    backendFor,
    // Shiki's TwoslashShikiFunction fixes this positional signature.
    // eslint-disable-next-line unicorn/prefer-options-parameter
    twoslasher: (code, lang = "", options) => {
      const backend = backendFor(lang);
      if (!backend) throw new Error(`twoslash-hub: no backend for language "${lang}"`);
      return backend.run(code, lang, options);
    },
  };
}

/**
 * A cache of results in `dir`, one JSON file per block, keyed by the code, the
 * language, the options and the backend's id and version. Meant for backends
 * that are slow to run (language servers); the in-process TypeScript backend
 * is usually fast enough without one.
 */
export function fileCache(hub: TwoslashHub, dir: string): TwoslashTypesCache {
  const file = (code: string, lang: string | undefined, options: unknown): string | undefined => {
    const backend = hub.backendFor(lang ?? "");
    if (!backend) return undefined;
    const key = JSON.stringify([backend.id, backend.version, lang, code, options ?? null]);
    return path.join(dir, `${createHash("sha256").update(key).digest("hex")}.json`);
  };
  return {
    init: () => {
      mkdirSync(dir, { recursive: true });
    },
    read: (code, lang, options) => {
      const target = file(code, lang, options);
      if (target === undefined) return null;
      try {
        return JSON.parse(readFileSync(target, "utf8")) as TwoslashShikiReturn;
      } catch (error) {
        if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
        throw error;
      }
    },
    write: (code, data, lang, options) => {
      const target = file(code, lang, options);
      if (target === undefined) return;
      // Written whole, then renamed, so a build stopped midway leaves no torn entry.
      const partial = `${target}.${String(process.pid)}.tmp`;
      writeFileSync(partial, JSON.stringify({ code: data.code, nodes: data.nodes, meta: data.meta }));
      renameSync(partial, target);
    },
  };
}

/**
 * Fence names mapped to the names backends take. Shiki's own default maps
 * `typescript` but not `javascript`, so a `javascript` fence would skip
 * Twoslash. Merged under the caller's `langAlias`.
 */
const DEFAULT_ALIASES: Readonly<Record<string, string>> = {
  typescript: "ts",
  javascript: "js",
  python: "py",
  rust: "rs",
  json5: "json",
  yml: "yaml",
};

export interface TransformerTwoslashHubOptions extends Omit<TransformerTwoslashOptions, "twoslasher" | "langs"> {
  /** Directory for a {@link fileCache}; ignored when `typesCache` is given. */
  cacheDir?: string;
  /** Options for the default rich renderer; ignored when `renderer` is given. */
  rendererRich?: RendererRichOptions;
}

/**
 * Shiki's Twoslash transformer, running every language the hub has a backend
 * for. Takes `@shikijs/twoslash`'s options (renderer, triggers, errors...)
 * except `twoslasher` and `langs`, which come from the hub.
 */
export function transformerTwoslashHub(hub: TwoslashHub, options: TransformerTwoslashHubOptions = {}): ShikiTransformer {
  const { cacheDir, langAlias, rendererRich: richOptions, ...rest } = options;
  const typesCache = rest.typesCache ?? (cacheDir === undefined ? undefined : fileCache(hub, cacheDir));
  const factory = createTransformerFactory(hub.twoslasher, rendererRich(richOptions));
  return factory({
    ...rest,
    ...(typesCache && { typesCache }),
    langAlias: { ...DEFAULT_ALIASES, ...langAlias },
    langs: [...hub.langs],
  });
}

/**
 * twoslash-hub: one Twoslash entry point for every language.
 *
 * Register a backend per language, build the Shiki transformer from them,
 * and render with `@shikijs/twoslash`'s rich renderer as usual:
 *
 * ```ts
 * const hub = createTwoslashHub([typescript(), command({ ... })]);
 * const html = highlighter.codeToHtml(code, { lang, transformers: [transformerTwoslashHub(hub)] });
 * ```
 */

export type { Backend, TwoslashExecuteOptions, TwoslashShikiReturn } from "./backend.ts";
export { command, parseOutput, type CommandBackendOptions } from "./command.ts";
export {
  createTwoslashHub,
  fileCache,
  transformerTwoslashHub,
  type TransformerTwoslashHubOptions,
  type TwoslashHub,
} from "./hub.ts";
export { applyNotation, readNotation, type BackendNode, type Notation } from "./notation.ts";
export { typescript } from "./typescript.ts";

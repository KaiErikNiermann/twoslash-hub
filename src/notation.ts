/**
 * Twoslash notation for languages whose backend knows nothing of it. The hub
 * reads the notation, gives the backend plain code, and maps what comes back:
 *
 * - `<comment> ---cut---` on a line of its own: what is above it (the line
 *   included) is type-checked but not shown.
 * - `<comment>   ^?` on a line of its own: a query on the token above the
 *   caret, shown as an inline type line.
 *
 * The TypeScript and Svelte backends handle the notation themselves.
 */

import { resolveNodePositions, type NodeWithoutPosition, type TwoslashNode } from "twoslash-protocol";

/** A node as a backend reports it, against the code it was given. */
export type BackendNode =
  | { readonly type: "hover"; readonly start: number; readonly length: number; readonly text: string; readonly docs?: string }
  | {
      readonly type: "error";
      readonly start: number;
      readonly length: number;
      readonly text: string;
      readonly level?: "error" | "warning" | "suggestion" | "message";
      readonly code?: number | string;
    };

export interface Notation {
  /** The code to give the backend: the block without its query lines. */
  readonly code: string;
  /** Offsets in `code` of each query's caret. */
  readonly queries: readonly number[];
  /** Offset in `code` where the shown part starts (0 without a cut). */
  readonly cutAt: number;
}

const escape = (text: string): string => text.replaceAll(/[$()*+.?[\\\]^{|}]/gu, String.raw`\$&`);

/** Reads the notation of a block whose line comments start with `comment` (`#`, `//`). */
export function readNotation(source: string, comment: string): Notation {
  const prefix = escape(comment);
  // Built from `comment`, which is escaped above; the backend's own setting, not page input.
  /* eslint-disable security/detect-non-literal-regexp */
  const cutLine = new RegExp(String.raw`^\s*${prefix}\s*---cut---\s*$`, "u");
  const queryLine = new RegExp(String.raw`^(\s*${prefix}\s*)\^\?\s*$`, "u");
  /* eslint-enable security/detect-non-literal-regexp */
  const kept: string[] = [];
  const queries: number[] = [];
  let offset = 0;
  let previousStart = -1;
  let cutAt = 0;
  for (const line of source.split("\n")) {
    const query = queryLine.exec(line);
    if (query?.[1] !== undefined && previousStart >= 0) {
      // The caret's column, on the line above it in the code the backend sees.
      queries.push(previousStart + query[1].length);
      continue;
    }
    kept.push(line);
    previousStart = offset;
    offset += line.length + 1;
    if (cutLine.test(line)) cutAt = offset;
  }
  return { code: kept.join("\n"), queries, cutAt: Math.min(cutAt, offset) };
}

/**
 * The nodes for the shown code: nodes above the cut are dropped and the rest
 * moved up, each query becomes a query node with the hover under its caret,
 * and positions get their line and character.
 */
export function applyNotation(notation: Notation, nodes: readonly BackendNode[]): { code: string; nodes: TwoslashNode[] } {
  const shown = notation.code.slice(notation.cutAt);
  const inShown = (node: { start: number; length: number }): boolean =>
    node.start >= notation.cutAt && node.start + node.length <= notation.code.length;
  const moved: NodeWithoutPosition[] = [];
  for (const node of nodes) {
    if (!inShown(node) || node.length === 0) continue;
    const start = node.start - notation.cutAt;
    const target = shown.slice(start, start + node.length);
    if (node.type === "hover") {
      moved.push({ type: "hover", start, length: node.length, target, text: node.text, ...(node.docs && { docs: node.docs }) });
    } else {
      moved.push({
        type: "error",
        start,
        length: node.length,
        text: node.text,
        level: node.level ?? "error",
        ...(node.code !== undefined && { code: node.code }),
      });
    }
  }
  for (const caret of notation.queries) {
    const hover = nodes.find(
      (node) => node.type === "hover" && node.start <= caret && caret < node.start + node.length && inShown(node),
    );
    if (!hover || hover.type !== "hover") continue;
    const start = hover.start - notation.cutAt;
    moved.push({
      type: "query",
      start,
      length: hover.length,
      target: shown.slice(start, start + hover.length),
      text: hover.text,
      ...(hover.docs && { docs: hover.docs }),
    });
  }
  return { code: shown, nodes: resolveNodePositions(moved, shown) };
}

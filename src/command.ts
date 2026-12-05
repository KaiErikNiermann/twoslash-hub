/**
 * A backend that runs a command per block: the hub's bridge to analysers
 * outside Node, such as a language server driven by a small client.
 *
 * The protocol, version 1. The command reads one JSON object on stdin,
 * `{"protocol": 1, "lang": "py", "code": "..."}`, where `code` has no Twoslash
 * notation left in it, and prints one JSON object on stdout,
 * `{"nodes": [...]}`, each node one of
 * `{"type": "hover", "start", "length", "text", "docs"?}` or
 * `{"type": "error", "start", "length", "text", "level"?, "code"?}`,
 * with `start` and `length` in UTF-16 code units of `code`. It exits 0, or
 * non-zero with a message on stderr.
 *
 * It runs synchronously, since Shiki's transformers are synchronous; pair it
 * with the hub's file cache so a build reruns only the blocks that changed.
 */

import { spawnSync } from "node:child_process";

import type { Backend } from "./backend.ts";
import { applyNotation, readNotation, type BackendNode } from "./notation.ts";

export interface CommandBackendOptions {
  /** Names the backend in errors and in the cache key. */
  id: string;
  /** Changes whenever the command could answer differently (its version, its server's version). */
  version: string;
  /** The block languages it takes, after alias mapping (`py`, `rs`). */
  langs: readonly string[];
  /** The executable and its arguments; run without a shell. */
  command: string;
  args?: readonly string[];
  cwd?: string;
  /** What starts a line comment in these languages, for the notation (`#`, `//`). */
  comment: string;
  /** Killed after this long (default 60 s: a cold language server can take a while). */
  timeoutMs?: number;
  /** The language Shiki highlights the result as, when it differs from the block's. */
  extension?: string;
}

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const LEVELS = ["error", "warning", "suggestion", "message"] as const;

const isLevel = (value: unknown): value is (typeof LEVELS)[number] =>
  typeof value === "string" && (LEVELS as readonly string[]).includes(value);

function parseNode(value: unknown): BackendNode | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const node = value as Record<string, unknown>;
  if (!isNumber(node["start"]) || !isNumber(node["length"]) || typeof node["text"] !== "string") return undefined;
  const base = { start: node["start"], length: node["length"], text: node["text"] };
  if (node["type"] === "hover") {
    return typeof node["docs"] === "string" ? { type: "hover", ...base, docs: node["docs"] } : { type: "hover", ...base };
  }
  if (node["type"] === "error") {
    const level = node["level"];
    const code = node["code"];
    return {
      type: "error",
      ...base,
      ...(isLevel(level) && { level }),
      ...((typeof code === "number" || typeof code === "string") && { code }),
    };
  }
  return undefined;
}

/** Reads the command's stdout, failing loudly on anything outside the protocol. */
export function parseOutput(id: string, stdout: string): BackendNode[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new Error(`twoslash-hub: ${id} printed no JSON: ${stdout.slice(0, 200)}`);
  }
  const nodes = typeof parsed === "object" && parsed !== null && "nodes" in parsed ? parsed.nodes : undefined;
  if (!Array.isArray(nodes)) throw new TypeError(`twoslash-hub: ${id} printed no "nodes" array`);
  return nodes.map((value: unknown, index) => {
    const node = parseNode(value);
    if (!node) throw new Error(`twoslash-hub: ${id} node ${String(index)} is not a hover or error node: ${JSON.stringify(value)}`);
    return node;
  });
}

/** A backend that runs `command` once per block. */
export function command(options: CommandBackendOptions): Backend {
  const { id, version, langs, comment, timeoutMs = 60_000 } = options;
  if (comment.trim() === "") throw new Error(`twoslash-hub: ${id} needs a comment prefix for the notation`);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) throw new Error(`twoslash-hub: ${id} timeoutMs must be positive, got ${String(timeoutMs)}`);
  return {
    id,
    version,
    langs,
    run: (source, lang) => {
      const notation = readNotation(source, comment);
      const result = spawnSync(options.command, options.args ?? [], {
        input: JSON.stringify({ protocol: 1, lang, code: notation.code }),
        encoding: "utf8",
        timeout: timeoutMs,
        maxBuffer: 64 * 1024 * 1024,
        ...(options.cwd !== undefined && { cwd: options.cwd }),
      });
      if (result.error) throw new Error(`twoslash-hub: ${id} could not run: ${result.error.message}`);
      if (result.status !== 0) {
        const why = result.signal ? `was killed by ${result.signal}` : `exited ${String(result.status)}`;
        throw new Error(`twoslash-hub: ${id} ${why}: ${result.stderr.trim().slice(0, 2000)}`);
      }
      const { code, nodes } = applyNotation(notation, parseOutput(id, result.stdout));
      return { code, nodes, meta: { extension: options.extension ?? lang } };
    },
  };
}

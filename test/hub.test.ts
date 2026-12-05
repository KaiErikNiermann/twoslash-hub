import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createHighlighter } from "shiki";
import { afterAll, describe, expect, it } from "vitest";

import { command, createTwoslashHub, fileCache, transformerTwoslashHub, typescript, type Backend } from "../src/index.ts";
import { svelte } from "../src/svelte.ts";

const STUB = fileURLToPath(new URL("fixtures/words-backend.mjs", import.meta.url));

const words = (extra: Partial<Parameters<typeof command>[0]> = {}): Backend =>
  command({ id: "words", version: "1", langs: ["py"], command: process.execPath, args: [STUB], comment: "#", ...extra });

const fake = (id: string, langs: readonly string[]): Backend => ({
  id,
  version: "0",
  langs,
  run: (code) => ({ code, nodes: [] }),
});

const scratch = mkdtempSync(path.join(tmpdir(), "twoslash-hub-"));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe("createTwoslashHub", () => {
  it("refuses no backends, a backend without languages, and a language claimed twice", () => {
    expect(() => createTwoslashHub([])).toThrow(/no backends/u);
    expect(() => createTwoslashHub([fake("a", [])])).toThrow(/a takes no languages/u);
    expect(() => createTwoslashHub([fake("a", ["py"]), fake("b", ["py"])])).toThrow(/py is claimed by both a and b/u);
  });

  it("sends each language to its backend and names a language with none", () => {
    const hub = createTwoslashHub([fake("a", ["py"]), fake("b", ["rs"])]);
    expect(hub.langs).toEqual(["py", "rs"]);
    expect(hub.backendFor("rs")?.id).toBe("b");
    expect(() => hub.twoslasher("x", "go")).toThrow(/no backend for language "go"/u);
  });
});

describe("typescript backend", () => {
  const hub = createTwoslashHub([typescript()]);

  it("gives hovers and answers a query", () => {
    const result = hub.twoslasher("const answer = 40 + 2;\n//    ^?\n", "ts");
    const query = result.nodes.find((node) => node.type === "query");
    expect(query?.text).toBe("const answer: number");
    expect(result.nodes.some((node) => node.type === "hover" && node.text === "const answer: number")).toBe(true);
    expect(result.code).toBe("const answer = 40 + 2;\n");
  });

  it("throws on a type error the block does not expect", () => {
    expect(() => hub.twoslasher("const n: number = 'no';\n", "ts")).toThrow(/2322/u);
  });
});

describe("svelte backend", () => {
  it("gives hovers inside a component's script", () => {
    const hub = createTwoslashHub([svelte()]);
    const result = hub.twoslasher('<script lang="ts">\n  let count = $state(0);\n</script>\n\n<p>{count}</p>\n', "svelte");
    const hovers = result.nodes.filter((node) => node.type === "hover").map((node) => node.text);
    expect(hovers).toContain("let count: number");
    expect(result.meta?.extension).toBe("svelte");
  });
});

describe("command backend", () => {
  const hub = createTwoslashHub([words()]);

  it("maps hovers, a cut and a query back onto the shown code", () => {
    const source = "import helper\n# ---cut---\nvalue = helper(1)\n#        ^?\nprint(value)\n";
    const result = hub.twoslasher(source, "py");
    expect(result.code).toBe("value = helper(1)\nprint(value)\n");
    const query = result.nodes.find((node) => node.type === "query");
    expect(query).toMatchObject({ text: "word helper", target: "helper", line: 0, character: 8, docs: "lang py" });
    const hovers = result.nodes.filter((node) => node.type === "hover");
    expect(hovers.map((node) => node.target)).toEqual(["value", "helper", "print", "value"]);
    expect(hovers.at(-1)).toMatchObject({ line: 1, character: 6 });
    expect(result.meta?.extension).toBe("py");
  });

  it("passes errors through with their level and code", () => {
    const result = hub.twoslasher("x = oops\n", "py");
    expect(result.nodes.find((node) => node.type === "error")).toMatchObject({
      text: "oops is not allowed",
      level: "warning",
      code: 7,
      character: 4,
    });
  });

  it("reports a failed exit, output that is not JSON, a bad node and a timeout", () => {
    expect(() => hub.twoslasher("FAIL_EXIT\n", "py")).toThrow(/words exited 3: asked to fail/u);
    expect(() => hub.twoslasher("FAIL_JSON\n", "py")).toThrow(/words printed no JSON/u);
    expect(() => hub.twoslasher("FAIL_NODE\n", "py")).toThrow(/node 0 is not a hover or error node/u);
    const slow = createTwoslashHub([words({ timeoutMs: 300 })]);
    expect(() => slow.twoslasher("FAIL_SLOW\n", "py")).toThrow(/words (was killed by SIGTERM|could not run)/u);
  });

  it("refuses settings that cannot work", () => {
    expect(() => words({ comment: " " })).toThrow(/needs a comment prefix/u);
    expect(() => words({ timeoutMs: 0 })).toThrow(/timeoutMs must be positive/u);
  });

  it("names a command that does not exist", () => {
    const missing = createTwoslashHub([words({ command: "twoslash-hub-no-such-command" })]);
    expect(() => missing.twoslasher("x\n", "py")).toThrow(/words could not run/u);
  });
});

describe("fileCache", () => {
  it("serves a block from the cache, and misses when the backend's version changes", () => {
    const dir = path.join(scratch, "cache");
    const hub = createTwoslashHub([words()]);
    const cache = fileCache(hub, dir);
    cache.init?.();
    expect(cache.read("a = 1\n", "py")).toBeNull();
    const result = hub.twoslasher("a = 1\n", "py");
    cache.write("a = 1\n", result, "py");
    expect(cache.read("a = 1\n", "py")).toEqual(result);
    expect(readdirSync(dir).filter((name) => name.endsWith(".tmp"))).toEqual([]);
    const bumped = fileCache(createTwoslashHub([words({ version: "2" })]), dir);
    expect(bumped.read("a = 1\n", "py")).toBeNull();
    expect(cache.read("a = 1\n", "go")).toBeNull();
  });
});

describe("transformerTwoslashHub", () => {
  it("renders hover popups for each registered language, javascript fences included", async () => {
    const highlighter = await createHighlighter({ themes: ["github-light"], langs: ["typescript", "javascript", "python"] });
    const hub = createTwoslashHub([typescript(), words()]);
    const transformers = [transformerTwoslashHub(hub, { cacheDir: path.join(scratch, "render") })];
    for (const [lang, code] of [
      ["typescript", "const a = 1;"],
      ["javascript", "const b = 2;"],
      ["python", "c = 3"],
    ] as const) {
      const html = highlighter.codeToHtml(code, { lang, theme: "github-light", transformers });
      expect(html, lang).toContain("twoslash-hover");
      expect(html, lang).toContain("twoslash-popup-container");
    }
    expect(readdirSync(path.join(scratch, "render"))).toHaveLength(3);
  });

  it("passes rendererRich options to the renderer", async () => {
    const highlighter = await createHighlighter({ themes: ["github-light"], langs: ["python"] });
    const hub = createTwoslashHub([words()]);
    const transformers = [
      transformerTwoslashHub(hub, {
        rendererRich: { renderMarkdown: (markdown) => [{ type: "element", tagName: "mark", properties: {}, children: [{ type: "text", value: markdown }] }] },
      }),
    ];
    const html = highlighter.codeToHtml("c = 3", { lang: "python", theme: "github-light", transformers });
    expect(html).toContain("<mark>lang py</mark>");
  });
});

# twoslash-hub

One [Twoslash](https://twoslash.netlify.app/) entry point for every language. A docs site registers a backend per language, and the hub sends each code block to its backend and renders the result with [`@shikijs/twoslash`](https://shiki.style/packages/twoslash)'s own renderer, so hovers, queries and errors look the same in every language.

- TypeScript and JavaScript run in-process through [`twoslash`](https://github.com/twoslashes/twoslash), and Svelte through `twoslash-svelte`.
- Any other language runs through a command that speaks a small JSON protocol (below), such as a client for that language's language server. The hub reads the Twoslash notation (`---cut---`, `^?`) for it, so the command only reports hovers and errors on plain code.
- Results can be cached on disk, keyed by the code and the backend's version, so a build reruns only the blocks that changed.
- A browser module shows the hover popups in one fixed layer that stays on its token while the page or a code block scrolls.

Status: 0.1.0, not on npm yet. Sites vendor the packed tarball (`just pack`).

## How it fits with Twoslash

`@shikijs/twoslash` is the frontend: a Shiki transformer that calls one analyser per block and renders its hovers, queries and errors. `twoslash` (TypeScript) and `twoslash-svelte` (Svelte) are analysers, and answer in `twoslash-protocol`'s node shape. twoslash-hub is the analyser the transformer calls: it hands each block to the backend registered for its language, either one of those analysers in-process, or, for languages with no Twoslash analyser (Python, Rust, ...), an external program that reports hovers and errors as JSON, with the hub doing the Twoslash notation for it. The docs page [How it works](https://kaierikniermann.github.io/twoslash-hub/docs/how-it-works) has the diagram and the reasons.

## Use

```ts
import { createHighlighter } from "shiki";
import { command, createTwoslashHub, transformerTwoslashHub, typescript } from "@appulsauce/twoslash-hub";
import { svelte } from "@appulsauce/twoslash-hub/svelte";

const hub = createTwoslashHub([
  typescript({ compilerOptions: { strict: true } }),
  svelte(),
  command({ id: "my-python", version: "1", langs: ["py"], command: "my-python-twoslash", comment: "#" }),
]);

const highlighter = await createHighlighter({ themes: ["github-light"], langs: ["typescript", "svelte", "python"] });
const html = highlighter.codeToHtml(code, {
  lang: "python",
  theme: "github-light",
  transformers: [transformerTwoslashHub(hub, { cacheDir: ".twoslash-cache" })],
});
```

`transformerTwoslashHub` takes `@shikijs/twoslash`'s options (renderer, triggers, `throws`, `onTwoslashError`, ...) except `twoslasher` and `langs`, which come from the hub. Fence names are mapped first: `typescript` to `ts`, `javascript` to `js`, `python` to `py`, `rust` to `rs`; `langAlias` adds or overrides entries.

Each language belongs to one backend; registering two for the same language, or rendering a language with none, throws.

The file cache (`cacheDir`, or `fileCache(hub, dir)` as `typesCache`) keys each result by the block's code, its language, the options and the backend's id and version. It does not see files the code imports, such as the types of a library a TypeScript snippet uses, so leave it off, or clear it, while those change.

A backend's version is read from the installed packages' manifests the first time a cache asks for it. When a bundler has inlined twoslash-hub into a site's own build output (vite-plugin-svelte may do this for packages that list `svelte` as a peer), those packages may only be found from the working directory; if not, the error says so, and marking the hub external (`ssr.external` in Vite) fixes it.

`@appulsauce/twoslash-hub/svelte` is a separate entry point, so a site without Svelte blocks needs neither `svelte` nor `twoslash-svelte` installed.

## The command protocol

A command backend is run once per block, synchronously, since Shiki's transformers are synchronous. It reads one JSON object on stdin:

```json
{ "protocol": 1, "lang": "py", "code": "value = helper(1)\nprint(value)\n" }
```

`code` is the block with its Twoslash notation already removed. The command prints one JSON object on stdout and exits 0:

```json
{
  "nodes": [
    { "type": "hover", "start": 0, "length": 5, "text": "value: int", "docs": "optional Markdown" },
    { "type": "error", "start": 8, "length": 6, "text": "\"helper\" is not defined", "level": "error", "code": "reportUndefinedVariable" }
  ]
}
```

`start` and `length` count UTF-16 code units of `code`, as JavaScript strings do. On failure it exits non-zero with a message on stderr, which the hub puts in its error. A command that runs past `timeoutMs` (default 60 s) is killed and reported. Output that is not this shape is an error, never silently dropped.

The hub handles the notation for command backends, with line comments starting with the backend's `comment` (`#`, `//`):

- `# ---cut---` on a line of its own: the lines above it, the cut line included, are analysed but not shown.
- `#   ^?` on a line of its own: a query on the token above the caret, shown as an inline type line.

## Hover popups

```ts
import { attachTwoslashPopups } from "@appulsauce/twoslash-hub/client";

const detach = attachTwoslashPopups();
```

The rich renderer puts each token's popup inside its `<pre>`, which clips it when the block scrolls sideways. `attachTwoslashPopups` shows a copy of the hovered token's popup in one `position: fixed` layer with the classes `twoslash twoslash-floating`, under the token, or above it when there is no room below. A popup that fits on neither side goes on the roomier one, pulled back inside the viewport. The layer moves with its token when the page or the code block scrolls, and goes away when the token leaves the visible part of the viewport or of its block, or on Escape. Styling stays with the site.

## Licenses

twoslash-hub is MIT. It depends on, and does not copy, `twoslash`, `twoslash-protocol`, `twoslash-svelte`, `@shikijs/twoslash` and `shiki` (MIT), `svelte` (MIT) and `typescript` (Apache-2.0). A command backend is a separate program with its own license.

## Development

`just` lists the tasks. `just check` runs what the pre-push hook and CI run: ESLint, `tsc`, jscpd, knip, the tests and the build.

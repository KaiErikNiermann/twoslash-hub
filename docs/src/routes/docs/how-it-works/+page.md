---
title: How it works
description: Where twoslash-hub sits between Shiki's Twoslash transformer and the analysers behind it, and why it exists.
---

<script lang="ts">
  import Note from '#lib/components/Note.svelte';
</script>

# How it works

Twoslash is several packages that each do one part of the job. twoslash-hub sits in the middle of them: it gives Shiki's Twoslash transformer one analyser that is really many, one per language. Versions on this page are the ones this site is built with.

## The pieces around it

- **An analyser** takes the code of one block and returns what to show: the code with the notation removed, and a list of nodes. `twoslash` (0.3.9) is the analyser for TypeScript and JavaScript: it runs the TypeScript compiler over the block. `twoslash-svelte` (0.3.9) is one for Svelte components: it turns a component into TypeScript and runs the same analysis, and passes any block that is not `svelte` on to plain `twoslash`.
- **The protocol**, `twoslash-protocol` (0.3.9), is the shape analysers answer in: highlight, hover, query, completion, error and tag nodes, each at a position in the code.
- **The frontend**, `@shikijs/twoslash` (4.6.0), is a Shiki transformer. For every block in its list of languages (`ts` and `tsx` unless told otherwise) it calls **one** analyser function, then renders the nodes into the highlighted HTML: underlined tokens, type popups, inline query results, error lines. Its rich renderer puts each popup inside the block's `<pre>`, hidden until hovered.

## Where the hub sits

```text
a code block on a page
-> Shiki highlights it
-> @shikijs/twoslash calls twoslasher(code, lang)
   = the hub, which picks the backend for lang:
     ts, tsx, js, ...  -> typescript() -> twoslash, in-process
     svelte            -> svelte()     -> twoslash-svelte, in-process
     py, rs, ...       -> command()    -> your program, JSON over stdio
-> the nodes go to @shikijs/twoslash's rich renderer
-> HTML, each popup inside its <pre>

in the browser
-> attachTwoslashPopups() shows the hovered popup in one fixed layer
```

`transformerTwoslashHub(hub)` builds the transformer with the hub as its analyser and the hub's languages as its language list, so every registered language is checked and nothing else is.

## The two kinds of backend

The **in-process backends** wrap analysers that already exist and speak the protocol: `typescript()` wraps `twoslash`, `svelte()` wraps `twoslash-svelte`. They handle Twoslash's notation themselves (`// ---cut---`, `// ^?`, `// @errors`), and they run in the build's own Node process.

A **command backend** is for a language no Twoslash analyser exists for: Python, Rust, anything outside the TypeScript family. The analysis there comes from that language's own tools, such as its language server or its compiler's diagnostics, which know nothing of Twoslash. So the hub does the Twoslash part for them:

1. It reads the notation out of the block (`# ---cut---`, `#   ^?`, with the backend's comment prefix) and sends the program plain code.
2. The program prints hovers and errors at offsets in that code, in the [command protocol](/docs/guide/command-protocol).
3. The hub drops what lies above the cut, turns the hover under each `^?` into a query, works out line and column for every node, and hands the result to the renderer like any other analyser's.

A command backend's program is the part that knows the language: twoslash-hub ships none yet, only the protocol and the plumbing around it.

## Why it exists

`@shikijs/twoslash` takes a single analyser per transformer. That holds up for one family of languages: `twoslash-svelte` covers TypeScript and Svelte by passing everything that is not Svelte to `twoslash`. It stops working once a site documents code in a language with no Twoslash analyser at all, and it gives no place to say which analyser owns which language. twoslash-hub adds what a site with several languages needs:

- **One table of languages to backends.** A language claimed twice, or a block in a language no backend takes, is an error at build time instead of a block that silently gets no types.
- **A way in for other languages.** A small program that prints hovers and errors as JSON is enough; the notation, positions and rendering are shared with the TypeScript blocks, so a Python snippet's popups look like a TypeScript snippet's.
- **A cache keyed by what made the result.** Language servers are slow to start, so results can be kept on disk, keyed by the block and the backend's version; see [Caching](/docs/guide/caching).
- **Popups that survive scrolling.** The rich renderer's popups sit inside a `<pre>` that scrolls sideways and clips them. The browser module shows them in a fixed layer that follows the token; see [Hover popups](/docs/guide/popups).

<Note>

A site with only TypeScript blocks, or TypeScript and Svelte, gets the same types from `@shikijs/twoslash` alone, with `twoslash-svelte`'s analyser for Svelte. The hub adds the build-time errors for unclaimed languages and the popup layer there, and becomes necessary once a third kind of language joins.

</Note>

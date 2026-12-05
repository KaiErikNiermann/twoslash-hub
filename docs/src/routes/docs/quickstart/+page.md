---
title: Quickstart
description: Highlight a TypeScript block with hover types, then show its popups in the browser.
---

# Quickstart

A site uses twoslash-hub in two places: at build time, where Shiki highlights each code block and the hub type-checks it, and in the browser, where the hover popups appear.

## 1. Build a hub

Register one backend per language. The TypeScript backend takes `twoslash`'s own options:

```ts
import {createTwoslashHub, typescript} from '@appulsauce/twoslash-hub';

const hub = createTwoslashHub([
  typescript({compilerOptions: {strict: true}}),
]);
```

## 2. Highlight with the hub's transformer

`transformerTwoslashHub` builds `@shikijs/twoslash`'s transformer from the hub, with its rich renderer:

```ts
import {createTwoslashHub, typescript} from '@appulsauce/twoslash-hub';
const hub = createTwoslashHub([typescript()]);
// ---cut---
import {createHighlighter} from 'shiki';
import {transformerTwoslashHub} from '@appulsauce/twoslash-hub';

const highlighter = await createHighlighter({
  themes: ['github-light'],
  langs: ['typescript'],
});

const html = highlighter.codeToHtml('const answer = 40 + 2;', {
  lang: 'typescript',
  theme: 'github-light',
  transformers: [transformerTwoslashHub(hub)],
});
```

The HTML has a `twoslash-hover` span around each name, with its type in a popup container inside the block. Fences named `typescript` and `javascript` reach the backend as `ts` and `js`.

With `@shikijs/twoslash` 4.6's defaults, every block of a registered language is checked, and one that does not compile throws, which fails the build. `notwoslash` in a fence's meta skips a block; `explicitTrigger: true` checks only blocks whose meta has `twoslash` instead.

## 3. Style the popups

Import Twoslash's stylesheet once in the site's CSS:

```css
@import '@shikijs/twoslash/style-rich.css';
```

## 4. Show the popups in the browser

Each popup sits inside its `<pre>`, which clips it when the block scrolls sideways. `attachTwoslashPopups` shows the hovered token's popup in one fixed layer instead:

```ts
import {attachTwoslashPopups} from '@appulsauce/twoslash-hub/client';

const detach = attachTwoslashPopups();
// later, when the page goes away:
detach();
```

The layer needs a few styles of its own; [Hover popups](/docs/guide/popups) has them.

## Next

- [Backends](/docs/guide/backends) covers Svelte, command backends and writing a backend.
- [Caching](/docs/guide/caching) is for backends that are slow to run.

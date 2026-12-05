---
title: Installation
description: Get the package, its peer dependencies, and the three entry points.
---

<script lang="ts">
  import Note from '#lib/components/Note.svelte';
</script>

# Installation

twoslash-hub is not on the npm registry yet. A site installs the packed tarball, kept in its own repository:

```bash
git clone https://github.com/KaiErikNiermann/twoslash-hub
cd twoslash-hub
pnpm install
just pack   # builds and writes .scratch/pack/appulsauce-twoslash-hub-0.1.0.tgz
```

Copy the tarball into the site, say to `vendor/`, and install it from there:

```bash
pnpm add -D ./vendor/appulsauce-twoslash-hub-0.1.0.tgz
```

The dependency then reads `"@appulsauce/twoslash-hub": "file:vendor/appulsauce-twoslash-hub-0.1.0.tgz"`, and the lockfile pins the tarball's hash, so a changed tarball needs a fresh `pnpm install`.

## Peer dependencies

The site provides these itself, since it already uses them to highlight and type-check:

| Package | Version | Needed for |
| --- | --- | --- |
| `shiki` | `^4.6.0` | every use |
| `typescript` | `^5.5.0` or `^6.0.0` | every use |
| `svelte` | `>=5` | only the `/svelte` entry point |
| `twoslash-svelte` | `^0.3.9` | only the `/svelte` entry point |

`twoslash`, `twoslash-protocol` and `@shikijs/twoslash` are regular dependencies and come with the package.

## Entry points

| Import from | Runs in | What it has |
| --- | --- | --- |
| `@appulsauce/twoslash-hub` | Node, at build time | the hub, the transformer, the TypeScript and command backends, the file cache |
| `@appulsauce/twoslash-hub/svelte` | Node, at build time | the Svelte backend |
| `@appulsauce/twoslash-hub/client` | the browser | the hover popups |

The [API reference](/api) lists each one's exports.

<Note>

The package is ESM only, and the build-time entry points use `node:` modules (`node:child_process` for command backends, `node:fs` for the cache), so they run in Node, not in a browser bundle.

</Note>

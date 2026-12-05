---
title: Caching
description: Keep each block's result on disk so a build reruns only what changed, and what the cache cannot see.
---

<script lang="ts">
  import Note from '#lib/components/Note.svelte';
</script>

# Caching

Every block runs through its backend on every build. For the in-process TypeScript backend that is usually fast enough. A command backend that starts a language server per block is not, and the file cache keeps its results between builds.

## Turning it on

Give the transformer a directory:

```ts
import {createTwoslashHub, transformerTwoslashHub, typescript} from '@appulsauce/twoslash-hub';
const hub = createTwoslashHub([typescript()]);
// ---cut---
const transformer = transformerTwoslashHub(hub, {cacheDir: '.twoslash-cache'});
```

`fileCache(hub, dir)` builds the same cache as a value, for `@shikijs/twoslash`'s `typesCache` option. A `typesCache` given to the transformer takes precedence over `cacheDir`.

## What a result is keyed by

Each result is one JSON file, named by the SHA-256 of the backend's `id` and `version`, the block's language, its code and the Twoslash options. A block whose code or options change, or a backend whose version changes, misses the cache and runs again. Each file is written whole under a temporary name and then renamed, so a build stopped midway leaves no half-written entry.

The built-in backends compute their version from the installed packages: `typescript()` from `twoslash` and `typescript`, `svelte()` also from `twoslash-svelte` and `svelte`. They read it the first time a cache asks, so a build without a cache never reads it. A command backend's version is the `version` option, which should change with the program and anything it runs.

<Note tone="warn">

The key does not cover files the code imports. A TypeScript snippet that imports a library keeps its cached hovers after the library's types change. Leave the cache off for snippets whose imports change, as this site does for its own library, or clear the directory when they do.

</Note>

## Bundled builds

The version lookup resolves the packages from the hub's own location, then from the working directory. When a bundler has inlined twoslash-hub into a site's build output (vite-plugin-svelte may do this for packages that list `svelte` as a peer), the hub's dependencies may only be found from the working directory. If they are not, the error names the package; marking twoslash-hub external (`ssr.external` in Vite) fixes it.

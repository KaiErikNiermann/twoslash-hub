---
title: Backends
description: The TypeScript, Svelte and command backends, and what a backend of your own implements.
---

<script lang="ts">
  import Note from '#lib/components/Note.svelte';
</script>

# Backends

A backend turns one code block into Twoslash nodes: hovers, errors and query results. The hub holds one backend per language and sends each block to the backend for its fence's language.

```ts
import {command, createTwoslashHub, typescript} from '@appulsauce/twoslash-hub';
import {svelte} from '@appulsauce/twoslash-hub/svelte';

const hub = createTwoslashHub([
  typescript(),
  svelte(),
  command({
    id: 'my-python',
    version: '1',
    langs: ['py'],
    command: 'my-python-twoslash',
    comment: '#',
  }),
]);
```

`createTwoslashHub` throws when it is given no backends, when a backend takes no languages, and when two backends claim the same language. Rendering a block in a language no backend takes also throws, so a typo in a fence name does not quietly skip the check.

## Languages and fence names

A backend lists the languages it takes by the names they reach it with, after the transformer maps fence names. These mappings are built in:

| Fence | Reaches the backend as |
| --- | --- |
| `typescript` | `ts` |
| `javascript` | `js` |
| `python` | `py` |
| `rust` | `rs` |
| `json5` | `json` |
| `yml` | `yaml` |

`langAlias` in the transformer's options adds entries or overrides these.

## TypeScript and JavaScript

`typescript(options)` runs the `twoslash` package in the build process, for `ts`, `tsx`, `js`, `jsx`, `mts` and `cts` blocks. Its options are `twoslash`'s own, such as `compilerOptions` and `extraFiles`. The transformer's `twoslashOptions` are merged over them per block. Twoslash's notation (`// ---cut---`, `// ^?`, `// @errors`) works as in Twoslash itself.

## Svelte

`svelte(options)`, from `@appulsauce/twoslash-hub/svelte`, runs `twoslash-svelte` in the build process for `svelte` blocks. It is a separate entry point, so a site without Svelte blocks needs neither `svelte` nor `twoslash-svelte`. This site registers it, so the block below is checked like the TypeScript ones; hover `count`:

```svelte
<script lang="ts">
  let count = $state(0);
</script>

<button onclick={() => (count += 1)}>{count}</button>
```

## Other languages: commands

`command(options)` runs a program once per block and reads its answer from stdout. That program can be anything that speaks the [command protocol](/docs/guide/command-protocol): a small client for the language's language server, a compiler's JSON output turned into nodes, or a script. The hub handles the Twoslash notation for it, so the program only sees plain code.

<Note>

twoslash-hub ships no command backend for a particular language yet. The protocol is what such a backend implements.

</Note>

## Writing a backend

A backend is an object with four members:

```ts
import type {Backend} from '@appulsauce/twoslash-hub';

const plain: Backend = {
  id: 'plain',
  version: '1',
  langs: ['txt'],
  run: (code) => ({code, nodes: []}),
};
```

- `id` names the backend in errors and in the cache key.
- `version` must change whenever the same code could give other nodes: the backend's own version, its compiler's, its settings. The [cache](/docs/guide/caching) keys results by it.
- `langs` are the languages it takes, after the fence names are mapped.
- `run(code, lang, options)` gets the block's code with its notation still in it, and returns the code to show and its nodes. It runs synchronously, since Shiki's transformers are synchronous.

`readNotation` and `applyNotation` do the notation handling the command backend uses, for a backend of your own that wants the same.

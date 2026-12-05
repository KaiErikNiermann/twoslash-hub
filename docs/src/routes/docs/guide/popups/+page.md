---
title: Hover popups
description: Show a hovered token's popup in a fixed layer that stays on its token, and the styles that layer needs.
---

# Hover popups

The rich renderer puts each token's popup inside its `<pre>`. A code block wider than the page scrolls sideways, which clips anything that leaves the block, so popups near its edges are cut off. `attachTwoslashPopups` shows a copy of the hovered token's popup in one `position: fixed` layer at the end of `<body>` instead.

```ts
import {attachTwoslashPopups} from '@appulsauce/twoslash-hub/client';

const detach = attachTwoslashPopups({hideDelayMs: 200});
```

## What it does

- The popup goes under its token, or above it when there is no room below. One that fits on neither side, a tall popup on a short screen, goes on the side with more room, pulled back inside the viewport, even if it then covers the token. It keeps at least `edge` px from the viewport's edges.
- While the page or the code block scrolls, the popup moves with its token. It goes away when the token leaves the visible part of the viewport or of its block.
- Moving the pointer from the token onto the popup keeps it open, so a long signature can be read and selected. Leaving both closes it after `hideDelayMs`; Escape closes it at once.
- The function returns `detach`, which removes the layer and every listener.

| Option | Default | Meaning |
| --- | --- | --- |
| `document` | the global one | the document to watch |
| `gap` | `6` | px between the token and the popup |
| `edge` | `8` | least px between the popup and the viewport's edges |
| `hideDelayMs` | `120` | ms the popup stays after the pointer leaves |
| `tokenSelector` | `pre .twoslash-hover` | the tokens that have a popup |

## Styles

The layer has the classes `twoslash twoslash-floating` and the `hidden` attribute while nothing shows. Styling stays with the site; these are the rules it needs on top of Twoslash's own stylesheet:

```css
.twoslash-floating {
  position: fixed;
  z-index: 15;
  max-inline-size: min(40rem, 100vi - 1rem);
}

.twoslash-floating[hidden] {
  display: none;
}

/* The popup inside its <pre> stays hidden; the floating copy shows. */
pre .twoslash-popup-container {
  display: none;
}

.twoslash-floating .twoslash-popup-container {
  position: static;
  opacity: 1;
  transform: none;
  pointer-events: auto;
}
```

## In a Svelte site

Attach once in the root layout, so the listeners live as long as the page:

```svelte
<script lang="ts">
  import {attachTwoslashPopups} from '@appulsauce/twoslash-hub/client';

  $effect(() => attachTwoslashPopups());
</script>
```

The effect's return value, `detach`, runs when the layout is destroyed.

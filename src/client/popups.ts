/**
 * Hover popups for Twoslash code blocks, in the browser.
 *
 * `@shikijs/twoslash`'s rich renderer puts each token's popup inside its
 * `<pre>`, which scrolls sideways and so clips anything that leaves it. This
 * shows a copy of the hovered token's popup in one fixed layer instead, and
 * keeps it on the token: it moves when the page or the code block scrolls,
 * and goes away when the token leaves the visible part of the viewport or of
 * its block. Styling stays with the site; the layer has the classes
 * `twoslash twoslash-floating`.
 */

export interface TwoslashPopupsOptions {
  /** The document to watch (default: the global one). */
  document?: Document;
  /** Distance between the token and the popup, px (default 6). */
  gap?: number;
  /** Least distance from the viewport's edges, px (default 8). */
  edge?: number;
  /** How long the popup stays after the pointer leaves the token, ms (default 120). */
  hideDelayMs?: number;
  /** Matches the tokens that have a popup (default `pre .twoslash-hover`). */
  tokenSelector?: string;
}

/** The part of `rect` inside both the viewport and the box of `clip`, or null when nothing is. */
function visiblePart(rect: DOMRect, clip: Element | null, view: Window): DOMRect | null {
  let left = Math.max(rect.left, 0);
  let top = Math.max(rect.top, 0);
  let right = Math.min(rect.right, view.innerWidth);
  let bottom = Math.min(rect.bottom, view.innerHeight);
  if (clip) {
    const box = clip.getBoundingClientRect();
    left = Math.max(left, box.left);
    top = Math.max(top, box.top);
    right = Math.min(right, box.right);
    bottom = Math.min(bottom, box.bottom);
  }
  return right > left && bottom > top ? new DOMRect(left, top, right - left, bottom - top) : null;
}

/**
 * The top of a popup `height` tall beside `anchor`: below it if it fits there,
 * else above it if it fits there. When it fits on neither side (a tall popup on
 * a short screen), it goes on the side with more room, pulled back inside the
 * viewport, so it may cover the token rather than leave the screen.
 */
function popupTop(anchor: DOMRect, height: number, viewHeight: number, gap: number, edge: number): number {
  const below = anchor.bottom + gap;
  if (below + height <= viewHeight - edge) return below;
  const above = anchor.top - gap - height;
  if (above >= edge) return above;
  const roomBelow = viewHeight - edge - below;
  const roomAbove = anchor.top - gap - edge;
  return roomBelow >= roomAbove ? Math.max(edge, Math.min(below, viewHeight - edge - height)) : edge;
}

/** Starts showing popups; returns a function that removes the layer and every listener. */
export function attachTwoslashPopups(options: TwoslashPopupsOptions = {}): () => void {
  const doc = options.document ?? document;
  const view = doc.defaultView;
  if (!view) throw new Error("twoslash-hub: the document has no window");
  const gap = options.gap ?? 6;
  const edge = options.edge ?? 8;
  const hideDelayMs = options.hideDelayMs ?? 120;
  const tokenSelector = options.tokenSelector ?? "pre .twoslash-hover";

  const layer = doc.createElement("div");
  layer.className = "twoslash twoslash-floating";
  layer.setAttribute("role", "tooltip");
  layer.hidden = true;
  layer.style.position = "fixed";
  doc.body.append(layer);

  let token: Element | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const hide = (): void => {
    clearTimeout(hideTimer);
    token = null;
    layer.hidden = true;
    layer.replaceChildren();
  };

  /** Puts the layer beside its token (see popupTop), or hides it. */
  const place = (): void => {
    frame = 0;
    if (!token) return;
    const anchor = visiblePart(token.getBoundingClientRect(), token.closest("pre"), view);
    if (!anchor) {
      hide();
      return;
    }
    const { offsetWidth: width, offsetHeight: height } = layer;
    const top = popupTop(anchor, height, view.innerHeight, gap, edge);
    const left = Math.max(edge, Math.min(anchor.left, view.innerWidth - width - edge));
    layer.style.insetBlockStart = `${String(top)}px`;
    layer.style.insetInlineStart = `${String(left)}px`;
  };

  const placeSoon = (): void => {
    if (token && frame === 0) frame = view.requestAnimationFrame(place);
  };

  const show = (target: Element): void => {
    const source = target.querySelector(".twoslash-popup-container");
    if (!source) return;
    clearTimeout(hideTimer);
    token = target;
    layer.replaceChildren(source.cloneNode(true));
    layer.hidden = false;
    place();
  };

  const hideSoon = (): void => {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, hideDelayMs);
  };

  const over = (event: Event): void => {
    if (!(event.target instanceof view.Element)) return;
    if (layer.contains(event.target)) {
      clearTimeout(hideTimer);
      return;
    }
    const target = event.target.closest(tokenSelector);
    // A token other than the shown one opens its popup; the shown one keeps it.
    if (target && target !== token) show(target);
    else if (target) clearTimeout(hideTimer);
    else if (token) hideSoon();
  };

  const key = (event: KeyboardEvent): void => {
    if (token && event.key === "Escape") hide();
  };

  // Capturing scroll sees the scrolls of every element (a code block scrolled
  // sideways), not only the page's, since scroll events do not bubble.
  const scrollOptions = { capture: true, passive: true } as const;
  doc.addEventListener("pointerover", over);
  layer.addEventListener("pointerleave", hideSoon);
  doc.addEventListener("keydown", key);
  view.addEventListener("scroll", placeSoon, scrollOptions);
  view.addEventListener("resize", placeSoon, { passive: true });

  return () => {
    hide();
    if (frame !== 0) view.cancelAnimationFrame(frame);
    doc.removeEventListener("pointerover", over);
    doc.removeEventListener("keydown", key);
    view.removeEventListener("scroll", placeSoon, scrollOptions);
    view.removeEventListener("resize", placeSoon);
    layer.remove();
  };
}

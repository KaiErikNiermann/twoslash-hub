// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { attachTwoslashPopups } from "../src/client/popups.ts";

/** Gives an element a fixed box, standing in for layout happy-dom does not do. */
function boxAt(element: Element, box: { left: number; top: number; width: number; height: number }): void {
  element.getBoundingClientRect = () => new DOMRect(box.left, box.top, box.width, box.height);
}

const frame = (): Promise<void> =>
  new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });

/** The page under test: one code block with one token, and the popups attached. */
interface Page {
  readonly pre: HTMLElement;
  readonly token: HTMLElement;
  detach: () => void;
}

const page: Page = { pre: document.createElement("pre"), token: document.createElement("span"), detach: () => {} };

const layer = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>(".twoslash-floating");
  if (!found) throw new Error("no layer");
  return found;
};

beforeEach(() => {
  document.body.innerHTML = `
    <pre class="twoslash"><code><span class="twoslash-hover"><span class="twoslash-popup-container"><code>const x: number</code></span>x</span> = 1</code></pre>
    <p>text</p>`;
  const pre = document.querySelector("pre");
  const token = document.querySelector<HTMLElement>(".twoslash-hover");
  if (!pre || !token) throw new Error("fixture");
  Object.defineProperties(globalThis, {
    innerWidth: { value: 800, configurable: true },
    innerHeight: { value: 600, configurable: true },
  });
  boxAt(pre, { left: 0, top: 100, width: 400, height: 80 });
  boxAt(token, { left: 20, top: 120, width: 10, height: 16 });
  Object.assign(page, { pre, token, detach: attachTwoslashPopups({ hideDelayMs: 10 }) });
});

afterEach(() => {
  page.detach();
});

const hover = (target: Element): void => {
  target.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
};

describe("attachTwoslashPopups", () => {
  it("shows a copy of the token's popup under the token", () => {
    expect(layer().hidden).toBe(true);
    hover(page.token);
    expect(layer().hidden).toBe(false);
    expect(layer().textContent).toBe("const x: number");
    expect(layer().style.insetBlockStart).toBe("142px");
    expect(layer().style.insetInlineStart).toBe("20px");
  });

  it("moves with its token when the page scrolls", async () => {
    hover(page.token);
    boxAt(page.pre, { left: 0, top: 40, width: 400, height: 80 });
    boxAt(page.token, { left: 20, top: 60, width: 10, height: 16 });
    dispatchEvent(new Event("scroll"));
    await frame();
    expect(layer().hidden).toBe(false);
    expect(layer().style.insetBlockStart).toBe("82px");
  });

  it("follows a sideways scroll inside the code block, whose scroll event does not bubble", async () => {
    hover(page.token);
    boxAt(page.token, { left: 5, top: 120, width: 10, height: 16 });
    page.pre.dispatchEvent(new Event("scroll", { bubbles: false }));
    await frame();
    expect(layer().style.insetInlineStart).toBe("8px");
  });

  it("goes away when its token scrolls out of view, even with the pointer resting on the popup", async () => {
    hover(page.token);
    // The pointer now rests on the popup, as when reading it; then the page scrolls.
    hover(layer());
    boxAt(page.pre, { left: 0, top: -200, width: 400, height: 80 });
    boxAt(page.token, { left: 20, top: -180, width: 10, height: 16 });
    dispatchEvent(new Event("scroll"));
    await frame();
    expect(layer().hidden).toBe(true);
    expect(layer().childElementCount).toBe(0);
  });

  it("goes away when its token is scrolled out of its code block", async () => {
    hover(page.token);
    boxAt(page.token, { left: 420, top: 120, width: 10, height: 16 });
    page.pre.dispatchEvent(new Event("scroll"));
    await frame();
    expect(layer().hidden).toBe(true);
  });

  it("opens above the token when there is no room below", () => {
    Object.defineProperty(layer(), "offsetHeight", { value: 100, configurable: true });
    boxAt(page.pre, { left: 0, top: 480, width: 400, height: 100 });
    boxAt(page.token, { left: 20, top: 540, width: 10, height: 16 });
    hover(page.token);
    expect(layer().style.insetBlockStart).toBe("434px");
  });

  it("stays on the screen when it fits neither above nor below the token", async () => {
    // 400 px on a 600 px screen, token at 250: 320 px free below, 236 above.
    Object.defineProperty(layer(), "offsetHeight", { value: 400, configurable: true });
    boxAt(page.pre, { left: 0, top: 200, width: 400, height: 200 });
    boxAt(page.token, { left: 20, top: 250, width: 10, height: 16 });
    hover(page.token);
    // On the roomier side, below, pulled up to end `edge` (8) px above the bottom.
    expect(layer().style.insetBlockStart).toBe("192px");
    boxAt(page.token, { left: 20, top: 330, width: 10, height: 16 });
    page.pre.dispatchEvent(new Event("scroll"));
    await frame();
    // Token at 330, still inside its block: 240 px free below, 316 above, so
    // above, held `edge` px below the top.
    expect(layer().style.insetBlockStart).toBe("8px");
  });

  it("hides after the pointer leaves, and at once on Escape", async () => {
    hover(page.token);
    hover(document.querySelector("p") ?? document.body);
    expect(layer().hidden).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(layer().hidden).toBe(true);
    hover(page.token);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(layer().hidden).toBe(true);
  });

  it("removes its layer and stops listening when detached", () => {
    page.detach();
    page.detach = () => {};
    expect(document.querySelector(".twoslash-floating")).toBeNull();
    hover(page.token);
    expect(document.querySelector(".twoslash-floating")).toBeNull();
  });
});

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { afterAll, describe, expect, it } from "vitest";

import { typescript } from "../src/index.ts";
import { svelte } from "../src/svelte.ts";
import { lazy, packageVersion } from "../src/versions.ts";

const scratch = mkdtempSync(path.join(tmpdir(), "twoslash-hub-versions-"));
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe("packageVersion", () => {
  it("reads a dependency's version from where the hub is installed", () => {
    expect(packageVersion("twoslash")).toMatch(/^\d+\.\d+\.\d+/u);
  });

  it("falls back to another directory, as when a bundler inlined the hub", () => {
    const manifest = path.join(scratch, "node_modules", "only-in-fallback", "package.json");
    mkdirSync(path.dirname(manifest), { recursive: true });
    writeFileSync(manifest, JSON.stringify({ name: "only-in-fallback", version: "9.8.7" }));
    expect(packageVersion("only-in-fallback", [pathToFileURL(`${scratch}/`).href])).toBe("9.8.7");
  });

  it("says what to do when the package is nowhere", () => {
    expect(() => packageVersion("twoslash-hub-no-such-package", [])).toThrow(/mark it external/u);
  });
});

describe("backend versions", () => {
  it("name the packages that produce the nodes, computed once", () => {
    expect(typescript().version).toMatch(/^twoslash@\S+ typescript@\S+$/u);
    expect(svelte().version).toMatch(/^twoslash-svelte@\S+ svelte@\S+ typescript@\S+$/u);
    let calls = 0;
    const value = lazy(() => String(++calls));
    expect([value(), value()]).toEqual(["1", "1"]);
  });
});

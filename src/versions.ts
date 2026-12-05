/** Installed package versions, for backend cache keys. */

import { readFileSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { pathToFileURL } from "node:url";

/**
 * The version of a package, resolved from this module, else from each of
 * `fallbacks` (default: the working directory). The fallback is for a site
 * whose bundler inlined the hub into its own output, from where the hub's
 * dependencies cannot be resolved under pnpm's strict layout.
 * `findPackageJSON` finds the manifest even for packages whose `exports`
 * hide `package.json`.
 */
export function packageVersion(name: string, fallbacks: readonly string[] = [pathToFileURL(`${process.cwd()}/`).href]): string {
  let manifestPath: string | undefined;
  for (const from of [import.meta.url, ...fallbacks]) {
    try {
      manifestPath = findPackageJSON(name, from);
    } catch {
      continue;
    }
    if (manifestPath !== undefined) break;
  }
  if (manifestPath === undefined) {
    throw new Error(
      `twoslash-hub: cannot find the package.json of ${name}. If a bundler inlined twoslash-hub, mark it external (Vite: ssr.external) or install ${name} next to it.`,
    );
  }
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
  if (typeof manifest === "object" && manifest !== null && "version" in manifest && typeof manifest.version === "string") {
    return manifest.version;
  }
  throw new Error(`twoslash-hub: ${manifestPath} has no version`);
}

/** A string computed on first use and kept: backend versions only a cache reads. */
export function lazy(compute: () => string): () => string {
  let value: string | undefined;
  return () => (value ??= compute());
}

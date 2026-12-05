/** Installed package versions, for backend cache keys. */

import { readFileSync } from "node:fs";
import { findPackageJSON } from "node:module";

/**
 * The version of a package as resolved from this module. `findPackageJSON`
 * finds the manifest even for packages whose `exports` hide `package.json`.
 */
export function packageVersion(name: string): string {
  const path = findPackageJSON(name, import.meta.url);
  if (path === undefined) throw new Error(`twoslash-hub: cannot find package.json of ${name}`);
  const manifest: unknown = JSON.parse(readFileSync(path, "utf8"));
  if (typeof manifest === "object" && manifest !== null && "version" in manifest && typeof manifest.version === "string") {
    return manifest.version;
  }
  throw new Error(`twoslash-hub: ${path} has no version`);
}

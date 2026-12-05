set shell := ["bash", "-eu", "-o", "pipefail", "-c"]

# The docs site's recipes (docs, docs-check, docs-lint-venv, ...), rendered
# from svelte-docs-template (.copier-answers.docs.yml).
import 'docs/docs.just'

# The repository on GitHub, named so gh never has to guess it.
repo := "KaiErikNiermann/twoslash-hub"

# List recipes
default:
    @just --list

# --- Development setup ---

# Install dependencies (frozen lockfile)
install:
    pnpm install --frozen-lockfile

# --- Library ---

# Compile src/ to dist/ with tsc
build:
    pnpm build

# Type-check the sources and the tests
typecheck:
    pnpm typecheck

# Lint with ESLint (typescript-eslint strict, sonarjs, unicorn, security)
lint:
    pnpm lint

# Fix what ESLint can fix
fmt:
    pnpm lint:fix

# Run the tests (unit tests, the stub backend, popups in happy-dom)
[positional-arguments]
test *args:
    pnpm exec vitest run "$@"

# Re-run the tests on change
test-watch:
    pnpm test:watch

# Copy-paste duplication in src/ and test/ (threshold 0)
dup:
    pnpm exec jscpd --config .jscpd.json --silent

# Unused files, exports and dependencies (knip.config.ts)
unused:
    pnpm exec knip

# Pack the package into .scratch/pack/, as a site vendors it
pack: build
    mkdir -p .scratch/pack
    pnpm pack --pack-destination .scratch/pack

# --- Combined ---

# Everything the pre-push hook runs: lint, types, duplication, unused code, tests, build, docs
check: lint typecheck dup unused test build docs-check

# --- Versioning ---

# Show the current version
version:
    @just _version

# Internal: print the version from its source of truth
_version:
    @node -p "require('./package.json').version"

# Internal: write the version everywhere it lives (only package.json today)
_sync-versions version:
    #!/usr/bin/env bash
    set -euo pipefail
    npm version "{{ version }}" --no-git-tag-version --allow-same-version >/dev/null
    echo "Synced every version to {{ version }}"

# Internal: strip an optional leading 'v' and validate X.Y.Z[-pre] (prints it)
_normalize-version version:
    #!/usr/bin/env bash
    set -euo pipefail
    v="{{ version }}"
    v="${v#v}"
    if [[ ! "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
      echo "error: invalid version '{{ version }}', expected X.Y.Z (a leading v is allowed)" >&2
      exit 1
    fi
    printf '%s' "$v"

# Internal: the next version for a bump kind (major | minor | patch)
_bumped kind:
    #!/usr/bin/env bash
    set -euo pipefail
    IFS='.' read -r major minor patch <<< "$(just _version | cut -d- -f1)"
    case "{{ kind }}" in
      major) echo "$((major + 1)).0.0" ;;
      minor) echo "$major.$((minor + 1)).0" ;;
      patch) echo "$major.$minor.$((patch + 1))" ;;
      *) echo "error: bump kind must be major, minor or patch, not '{{ kind }}'" >&2; exit 1 ;;
    esac

# --- Release ---
#
# just release minor -> the tag's Release workflow checks it and drafts a GitHub
# release with the package tarball -> just gh-release NOTES.md publishes it.

# Bump (major | minor | patch), check, commit, tag, push; then `just gh-release NOTES.md`
release kind="patch":
    #!/usr/bin/env bash
    set -euo pipefail
    just _clean-tree
    just _release "$(just _bumped {{ kind }})"

# Release an exact version (same steps as `release`)
release-version version:
    #!/usr/bin/env bash
    set -euo pipefail
    just _clean-tree
    just _release "$(just _normalize-version {{ version }})"

# Internal: sync, check, commit, tag and push. On a failed check the bump stays in
# place: fix it and re-run `just _release X.Y.Z`, or `git checkout -- .` to drop it.
_release version:
    #!/usr/bin/env bash
    set -euo pipefail
    version="{{ version }}"
    just _sync-versions "$version"
    just check
    # _clean-tree ran first, so the version sync is the only tracked change.
    git add -u
    git commit -m "chore(release): $version"
    git tag "v$version"
    git push
    git push origin "v$version"
    echo "Tagged and pushed v$version. Next: just watch-release, then just gh-release NOTES.md"

# Internal: refuse to release from a tree with uncommitted changes
_clean-tree:
    #!/usr/bin/env bash
    set -euo pipefail
    if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
      echo "error: commit or stash your changes first; a release commit holds only the version." >&2
      exit 1
    fi

# Watch the Release workflow of a tag (default: the current version) draft its release
watch-release tag="":
    #!/usr/bin/env bash
    set -euo pipefail
    tag="{{ tag }}"
    tag="${tag:-v$(just _version)}"
    # The run is found by its tag, never as "the latest run": other pushes share the list.
    run=""
    for _ in $(seq 1 30); do
      run=$(gh run list -R {{ repo }} --workflow release.yml --branch "$tag" -L 1 --json databaseId --jq '.[0].databaseId // empty')
      [ -n "$run" ] && break
      sleep 10
    done
    if [ -z "$run" ]; then echo "error: no Release run for $tag after 5 minutes" >&2; exit 1; fi
    gh run watch "$run" -R {{ repo }} --exit-status --interval 30
    gh release view "$tag" -R {{ repo }} --json isDraft,assets --jq '"draft: \(.isDraft), assets: \([.assets[].name] | join(", "))"'

# Publish the drafted GitHub release of the current version with notes from a file
gh-release notes:
    #!/usr/bin/env bash
    set -euo pipefail
    tag="v$(just _version)"
    gh release edit "$tag" -R {{ repo }} --title "$tag" --notes-file "{{ notes }}" --draft=false
    echo "Published $tag: https://github.com/{{ repo }}/releases/tag/$tag"

# Re-tag HEAD and re-run the Release workflow for an existing version
rerun version:
    #!/usr/bin/env bash
    set -euo pipefail
    version=$(just _normalize-version "{{ version }}")
    git push
    git tag -d "v$version" 2>/dev/null || true
    git push --delete origin "v$version" 2>/dev/null || true
    git tag "v$version"
    git push origin "v$version"
    echo "Re-triggered the Release workflow for v$version"

# --- Publishing ---

# Show what an npm publish would upload, uploading nothing
publish-dry:
    pnpm publish --dry-run --no-git-checks

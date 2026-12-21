---
name: library-api-review
description: Reviews a branch for accidental breaks in the published ngx-vest-forms public API and returns APPROVE or BLOCK. Use after editing anything under packages/ngx-vest-forms/src, and before tagging a release.
context: fork
background: false
allowed-tools: Bash(git diff *) Bash(git log *) Read Grep Glob
metadata:
  internal: true
---

# Library API review

A release publishes the release branch as it is, and semantic-release takes the version from the commit messages. An unintended change to the public surface, or a breaking change without its footer, reaches every consumer under the wrong version. The invariant is a **Stable Import Path** (see `GLOSSARY.md`) and a stable public API.

The public surface is exactly what `packages/ngx-vest-forms/src/public-api.ts` re-exports. A symbol outside it, or marked `/** @internal */`, is outside the contract.

## Steps

1. Pick the base: the argument when one is given (a release review passes the last release tag), otherwise `origin/master`. Scope the diff with `git diff --stat <base>...HEAD -- packages/ngx-vest-forms/src`. If `public-api.ts` changed, read its full diff.
2. Classify every change to the public surface:
   - **Breaking**: removed or renamed export, changed type signature, narrowed accepted input, widened required input, widened return type, removed enum or union member, changed runtime behaviour of an exported symbol, tightened generic constraint.
   - **Additive**: new export, new optional parameter, narrowed return type.
   - **Internal-only**: changes behind non-exported or `@internal` symbols.
3. For each Breaking change, check the commits in the range (`git log --format='%s%n%b' <base>..HEAD`). It is acceptable only when a commit carries a `BREAKING CHANGE:` footer. A conventional-commit `!` alone is not enough here: `.releaserc` uses the default angular preset, which ignores `!`, so the break is missing from the release notes and, without another footer in the release, ships as a non-major bump.
4. Confirm each changed exported symbol has matching spec changes (`*.spec.ts` beside the source). An added or removed runtime export also changes the export list in `packages/ngx-vest-forms/src/public-api.spec.ts`; type-only exports are not in that list.
5. Run `pnpm build:lib && pnpm check:consumer` with Socket Firewall on PATH. Compare the declaration goldens for both entry points in `.github/api/`. After classifying an intentional change, run `pnpm api:update`, review the diff, then rerun `pnpm check:consumer` to test the tarball.

Finish when every public API change is classified, each breaking change passes steps 3 and 4, and the consumer check passes.

## Verdict

- **APPROVE**: only Additive or Internal-only changes, or Breaking changes flagged in a commit and covered by updated tests.
- **BLOCK**: one line per unflagged Breaking change, `path:line symbol — what broke — required fix (restore export / add BREAKING CHANGE footer / add deprecation shim)`.

Treat an uncertain change to `public-api.ts` as BLOCK and name the ambiguity.

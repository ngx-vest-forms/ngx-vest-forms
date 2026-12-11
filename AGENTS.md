# ngx-vest-forms

Shared instructions for every coding agent in this repo. Skills live in `.agents/skills/`; `.claude/skills` is a symlink to it.

This codebase is yours to shape and keep improving: follow the boy scout rule and leave code you touch or reuse simpler than you found it, changing working code only when that removes real complexity or a real defect.

## Pointers

- Code that uses ngx-vest-forms or Vest: load the `ngx-vest-forms` and `vestjs` skills first. They hold the invariants (`[ngModel]` binding, `name` = Field Path, Vest 6 suite shape). `pnpm check:boundaries` enforces the template rules and the declared library imports; `pnpm lint` enforces the import boundaries between the apps and the library.
- Forms in this repo are template-driven with ngx-vest-forms by design. Angular's own guidance (the `angular-developer` skill, the `get_best_practices` tool) prefers Signal Forms for a new form; that preference does not apply here.
- Project vocabulary: `GLOSSARY.md`. Past decisions and their reasons: `docs/adr/`.
- A change to wrappers, ARIA association, submit focus, default styles or an examples page: follow the contributor rules in `ACCESSIBILITY.md`, and add any new barrier you find to its known limitations.
- Public surface of the library: exactly what `packages/ngx-vest-forms/src/public-api.ts` exports.
- Read the matching section of `.agents/workspace-traps.md` when:
  - lint fails on a warning count;
  - you edit or review a file under `.agents/skills/`, or `pnpm check:skills` fails;
  - an Nx task passes without running, a socket or `pnpm install` permission error shows, or a browser does not start;
  - an Nx or Angular MCP tool is missing or fails;
  - the secret scan fails, or you see the key in `context7.json`;
  - you prepare a release, or edit `.releaserc` or a workflow that publishes.

## Branches

- `master` is v3, the current line. Target it by default. A PR into it needs the `ci` and `pr-title` checks.
- `release/v2.x` and `release/v1.x` are maintenance-only for their major: bug fixes and security patches.
- `beta` and `rc` are prerelease branches. They only ever fast-forward to `master` and never get commits of their own.
- Merging never publishes. Every release, stable or prerelease, goes out through a manual `workflow_dispatch` of `.github/workflows/cd.yml`, dispatched with `--ref` set to the branch being released, and waits for approval on the `npm-publish` environment. Branch-to-channel mapping lives in `.releaserc`; `docs/RELEASE.md` has the steps.
- Dependabot npm PRs with no semver-major update merge automatically once the required checks pass. GitHub Actions updates always wait for a human, because some of those actions run in the publishing job.

## Stops

Carry a task through without a check-in while no step needs a decision. Stop and ask before a `cd.yml` dispatch that publishes (`dry_run=false`, or any dispatch on `release/v1.x` or `release/v2.x`, which have no dry run), a push to `master`, `beta`, `rc` or `release/**`, and a force-push.

## Library changes

1. Implement in `packages/ngx-vest-forms/src/lib/`.
2. Export the supported surface from `public-api.ts`.
3. Add or update usage in `apps/examples/`.
4. Add or update tests.
5. Update the docs and every skill or reference file that covers the feature.

Done when `pnpm verify` passes; `pnpm coverage:gaps` lists the uncovered lines when the coverage gate fails. CI adds the browser and E2E tests; the `run-examples` skill has the local commands.

After a change, run `pnpm check`. Keep a red check red until the code is correct: a weaker test, a skipped test or a lower threshold is not a correction.

Versions in `package.json` are hard limits. Code that needs a newer Angular, TypeScript, Vest or test-runner feature needs a stated reason in the PR.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->

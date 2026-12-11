# Workspace traps

Reference for the failures that the code and the configs do not explain. `AGENTS.md` names the trigger for each section.

## Lint warning count

`--max-warnings` in each `project.json` holds that project's current count, so one new warning fails lint. Fix the warning (`pnpm exec oxlint -c oxlint.config.ts <file>` shows it), and lower the number when you remove warnings.

## Skills

`pnpm check:skills` guards `.agents/skills/`, and its messages say how to fix a failure.

- `ngx-vest-forms` and `vestjs` are the public skills that `npx skills add ngx-vest-forms/ngx-vest-forms` installs. Their TypeScript examples must compile.
- Maintainer skills set `metadata.internal: true`, which hides them from `npx skills add`.
- Upstream skills stay identical to their upstream. `angular-developer` is Angular's (`skills-lock.json`); update it with `npx skills update -p`. The Nx skills (`nx-*`) are recorded in `.agents/nx-skills-lock.json`. `playwright-cli` must match the copy inside the installed `playwright-core`: after a Playwright update that changes it, run `npx playwright cli install --skills=agents`.
- In a code review, raise no findings on the upstream skills: a defect there goes to `angular/skills` or `nrwl/nx-ai-agents-config`. `.coderabbit.yaml` and `.oxfmtrc.json` exclude the same folders, and the check fails when a new upstream skill is missing from either.
- The Nx skills belong to the Nx installer, which writes every Nx skill and an Nx block in `AGENTS.md`. Refresh them with `pnpm nx configure-ai-agents --agents codex`, delete the block between the `nx configuration` comments from `AGENTS.md` (`pnpm check:workflows` fails while it is there), then run `node .github/scripts/check-agent-skills.mjs --write-nx-lock`. That command deletes the skills in the lock's `excluded` map, which gives the reason for each, and records the others. Watch CI with `gh`.
- The `claude` and `copilot` targets of the Nx installer recreate `CLAUDE.md`, `.claude/settings.json` and `.github/skills/`. This repo has removed them, and `pnpm check:workflows` fails when one comes back.

## Sandbox

- `nx.json` turns the Nx daemon off (`useDaemonProcess: false`). In a sandbox its file watcher gets no events, so a task hits a stale cache after a source edit and passes without running.
- Nx needs its Unix sockets under `/tmp/.nx` and `~/.nx` ([Nx guide](https://nx.dev/docs/kb/nx-sandbox-unix-sockets)).
- `pnpm install` needs write access to the pnpm store.
- The `test-browser` and `e2e` targets and `npx playwright cli` start a browser only outside the sandbox.

## MCP servers

- The Nx MCP server (`nx_docs`) comes from the `nx` Claude Code plugin (`nrwl/nx-ai-agents-config` marketplace). The repo does not enable it. Enable `nx@nx-claude-plugins` in your `.claude/settings.local.json`, or read `pnpm nx <command> --help`. Run every Nx command as `pnpm nx ...`.
- The `angular-cli` MCP server (`.mcp.json`) finds no Angular workspace, because Nx replaces `angular.json`: its `list_projects` tool fails. `--read-only` removes `devserver_start`, `devserver_stop` and `run_target`, which need that workspace. Use its `search_documentation` and `get_best_practices` tools, and run targets with `pnpm nx`.

## Keys in the repo

`context7.json` holds a public `pk_` key that Context7's library-claim flow asks you to commit; keep it tracked. The Context7 secret is the `ctx7sk-` API key, which stays in your MCP client config or `CONTEXT7_API_KEY`. The `Secret scan` step of `ci.yml` fails the build on a committed secret.

## Releases

`cd.yml` publishes through npm Trusted Publishing. Its `NPM_CONFIG_REGISTRY` stays at `https://registry.npmjs.org/` with the trailing slash, or the OIDC exchange is skipped; `pnpm check:workflows` enforces the value.

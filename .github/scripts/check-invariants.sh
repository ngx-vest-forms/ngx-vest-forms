#!/usr/bin/env bash
# Repo invariants that a plain lint does not catch. Run from the repo root.
#
# 1. NPM_CONFIG_REGISTRY in a workflow is exactly https://registry.npmjs.org/.
#    @semantic-release/npm starts the OIDC (Trusted Publisher) token exchange
#    only on that exact string, so a dropped trailing slash breaks the release
#    with ENONPMTOKEN (fixed in 94a092c3).
# 2. The docs, READMEs and first-party skills do not use the "Avoid" terms of
#    GLOSSARY.md that have no other meaning. The list is short on purpose;
#    extend it when GLOSSARY.md gains an unambiguous Avoid term.
# 3. The repo tracks no plan or archive folder, no plan file, no image outside
#    an app's assets, and no agent instruction file other than AGENTS.md. Git
#    history and the issue tracker hold plans and old text; a tracked copy
#    goes stale and loads into every agent that searches the repo.
# 4. AGENTS.md does not have the block that the Nx installer writes.
#
# Textual, like check-action-pins.sh: it reads `KEY: value` and `KEY=value`
# lines and skips comment lines.
#
# Usage: check-invariants.sh [workflows-dir]   (default: .github/workflows)
set -euo pipefail

dir="${1:-.github/workflows}"
expected='https://registry.npmjs.org/'
status=0

shopt -s nullglob
files=("$dir"/*.yml "$dir"/*.yaml)
shopt -u nullglob

if [ "${#files[@]}" -eq 0 ]; then
  echo "::error::Invariant check found no workflow files in $dir"
  exit 2
fi

# One line per NPM_CONFIG_REGISTRY assignment: "ok" or "bad", then file:line: value.
assignments=$(awk -v want="$expected" -v q="'" '
  /^[[:space:]]*#/ { next }
  match($0, /NPM_CONFIG_REGISTRY[[:space:]]*[:=][[:space:]]*/) {
    value = substr($0, RSTART + RLENGTH)
    sub(/[[:space:]]+#.*$/, "", value)
    sub(/[[:space:]]+$/, "", value)
    gsub("^[\"" q "]|[\"" q "]$", "", value)
    tag = (value == want) ? "ok " : "bad "
    print tag FILENAME ":" FNR ": " value
  }
' "${files[@]}") || {
  echo "::error::Invariant check failed to read the workflow files in $dir"
  exit 2
}

bad=$(printf '%s\n' "$assignments" | sed -n 's/^bad //p')

if [ -z "$assignments" ]; then
  echo "::error::No workflow sets NPM_CONFIG_REGISTRY. cd.yml needs it, or semantic-release skips the npm OIDC token exchange (ENONPMTOKEN). Set it to $expected"
  status=1
elif [ -n "$bad" ]; then
  echo "::error::NPM_CONFIG_REGISTRY must be exactly $expected, with the trailing slash. @semantic-release/npm skips the npm OIDC token exchange for any other value and the release fails with ENONPMTOKEN. Change these lines:"
  echo "$bad"
  status=1
fi

# Upstream skills keep their own wording, so their folders are excluded.
glossary_hits=$(grep -rniE \
  'sub-form|subform|demo app|companion app|blur save([^sd]|$)|blur hook|soft error|publishable library|dependency map' \
  --include='*.md' \
  --exclude-dir=migration --exclude-dir=adr --exclude-dir=node_modules \
  --exclude-dir=angular-developer --exclude-dir='nx-*' --exclude-dir=link-workspace-packages \
  docs README.md AGENTS.md ACCESSIBILITY.md .agents/skills apps packages || true)

if [ -n "$glossary_hits" ]; then
  echo "::error::These terms are marked Avoid in GLOSSARY.md. Use the term GLOSSARY.md prefers:"
  echo "$glossary_hits"
  status=1
fi

# A snapshot without .git has no index to read; the file tree stands in.
tracked=$(git ls-files 2>/dev/null || find . \
  \( -name node_modules -o -name dist -o -name coverage -o -name tmp -o -name '.nx' \
  -o -name '.angular' -o -name test-results -o -name playwright-report \) -prune \
  -o -type f -print | sed 's|^\./||')

stray_hits=$(printf '%s\n' "$tracked" | grep -iE \
  '(^|/)(\.?plans?|archives?|archived)/|(^|/)(PLAN|TODO)[^/]*\.md$' || true)
if [ -n "$stray_hits" ]; then
  echo "::error::Plans and archives are not tracked. Put open work in an issue, and delete finished plans (git history keeps them):"
  echo "$stray_hits"
  status=1
fi

image_hits=$(printf '%s\n' "$tracked" | grep -iE '\.(png|jpe?g|gif|webp|mp4|mov)$' \
  | grep -vE '^apps/[^/]+/src/assets/' || true)
if [ -n "$image_hits" ]; then
  echo "::error::Images are tracked only as app assets (apps/<app>/src/assets). Attach a screenshot to its pull request instead:"
  echo "$image_hits"
  status=1
fi

instruction_hits=$(printf '%s\n' "$tracked" | grep -E \
  '(^|/)(CLAUDE\.md|GEMINI\.md|\.cursorrules|\.windsurfrules|copilot-instructions\.md)$|^\.(cursor|windsurf)/|^\.github/(skills|agents)/|^\.claude/settings\.json$' || true)
if [ -n "$instruction_hits" ]; then
  echo "::error::AGENTS.md is the one agent instruction file, and .agents/skills holds the skills. Move the rule there and delete:"
  echo "$instruction_hits"
  status=1
fi

# The Nx installer adds its block again on every refresh. The block tells an
# agent to use an MCP server that this repo does not enable, and an ablation
# found no gain from it; the Nx skills carry the same guidance on demand.
if grep -q 'nx configuration start' AGENTS.md; then
  echo "::error::AGENTS.md has the Nx installer block again. Delete the lines from '<!-- nx configuration start-->' to '<!-- nx configuration end-->'."
  status=1
fi

if [ "$status" -eq 0 ]; then
  echo "NPM_CONFIG_REGISTRY is $expected, no Avoid term from GLOSSARY.md is in use, and no plan, stray image or second instruction file is tracked."
fi
exit "$status"

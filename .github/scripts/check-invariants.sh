#!/usr/bin/env bash
# Repo invariants that a plain lint does not catch. Run from the repo root.
#
# 1. NPM_CONFIG_REGISTRY in a workflow is exactly https://registry.npmjs.org/.
#    @semantic-release/npm starts the OIDC (Trusted Publisher) token exchange
#    only on that exact string, so a dropped trailing slash breaks the release
#    with ENONPMTOKEN (fixed in 94a092c3).
# 2. The docs and READMEs do not use the "Avoid" terms of GLOSSARY.md that
#    have no other meaning. The list is short on purpose; extend it when
#    GLOSSARY.md gains an unambiguous Avoid term.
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

glossary_hits=$(grep -rniE \
  'sub-form|subform|demo app|companion app|blur save|blur hook|soft error|publishable library|dependency map' \
  --exclude-dir=migration --exclude-dir=upstream --exclude-dir=adr \
  docs README.md packages/ngx-vest-forms/README.md AGENTS.md || true)

if [ -n "$glossary_hits" ]; then
  echo "::error::These terms are marked Avoid in GLOSSARY.md. Use the term GLOSSARY.md prefers:"
  echo "$glossary_hits"
  status=1
fi

if [ "$status" -eq 0 ]; then
  echo "NPM_CONFIG_REGISTRY is $expected and no Avoid term from GLOSSARY.md is in use."
fi
exit "$status"

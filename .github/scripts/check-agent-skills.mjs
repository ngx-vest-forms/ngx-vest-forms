#!/usr/bin/env node
// Guards who owns each skill in .agents/skills:
//
// - Public skills (ngx-vest-forms, vestjs) are ours and are what
//   `npx skills add ngx-vest-forms/ngx-vest-forms` is for.
// - Maintainer skills are ours and set `metadata.internal: true`, which hides
//   them from `npx skills add`.
// - Upstream skills belong to their installer and carry no local edits:
//   - skills-lock.json: installed with the `skills` CLI (Angular).
//   - .agents/nx-skills-lock.json: installed with `nx configure-ai-agents`.
//     That installer writes every Nx skill. The lock's `excluded` map names
//     the ones this repo does not keep, with the reason for each, and
//     --write-nx-lock deletes them.
//   - playwright-cli: installed with `npx playwright cli install --skills=agents`
//     from the copy inside the installed playwright-core, which is its lock.
//     A Playwright update that changes the skill fails this check until the
//     skill is installed again.
//   Each lock records the hash of `skills-lock.json` version 2 (`skills` CLI
//   1.10): sha256 over each file's path, length and content, sorted by path,
//   without `metadata.json`.
//
// Usage: node .github/scripts/check-agent-skills.mjs [--write-nx-lock]
//   --write-nx-lock  delete the excluded Nx skills and record the others,
//                    after a refresh with
//                    `pnpm nx configure-ai-agents --agents codex`
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const skillsDir = path.join(root, '.agents/skills');
const nxLockPath = path.join(root, '.agents/nx-skills-lock.json');
const publicSkills = new Set(['ngx-vest-forms', 'vestjs']);
const cliLocked = JSON.parse(readFileSync(path.join(root, 'skills-lock.json'), 'utf8')).skills;
const playwrightSkill = 'playwright-cli';

function collectFiles(baseDir, currentDir = baseDir) {
  return readdirSync(currentDir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      return ['.git', '__pycache__', '__pypackages__'].includes(entry.name) ? [] : collectFiles(baseDir, full);
    }
    if (!entry.isFile() || entry.name === 'metadata.json') return [];
    const content = readFileSync(full);
    return [
      {
        relativePath: Buffer.from(path.relative(baseDir, full).split(path.sep).join('/')),
        // The CLI hashes CRLF as LF in text files.
        content: content.includes(0) ? content : Buffer.from(content.toString('latin1').replaceAll('\r\n', '\n'), 'latin1'),
      },
    ];
  });
}

function folderHash(skillDir) {
  const hash = createHash('sha256');
  for (const file of collectFiles(skillDir).sort((a, b) => Buffer.compare(a.relativePath, b.relativePath))) {
    hash.update(file.relativePath);
    hash.update(`\0${file.content.length}\0`);
    hash.update(file.content);
  }
  return hash.digest('hex');
}

function isInternal(skillFile) {
  // Line by line: one pattern over the whole block backtracks exponentially.
  const lines = (readFileSync(skillFile, 'utf8').split(/^---[ \t]*$/m)[1] ?? '').split('\n');
  const start = lines.findIndex((line) => /^metadata:[ \t]*$/.test(line));
  if (start === -1) return false;
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === '') continue;
    if (!/^[ \t]/.test(line)) break;
    if (/^[ \t]+internal:[ \t]*["']?(?:true|1)["']?[ \t]*$/.test(line)) return true;
  }
  return false;
}

const nxLock = JSON.parse(readFileSync(nxLockPath, 'utf8'));
const nxExcluded = Object.keys(nxLock.excluded);

if (process.argv.includes('--write-nx-lock')) {
  for (const name of nxExcluded) rmSync(path.join(skillsDir, name), { recursive: true, force: true });
}

const skillNames = readdirSync(skillsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(path.join(skillsDir, entry.name, 'SKILL.md')))
  .map((entry) => entry.name)
  .sort();

if (process.argv.includes('--write-nx-lock')) {
  // After a refresh, every skill that is not ours and not in skills-lock.json
  // came from the Nx installer.
  const nxSkills = skillNames.filter(
    (name) =>
      !publicSkills.has(name) &&
      !(name in cliLocked) &&
      name !== playwrightSkill &&
      !isInternal(path.join(skillsDir, name, 'SKILL.md')),
  );
  const lock = {
    source: 'nrwl/nx-ai-agents-config',
    excluded: nxLock.excluded,
    skills: Object.fromEntries(nxSkills.map((name) => [name, folderHash(path.join(skillsDir, name))])),
  };
  writeFileSync(nxLockPath, `${JSON.stringify(lock, null, 2)}\n`);
  console.log(`Wrote ${nxSkills.length} Nx skills to ${path.relative(root, nxLockPath)}.`);
  process.exit(0);
}

const requireFromRoot = createRequire(path.join(root, 'package.json'));
const playwrightCoreManifest = createRequire(requireFromRoot.resolve('playwright/package.json')).resolve(
  'playwright-core/package.json',
);
const playwrightCoreVersion = JSON.parse(readFileSync(playwrightCoreManifest, 'utf8')).version;

const upstream = {
  [playwrightSkill]: {
    hash: folderHash(path.join(path.dirname(playwrightCoreManifest), 'lib/tools/skills', playwrightSkill)),
    source: `playwright-core ${playwrightCoreVersion}`,
    restore: '`npx playwright cli install --skills=agents`',
  },
  ...Object.fromEntries(
    Object.entries(cliLocked).map(([name, entry]) => [
      name,
      { hash: entry.computedHash, source: entry.source, restore: '`npx skills update -p`' },
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(nxLock.skills).map(([name, hash]) => [
      name,
      {
        hash,
        source: nxLock.source,
        restore:
          '`pnpm nx configure-ai-agents --agents codex`, then `node .github/scripts/check-agent-skills.mjs --write-nx-lock`',
      },
    ]),
  ),
};

const errors = [];

for (const [name, entry] of Object.entries(upstream)) {
  const skillDir = path.join(skillsDir, name);
  if (!existsSync(skillDir)) {
    errors.push(`${name}: recorded as an upstream skill (${entry.source}) but missing. Restore it with ${entry.restore}.`);
  } else if (folderHash(skillDir) !== entry.hash) {
    errors.push(
      `${name}: differs from its recorded upstream content (${entry.source}). Upstream skills carry no local edits: ` +
        `discard the change, or take a new upstream version with ${entry.restore}.`,
    );
  }
}

for (const name of nxExcluded) {
  if (existsSync(path.join(skillsDir, name))) {
    errors.push(
      `${name}: excluded in .agents/nx-skills-lock.json (${nxLock.excluded[name]}) but present. ` +
        'Delete it with `node .github/scripts/check-agent-skills.mjs --write-nx-lock`.',
    );
  }
}

// The formatter and the CodeRabbit review must leave upstream skills alone.
const excluders = [
  {
    file: '.oxfmtrc.json',
    patterns: JSON.parse(readFileSync(path.join(root, '.oxfmtrc.json'), 'utf8')).ignorePatterns,
  },
  {
    file: '.coderabbit.yaml',
    // Path filters of the form `- '!<folder>/**'`.
    patterns: readFileSync(path.join(root, '.coderabbit.yaml'), 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith("- '!") && line.endsWith("/**'"))
      .map((line) => line.slice("- '!".length, -"/**'".length)),
  },
];
/** Glob match where `*` stays inside one path segment. */
const matches = (pattern, target) =>
  new RegExp(
    `^${pattern
      .split('*')
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('[^/]*')}$`,
  ).test(target);

for (const name of Object.keys(upstream)) {
  for (const { file, patterns } of excluders) {
    if (!patterns.some((pattern) => matches(pattern, `.agents/skills/${name}`))) {
      errors.push(`${name}: upstream skill without an exclusion in ${file}. Add \`.agents/skills/${name}\` there.`);
    }
  }
}

for (const name of skillNames) {
  const internal = isInternal(path.join(skillsDir, name, 'SKILL.md'));
  if (name in upstream || nxExcluded.includes(name)) continue;
  if (publicSkills.has(name) && internal) {
    errors.push(`${name}: a public skill must not set metadata.internal.`);
  } else if (!publicSkills.has(name) && !internal) {
    errors.push(
      `${name}: unknown owner. A maintainer skill sets \`metadata.internal: true\` in its frontmatter, so ` +
        '`npx skills add` does not offer it. A new Nx skill is recorded with ' +
        '`node .github/scripts/check-agent-skills.mjs --write-nx-lock`.',
    );
  }
}

for (const error of errors) console.error(`::error::${error}`);
console.log(`Agent skills: ${Object.keys(upstream).length} upstream, ${errors.length} errors.`);
process.exit(errors.length > 0 ? 1 : 0);

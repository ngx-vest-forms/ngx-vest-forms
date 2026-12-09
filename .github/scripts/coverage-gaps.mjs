#!/usr/bin/env node
// Prints the uncovered lines and branches per file from the lcov reports in
// coverage/. The test run's console shows only totals, so use this to see
// which code a failed coverage threshold points at. It reads the report of
// the last run; run `pnpm nx run ngx-vest-forms:test --coverage` first.
//
// Usage: node .github/scripts/coverage-gaps.mjs [lcov.info ...]
//   default: every coverage/**/lcov.info
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

function findLcov(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return findLcov(full);
    return entry.name === 'lcov.info' ? [full] : [];
  });
}

// [3, 4, 5, 9] -> "3-5, 9"
function ranges(lines) {
  const sorted = [...new Set(lines)].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < sorted.length; i++) {
    let end = i;
    while (sorted[end + 1] === sorted[end] + 1) end++;
    out.push(end > i ? `${sorted[i]}-${sorted[end]}` : `${sorted[i]}`);
    i = end;
  }
  return out.join(', ');
}

const reports = process.argv.length > 2 ? process.argv.slice(2) : findLcov('coverage');
if (reports.length === 0) {
  console.error(
    'No coverage/**/lcov.info found. Run `pnpm nx run ngx-vest-forms:test --coverage` first.'
  );
  process.exit(1);
}

let gaps = 0;
for (const report of reports) {
  let file = '';
  let lines = [];
  let branches = [];
  const flush = () => {
    if (file && (lines.length || branches.length)) {
      gaps++;
      console.log(file);
      if (lines.length) console.log(`  lines: ${ranges(lines)}`);
      if (branches.length) console.log(`  branches on lines: ${ranges(branches)}`);
    }
  };
  for (const row of readFileSync(report, 'utf8').split('\n')) {
    if (row.startsWith('SF:')) {
      file = row.slice(3);
      lines = [];
      branches = [];
    } else if (row.startsWith('DA:')) {
      const [line, hits] = row.slice(3).split(',').map(Number);
      if (hits === 0) lines.push(line);
    } else if (row.startsWith('BRDA:')) {
      const [line, , , taken] = row.slice(5).split(',');
      if (taken === '-' || taken === '0') branches.push(Number(line));
    } else if (row === 'end_of_record') {
      flush();
      file = '';
    }
  }
}

if (gaps === 0) console.log('No uncovered lines or branches.');

/**
 * Source rewrites for the v2 to v3 migration.
 *
 * The functions work on text and use no package, so the published schematic
 * needs no dependency in the application that runs it. Every rewrite is
 * idempotent: v3 source comes back unchanged.
 */

import {
  LIBRARY_IMPORT,
  migrateLibraryImports,
  parseSpecifiers,
} from './imports';
import {
  MANUAL_EXPORTS,
  type MigrationNote,
  type MigrationResult,
} from './tables';
import { migrateStyles, migrateTemplate, templateNotes } from './templates';
import { endOfString, findAll, lineOf, maskLiterals } from './text';
import { fieldFocusNotes, migrateVestSuites } from './vest-suites';

export { MIGRATION_GUIDE_URL } from './tables';
export type { MigrationNote, MigrationResult } from './tables';
export { migrateStyles, migrateTemplate } from './templates';

export function migrateFile(path: string, content: string): MigrationResult {
  if (path.endsWith('.html')) {
    const migrated = migrateTemplate(content);
    return { content: migrated, notes: templateNotes(migrated) };
  }
  if (path.endsWith('.css') || path.endsWith('.scss')) {
    return { content: migrateStyles(content), notes: [] };
  }
  if (path.endsWith('.ts') && !path.endsWith('.d.ts')) {
    return migrateTypeScript(content);
  }
  return { content, notes: [] };
}

function migrateTypeScript(source: string): MigrationResult {
  const suites = migrateVestSuites(
    migrateLibraryImports(migrateInlineTemplates(source))
  );
  // The notes are read from the final text, so their lines match the file.
  const { content } = suites;
  const notes = [
    ...inlineTemplates(content).flatMap(({ start, end }) =>
      templateNotes(content.slice(start, end), lineOf(content, start) - 1)
    ),
    ...fieldFocusNotes(content, suites.kept),
    ...typeScriptNotes(content),
  ];
  notes.sort((a, b) => a.line - b.line);
  return { content, notes };
}

type Range = { start: number; end: number };

/** The text of every string that follows `template:` in code. */
function inlineTemplates(source: string): Range[] {
  const ranges: Range[] = [];
  const opener = /\btemplate\s*:\s*([`'"])/g;
  const code = maskLiterals(source);
  for (let found = opener.exec(code); found; found = opener.exec(code)) {
    const start = found.index + found[0].length;
    const end = endOfString(source, start, found[1] ?? '`');
    if (end === -1) break;
    ranges.push({ start, end });
    opener.lastIndex = end;
  }
  return ranges;
}

function migrateInlineTemplates(source: string): string {
  let out = '';
  let index = 0;
  for (const { start, end } of inlineTemplates(source)) {
    out +=
      source.slice(index, start) + migrateTemplate(source.slice(start, end));
    index = end;
  }
  return out + source.slice(index);
}

function typeScriptNotes(content: string): MigrationNote[] {
  const notes: MigrationNote[] = [];
  const add = (pattern: RegExp, message: string): void => {
    for (const index of findAll(content, pattern)) {
      notes.push({ line: lineOf(content, index), message });
    }
  };

  const imported = [...content.matchAll(LIBRARY_IMPORT)].flatMap(
    (found) => parseSpecifiers(found[2] ?? '') ?? []
  );
  for (const { name, alias } of imported) {
    const message = MANUAL_EXPORTS.get(name);
    if (message) add(new RegExp(`\\b${alias ?? name}\\s*[(<]`, 'g'), message);
  }
  if (imported.length > 0) {
    add(
      /['"`][\w$.]*\[\d+\][\w$.[\]]*['"`]/g,
      'Reported paths use dots for array indices: users[0].name is now users.0.name.'
    );
  }

  if (/from\s*['"]vest(\/[\w-]+)?['"]/.test(content)) {
    add(
      /\btest\.memo\s*\(/g,
      "test.memo() is removed: wrap the test in memo(() => { test(...); }, deps) from 'vest/memo'."
    );
    add(
      /\bpromisify\s*\(/g,
      'promisify() is removed: await suite.run(model) instead.'
    );
    add(
      /\bstaticSuite\b/g,
      'staticSuite is removed: use create(), and suite.runStatic(model) for a stateless run.'
    );
  }
  add(
    /(?<![\w-])sc-(control|form-group)-wrapper(?![\w-])/g,
    'The sc- selectors and host classes are removed: use the ngx- names.'
  );
  return notes;
}

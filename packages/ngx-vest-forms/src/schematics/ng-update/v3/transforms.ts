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
import { endOfString, findAll, lineOf } from './text';
import { migrateVestSuites } from './vest-suites';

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
  const notes: MigrationNote[] = [];
  let content = migrateInlineTemplates(source, notes);
  content = migrateLibraryImports(content);
  content = migrateVestSuites(content, notes);
  collectTypeScriptNotes(content, notes);
  notes.sort((a, b) => a.line - b.line);
  return { content, notes };
}

/** Rewrites the string that follows `template:` in a component decorator. */
function migrateInlineTemplates(
  source: string,
  notes: MigrationNote[]
): string {
  const opener = /\btemplate\s*:\s*([`'"])/g;
  let out = '';
  let index = 0;
  for (let found = opener.exec(source); found; found = opener.exec(source)) {
    const start = found.index + found[0].length;
    const end = endOfString(source, start, found[1] ?? '`');
    if (end === -1) break;
    const template = migrateTemplate(source.slice(start, end));
    out += source.slice(index, start) + template;
    notes.push(
      ...templateNotes(template, lineOf(out, out.length - template.length) - 1)
    );
    index = end;
    opener.lastIndex = end;
  }
  return out + source.slice(index);
}

function collectTypeScriptNotes(content: string, notes: MigrationNote[]): void {
  const add = (pattern: RegExp, message: string): void => {
    for (const index of findAll(content, pattern)) {
      notes.push({ line: lineOf(content, index), message });
    }
  };

  const imported = new Set(
    [...content.matchAll(LIBRARY_IMPORT)].flatMap((found) =>
      (parseSpecifiers(found[2] ?? '') ?? []).map(({ name }) => name)
    )
  );
  for (const [name, message] of MANUAL_EXPORTS) {
    if (imported.has(name)) add(new RegExp(`\\b${name}\\s*[(<]`, 'g'), message);
  }
  if (imported.size > 0) {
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
}

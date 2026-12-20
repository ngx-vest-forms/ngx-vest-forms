import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ESLint } from 'eslint';

test('Angular checks external HTML and inline templates for missing alt text', async () => {
  const eslint = new ESLint();
  for (const [filePath, source] of [
    ['apps/examples/src/example.html', (html) => html],
    [
      'packages/ngx-vest-forms/src/example.ts',
      (html) => `
      import { Component } from '@angular/core';
      @Component({selector: 'ngx-example', template: '${html}'})
      export class Example {}
    `,
    ],
  ]) {
    for (const [html, expected] of [
      ['<img src="logo.svg">', ['@angular-eslint/template/alt-text']],
      ['<img src="logo.svg" alt="Logo">', []],
    ]) {
      const [result] = await eslint.lintText(source(html), { filePath });
      assert.deepEqual(
        result.messages.map((m) => m.ruleId),
        expected,
        filePath
      );
    }
  }
});

test('Oxlint rejects focused tests, duplicate titles and incomplete expectations', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'vest-lint-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'example.spec.ts');
  function lint(first) {
    writeFileSync(
      file,
      `
      import { expect, it } from 'vitest';
      ${first}
      it('second', () => { expect(2).toBe(2); });
    `
    );
    const run = spawnSync(
      'oxlint',
      ['-c', 'oxlint.config.ts', '-f', 'json', file],
      { encoding: 'utf8' }
    );
    if (run.error) throw run.error;
    const { diagnostics, number_of_files } = JSON.parse(run.stdout);
    assert.equal(number_of_files, 1, run.stderr);
    return diagnostics
      .filter((d) => d.severity === 'error')
      .map((d) => d.code)
      .sort();
  }
  assert.deepEqual(lint("it.only('second', () => { expect(1); });"), [
    'vitest(no-focused-tests)',
    'vitest(no-identical-title)',
    'vitest(valid-expect)',
  ]);
  assert.deepEqual(lint("it('first', () => { expect(1).toBe(1); });"), []);
});

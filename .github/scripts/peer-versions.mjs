import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const [, , mode, operation] = process.argv;
assert.ok(['next', 'lowest'].includes(mode));
const angular = mode === 'next' ? 'next' : '22.0.0';
const versions = Object.fromEntries(
  ['core', 'forms', 'common', 'compiler', 'platform-browser', 'router', 'compiler-cli']
    .map(name => ['@angular/' + name, angular]),
);
if (mode === 'lowest') versions.vest = '6.3.4';

if (operation === 'check') {
  assert.equal(mode, 'lowest');
  for (const dir of ['.', 'packages/ngx-vest-forms']) {
    const load = createRequire(resolve(dir, 'package.json'));
    for (const [name, version] of Object.entries(versions)) {
      assert.equal(load(name + '/package.json').version, version, name + ' in ' + dir);
    }
  }
} else {
  assert.equal(operation, 'configure');
  const file = 'pnpm-workspace.yaml';
  const config = readFileSync(file, 'utf8');
  assert.match(config, /^overrides:$/m);
  const entries = Object.entries(versions).map(([name, version]) => "  '" + name + "': " + version);
  writeFileSync(file, config.replace(/^overrides:$/m, ['overrides:', ...entries].join('\n')));
}

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import ts from 'typescript';

const dist = resolve('dist/ngx-vest-forms');
const read = (file) => readFileSync(file, 'utf8');
const pkg = JSON.parse(read(join(dist, 'package.json')));
const printer = ts.createPrinter({
  removeComments: true,
  newLine: ts.NewLineKind.LineFeed,
});
const update = process.argv.includes('--update');
for (const entry of ['.', './internal']) {
  const name = pkg.exports[entry].types;
  const source = ts.createSourceFile(
    name,
    read(join(dist, name)),
    ts.ScriptTarget.Latest
  );
  const declarations = printer.printFile(source);
  const golden = '.github/api/' + name.split('/').pop() + '.golden';
  if (update) writeFileSync(golden, declarations);
  else if (read(golden) !== declarations) {
    throw new Error(
      golden +
        ' changed. Run the library-api-review skill, then pnpm api:update and review the diff.'
    );
  }
}
if (update) process.exit(0);

const cwd = mkdtempSync(join(tmpdir(), 'vest-consumer-'));
const write = (name, data) => writeFileSync(join(cwd, name), data);
const json = (name, data) => write(name, JSON.stringify(data));
const run = (cmd, ...args) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit' });
const load = createRequire(resolve('package.json'));
const version = (name) => load(name + '/package.json').version;
try {
  const tarball = execFileSync(
    'npm',
    ['pack', dist, '--silent', '--ignore-scripts'],
    { cwd, encoding: 'utf8' }
  ).trim();
  const angular = version('@angular/core');
  const dependencies = {
    'ngx-vest-forms': 'file:' + tarball,
    '@angular/platform-server': angular,
    typescript: 'npm:@typescript/typescript6@' + version('typescript'),
    publint: '0.3.25',
    '@arethetypeswrong/cli': '0.18.6',
  };
  for (const name of [
    '@angular/core',
    '@angular/forms',
    '@angular/common',
    '@angular/compiler',
    '@angular/compiler-cli',
    '@angular/platform-browser',
    '@angular/build',
    '@angular/cli',
    'rxjs',
    'vest',
  ]) {
    dependencies[name] = version(name);
  }
  json('package.json', {
    name: 'consumer',
    private: true,
    type: 'module',
    packageManager: load('./package.json').packageManager,
    dependencies,
  });
  // Keep the repository's release age, trust policy and build restrictions.
  write(
    'pnpm-workspace.yaml',
    read('pnpm-workspace.yaml').replace(
      /^packages:[\s\S]*?\n\n/,
      'packages: ["."]\n'
    )
  );
  run('sfw', 'pnpm', 'install', '--no-frozen-lockfile', '--ignore-scripts');
  const installed = join(cwd, 'node_modules/ngx-vest-forms');
  for (const file of ['README.md', 'LICENSE'])
    assert.ok(statSync(join(installed, file)).size > 0);
  const manifest = JSON.parse(read(join(installed, 'package.json')));
  for (const name of ['@angular/core', '@angular/forms', 'rxjs', 'vest'])
    assert.ok(manifest.peerDependencies[name], name);
  run('pnpm', 'exec', 'publint', installed);
  run('pnpm', 'exec', 'attw', tarball, '--profile', 'esm-only');
  json('angular.json', {
    version: 1,
    projects: {
      consumer: {
        root: '',
        projectType: 'application',
        architect: {
          build: {
            builder: '@angular/build:application',
            options: {
              browser: 'main.ts',
              tsConfig: 'tsconfig.json',
              index: 'index.html',
              outputPath: 'dist',
              aot: true,
              optimization: true,
            },
          },
        },
      },
    },
  });
  json('tsconfig.json', {
    compilerOptions: {
      target: 'ES2022',
      module: 'ES2022',
      moduleResolution: 'bundler',
      strict: true,
      experimentalDecorators: true,
      outDir: 'server',
      types: [],
    },
    angularCompilerOptions: { strictTemplates: true },
    files: ['main.ts', 'server.ts'],
  });
  write(
    'index.html',
    '<!doctype html><html><head><base href="/"></head><body><app-root></app-root></body></html>'
  );
  // v2 source. The packaged `ng update` migration must turn it into the v3
  // source that the build, the type check and the server render below accept.
  write(
    'app.ts',
    `
    import { Component } from '@angular/core';
    import { fastDeepEqual, ROOT_FORM_CONSTANT, vestForms } from 'ngx-vest-forms';
    @Component({
      selector: 'app-root',
      imports: [vestForms],
      template: '<form scVestForm><sc-control-wrapper><input name="email" [ngModel]="email"></sc-control-wrapper></form>'
    })
    export class App { email = fastDeepEqual({}, {}) ? 'consumer@example.org' : ROOT_FORM_CONSTANT; }
  `
  );
  write(
    'main.ts',
    `
    import { bootstrapApplication } from '@angular/platform-browser';
    import { App } from './app.js';
    bootstrapApplication(App);
  `
  );
  write(
    'server.ts',
    `
    import '@angular/compiler';
    import { bootstrapApplication } from '@angular/platform-browser';
    import { renderApplication, provideServerRendering } from '@angular/platform-server';
    import { App } from './app.js';
    const html = await renderApplication(
      context => bootstrapApplication(App, {providers: [provideServerRendering()]}, context),
      { document: '<app-root></app-root>', url: 'http://localhost/', allowedHosts: ['localhost'] }
    );
    if (!/<ngx-control-wrapper[^>]*>.*<input[^>]*name="email"/s.test(html)) throw Error(html);
  `
  );
  run(
    'pnpm',
    'exec',
    'ng',
    'update',
    'ngx-vest-forms',
    '--migrate-only',
    '--from=2.7.0',
    '--to=3.0.0'
  );
  assert.match(
    read(join(cwd, 'app.ts')),
    /<form ngxVestForm><ngx-control-wrapper>/
  );
  run('pnpm', 'exec', 'ng', 'build');
  run('pnpm', 'exec', 'ngc', '-p', 'tsconfig.json');
  run('node', 'server/server.js');
} finally {
  rmSync(cwd, { recursive: true, force: true });
}

import { describe, expect, it } from 'vitest';
import { migrateToV3, type MigrationTree } from './index';

const BINARY = '<binary>';

/** A workspace as the schematic tree of `ng update` presents it. */
function workspace(files: Record<string, string>) {
  const directory = (path: string): MigrationTree['root'] => {
    const prefix = path === '/' ? '/' : `${path}/`;
    const below = Object.keys(files)
      .filter((file) => file.startsWith(prefix))
      .map((file) => file.slice(prefix.length).split('/'));
    return {
      path,
      subfiles: below
        .filter((parts) => parts.length === 1)
        .map(([name = '']) => name),
      subdirs: [
        ...new Set(
          below.filter((parts) => parts.length > 1).map(([name = '']) => name)
        ),
      ],
      dir: (name: string) => directory(`${prefix}${name}`),
    };
  };
  const logged = { info: [] as string[], warn: [] as string[] };
  const tree: MigrationTree = {
    root: directory('/'),
    readText: (path) => {
      if (files[path] === BINARY) throw new Error('not UTF-8');
      return files[path] ?? '';
    },
    overwrite: (path, content) => {
      files[path] = content;
    },
  };
  const context = {
    logger: {
      info: (message: string) => logged.info.push(message),
      warn: (message: string) => logged.warn.push(message),
    },
  };
  return { files, tree, context, logged };
}

describe('v3 migration: workspace', () => {
  it('rewrites the sources and skips installed and generated folders', () => {
    const v2 = `<form scVestForm></form>`;
    const { files, tree, context, logged } = workspace({
      '/src/app/form.html': v2,
      '/src/app/form.ts': `import { vestForms } from 'ngx-vest-forms';\n`,
      '/src/app/form.scss': `sc-control-wrapper {}`,
      '/src/app/readme.md': v2,
      '/main.html': v2,
      '/node_modules/lib/form.html': v2,
      '/dist/app/form.html': v2,
      '/.angular/cache/form.html': v2,
    });

    migrateToV3()(tree, context);

    expect(files).toEqual({
      '/src/app/form.html': `<form ngxVestForm></form>`,
      '/src/app/form.ts': `import { NgxVestForms } from 'ngx-vest-forms';\n`,
      '/src/app/form.scss': `ngx-control-wrapper {}`,
      '/src/app/readme.md': v2,
      '/main.html': `<form ngxVestForm></form>`,
      '/node_modules/lib/form.html': v2,
      '/dist/app/form.html': v2,
      '/.angular/cache/form.html': v2,
    });
    expect(logged).toEqual({
      info: ['ngx-vest-forms v3: rewrote 4 file(s).'],
      warn: [],
    });
  });

  it('lists the sites that need a manual change with file and line', () => {
    const { tree, context, logged } = workspace({
      '/src/app/suite.ts': `import { create, test } from 'vest';\n\ncreate(() => {\n  test.memo('a', 'b', () => {}, []);\n});\n`,
    });

    migrateToV3()(tree, context);

    expect(logged.warn).toHaveLength(1);
    expect(logged.warn[0]).toContain('1 site(s) need a manual change');
    expect(logged.warn[0]).toContain(
      'src/app/suite.ts:4 test.memo() is removed'
    );
    expect(logged.warn[0]).toContain('MIGRATION-v2.x-to-v3.0.0.md');
  });

  it('migrates a feature folder that is named like build output', () => {
    const { files, tree, context } = workspace({
      '/src/app/coverage/coverage.html': `<form scVestForm></form>`,
    });

    migrateToV3()(tree, context);

    expect(files['/src/app/coverage/coverage.html']).toBe(
      `<form ngxVestForm></form>`
    );
  });

  it('skips a file that is not UTF-8 text and reports it', () => {
    const { files, tree, context, logged } = workspace({
      '/src/legacy.css': BINARY,
      '/src/form.html': `<form scVestForm></form>`,
    });

    migrateToV3()(tree, context);

    expect(files['/src/form.html']).toBe(`<form ngxVestForm></form>`);
    expect(logged.warn[0]).toContain('src/legacy.css is not UTF-8 text');
  });
});

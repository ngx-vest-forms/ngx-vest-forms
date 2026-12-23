import { MIGRATION_GUIDE_URL, migrateFile } from './transforms';

// The parts of the `Tree` and the `SchematicContext` of
// `@angular-devkit/schematics` that the migration uses. They are declared
// here because the library does not depend on that package: `ng update` and
// `nx migrate` pass their own tree in.
type DirEntry = {
  readonly path: string;
  readonly subfiles: readonly string[];
  readonly subdirs: readonly string[];
  dir(name: string): DirEntry;
};
export type MigrationTree = {
  readonly root: DirEntry;
  readText(path: string): string;
  overwrite(path: string, content: string): void;
};
export type MigrationContext = {
  readonly logger: { info(message: string): void; warn(message: string): void };
};

const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set([
  'node_modules',
  'dist',
  'coverage',
  'tmp',
]);
const MIGRATED_FILES = /\.(ts|html|css|scss)$/;

/**
 * `ng update` migration from ngx-vest-forms v2 to v3. It rewrites what has
 * one correct v3 form and lists every site that needs a decision.
 */
export function migrateToV3() {
  return (tree: MigrationTree, context: MigrationContext): MigrationTree => {
    const notes: string[] = [];
    let changed = 0;
    for (const path of sourceFiles(tree.root)) {
      const before = tree.readText(path);
      const { content, notes: found } = migrateFile(path, before);
      if (content !== before) {
        tree.overwrite(path, content);
        changed++;
      }
      for (const { line, message } of found) {
        notes.push(`  ${path.replace(/^\//, '')}:${line} ${message}`);
      }
    }
    context.logger.info(`ngx-vest-forms v3: rewrote ${changed} file(s).`);
    if (notes.length > 0) {
      context.logger.warn(
        [
          `ngx-vest-forms v3: ${notes.length} site(s) need a manual change:`,
          ...notes,
          `Guide: ${MIGRATION_GUIDE_URL}`,
        ].join('\n')
      );
    }
    return tree;
  };
}

function* sourceFiles(directory: DirEntry): Generator<string> {
  // The path of the root directory is '/', of any other one '/a/b'.
  const prefix = directory.path.replace(/\/$/, '');
  for (const file of directory.subfiles) {
    if (MIGRATED_FILES.test(file)) yield `${prefix}/${file}`;
  }
  for (const name of directory.subdirs) {
    if (name.startsWith('.') || SKIPPED_DIRECTORIES.has(name)) continue;
    yield* sourceFiles(directory.dir(name));
  }
}

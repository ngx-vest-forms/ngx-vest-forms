import { INTERNAL_EXPORTS, RENAMED_EXPORTS } from './tables';
import { replaceCode } from './text';

export type Specifier = {
  typeOnly: boolean;
  name: string;
  alias: string | null;
};

export const LIBRARY_IMPORT =
  /import\s+(type\s+)?\{([^}]*)\}\s*from\s*(['"])ngx-vest-forms\3[ \t]*;?(\r?\n)?/g;

/** Reads an import list. Returns null for a list it cannot rewrite safely. */
export function parseSpecifiers(list: string): Specifier[] | null {
  const specifiers: Specifier[] = [];
  for (const text of list.split(',')) {
    if (text.trim() === '') continue;
    const parsed = /^(type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?$/.exec(
      text.trim()
    );
    if (!parsed) return null;
    specifiers.push({
      typeOnly: !!parsed[1],
      name: parsed[2] ?? '',
      alias: parsed[3] ?? null,
    });
  }
  return specifiers;
}

export function printSpecifier({ typeOnly, name, alias }: Specifier): string {
  return `${typeOnly ? 'type ' : ''}${name}${alias ? ` as ${alias}` : ''}`;
}

function printImport(
  original: string,
  typeOnly: string,
  specifiers: Specifier[],
  module: string
): string {
  const names = [
    ...new Set(specifiers.map((specifier) => printSpecifier(specifier))),
  ];
  const quote = original.includes('"ngx-vest-forms"') ? '"' : "'";
  const semicolon = /;\s*$/.test(original) ? ';' : '';
  const from = ` from ${quote}${module}${quote}${semicolon}`;
  const line = `import ${typeOnly}{ ${names.join(', ')} }${from}`;
  // One line when it fits, as a formatter would print it.
  if (!original.trimEnd().includes('\n') || line.length <= 80) return line;
  return `import ${typeOnly}{\n${names.map((name) => `  ${name},`).join('\n')}\n}${from}`;
}

export function migrateLibraryImports(source: string): string {
  const imported = [...source.matchAll(LIBRARY_IMPORT)].flatMap(
    (found) => parseSpecifiers(found[2] ?? '') ?? []
  );
  if (imported.length === 0) return source;

  // Rename the uses first. A name imported under an alias keeps its uses.
  let content = source;
  for (const { name, alias } of imported) {
    if (name === 'cloneDeep') {
      content = renameIdentifier(content, alias ?? name, 'structuredClone');
    } else if (!alias && name !== 'set') {
      const renamed = RENAMED_EXPORTS.get(name);
      if (renamed) content = renameIdentifier(content, name, renamed);
    }
  }

  return content.replaceAll(
    LIBRARY_IMPORT,
    (
      statement: string,
      typeOnly: string | undefined,
      list: string,
      _quote: string,
      newline: string | undefined
    ) => {
      const specifiers = parseSpecifiers(list);
      if (!specifiers) return statement;
      const duplicated =
        new Set(specifiers.map((specifier) => printSpecifier(specifier)))
          .size !== specifiers.length;
      if (
        !duplicated &&
        !specifiers.some((specifier) => needsRewrite(specifier))
      )
        return statement;
      const kept: Specifier[] = [];
      const internal: Specifier[] = [];
      for (const specifier of specifiers) {
        const { name, alias } = specifier;
        // `structuredClone` is a global: the uses are renamed above, and the
        // import goes.
        if (name === 'cloneDeep' || name === 'structuredClone') continue;
        if (INTERNAL_EXPORTS.has(name)) {
          internal.push(specifier);
        } else if (name === 'set') {
          kept.push({
            ...specifier,
            name: 'setValueAtPath',
            alias: alias ?? 'set',
          });
        } else {
          kept.push({ ...specifier, name: RENAMED_EXPORTS.get(name) ?? name });
        }
      }
      const statements = [
        kept.length > 0
          ? printImport(statement, typeOnly ?? '', kept, 'ngx-vest-forms')
          : '',
        internal.length > 0
          ? printImport(
              statement,
              typeOnly ?? '',
              internal,
              'ngx-vest-forms/internal'
            )
          : '',
      ].filter((printed) => printed !== '');
      return statements.length > 0
        ? statements.join('\n') + (newline ?? '')
        : '';
    }
  );
}

function needsRewrite({ name }: Specifier): boolean {
  return (
    RENAMED_EXPORTS.has(name) ||
    name === 'cloneDeep' ||
    name === 'structuredClone' ||
    INTERNAL_EXPORTS.has(name)
  );
}

/**
 * Renames an identifier. A property access (`form.set`) and the imported
 * name of an aliased import (`cloneDeep as clone`) are left alone; a spread
 * (`...vestForms`) is renamed. Strings and comments are not code, so they
 * keep their text.
 */
export function renameIdentifier(
  source: string,
  from: string,
  to: string
): string {
  return replaceCode(source, identifier(from), () => to);
}

export function identifier(name: string): RegExp {
  const escaped = name.replaceAll('$', '\\$');
  return new RegExp(
    `(?<![\\w$])(?<!(?:^|[^.])\\.)${escaped}(?![\\w$])(?!\\s+as\\s)`,
    'g'
  );
}

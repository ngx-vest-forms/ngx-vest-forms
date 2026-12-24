import { INTERNAL_EXPORTS, RENAMED_EXPORTS } from './tables';
import { maskLiterals, replaceCode } from './text';

export type Specifier = {
  typeOnly: boolean;
  name: string;
  alias: string | null;
};

/** One `import { … } from '<module>'` statement of a source file. */
export type ImportStatement = {
  /** The statement, with the line break that ends it. */
  start: number;
  end: number;
  /** The text between the braces. */
  listStart: number;
  listEnd: number;
  text: string;
  typeOnly: string;
  newline: string;
  /** Null for a list that the migration cannot rewrite safely. */
  specifiers: Specifier[] | null;
};

/** The named imports from `module` that are code, not a comment or a string. */
export function importsFrom(source: string, module: string): ImportStatement[] {
  const code = maskLiterals(source);
  const pattern = new RegExp(
    `import\\s+(type\\s+)?\\{([^}]*)\\}\\s*from\\s*(['"])${module}\\3[ \\t]*;?(\\r?\\n)?`,
    'g'
  );
  return [...source.matchAll(pattern)]
    .filter((found) => code.startsWith('import', found.index))
    .map((found) => {
      const listStart = found.index + found[0].indexOf('{') + 1;
      const listEnd = listStart + (found[2] ?? '').length;
      return {
        start: found.index,
        end: found.index + found[0].length,
        listStart,
        listEnd,
        text: found[0],
        typeOnly: found[1] ?? '',
        newline: found[4] ?? '',
        // Read from the code view, so a comment in the list is no obstacle.
        specifiers: parseSpecifiers(code.slice(listStart, listEnd)),
      };
    });
}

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
  const imported = importsFrom(source, 'ngx-vest-forms').flatMap(
    ({ specifiers }) => specifiers ?? []
  );
  if (imported.length === 0) return source;

  // Rename the uses first. A name imported under an alias keeps its uses.
  let content = source;
  const keepsLocalName = new Set<string>();
  for (const { name, alias } of imported) {
    if (name === 'cloneDeep') {
      content = renameIdentifier(content, alias ?? name, 'structuredClone');
    } else if (!alias && name !== 'set') {
      const renamed = RENAMED_EXPORTS.get(name);
      if (!renamed) continue;
      if (isMemberName(codeOutsideImports(content), name)) {
        keepsLocalName.add(name);
      } else {
        content = renameIdentifier(content, name, renamed);
      }
    }
  }

  // Read top to bottom, so that a later statement drops a name that an
  // earlier one already imports: `ROOT_FORM` next to a renamed
  // `ROOT_FORM_CONSTANT`.
  const statements = importsFrom(content, 'ngx-vest-forms');
  const code = maskLiterals(content);
  const boundByBlock = new Map<number, Set<string>>();
  const rewrites = statements.map((statement) => {
    const block = enclosingBlock(code, statement.start);
    const bound = boundByBlock.get(block) ?? new Set<string>();
    boundByBlock.set(block, bound);
    return rewriteImport(statement, keepsLocalName, bound);
  });
  // Write last statement first, so that earlier positions stay valid.
  for (let index = statements.length - 1; index >= 0; index--) {
    const statement = statements[index];
    const rewritten = rewrites[index];
    if (!statement || rewritten === null || rewritten === undefined) continue;
    content =
      content.slice(0, statement.start) +
      rewritten +
      content.slice(statement.end);
  }
  return content;
}

/**
 * Index of the `{` that opens the block around `index`, or -1 at the top
 * level. Two `declare module` blocks of one file each have their own imports.
 */
function enclosingBlock(code: string, index: number): number {
  let closed = 0;
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    if (code[cursor] === '}') closed++;
    else if (code[cursor] === '{' && closed-- === 0) return cursor;
  }
  return -1;
}

/**
 * The v3 text of a statement, or null when it needs no change. `bound` holds
 * the names that the statements above this one import in the same block.
 */
function rewriteImport(
  statement: ImportStatement,
  keepsLocalName: ReadonlySet<string>,
  bound: Set<string>
): string | null {
  const { specifiers, text, typeOnly, newline } = statement;
  if (!specifiers) return null;
  let kept: Specifier[] = [];
  let internal: Specifier[] = [];
  for (const specifier of specifiers) {
    const { name, alias } = specifier;
    // `structuredClone` is a global: the uses are renamed, the import goes.
    if (name === 'cloneDeep') continue;
    const renamed = RENAMED_EXPORTS.get(name);
    if (INTERNAL_EXPORTS.has(name)) {
      internal.push(specifier);
    } else if (name === 'set') {
      kept.push({
        ...specifier,
        name: 'setValueAtPath',
        alias: alias ?? 'set',
      });
    } else if (renamed) {
      const local = alias ?? (keepsLocalName.has(name) ? name : null);
      kept.push({ ...specifier, name: renamed, alias: local });
    } else {
      kept.push(specifier);
    }
  }
  // A type and a value of one name are two bindings: each keeps its import.
  const isNew = (specifier: Specifier): boolean => {
    const kind = typeOnly || specifier.typeOnly ? 'type ' : '';
    const binding = kind + (specifier.alias ?? specifier.name);
    if (bound.has(binding)) return false;
    bound.add(binding);
    return true;
  };
  const total = kept.length + internal.length;
  kept = kept.filter((specifier) => isNew(specifier));
  internal = internal.filter((specifier) => isNew(specifier));
  if (
    kept.length + internal.length === total &&
    !specifiers.some((specifier) => needsRewrite(specifier))
  ) {
    return null;
  }
  const printed = [
    kept.length > 0 ? printImport(text, typeOnly, kept, 'ngx-vest-forms') : '',
    internal.length > 0
      ? printImport(text, typeOnly, internal, 'ngx-vest-forms/internal')
      : '',
  ].filter((line) => line !== '');
  return printed.length > 0 ? printed.join('\n') + newline : '';
}

function needsRewrite({ name }: Specifier): boolean {
  return (
    RENAMED_EXPORTS.has(name) ||
    name === 'cloneDeep' ||
    INTERNAL_EXPORTS.has(name)
  );
}

/**
 * Renames an identifier in code. A property access (`form.set`), a string, a
 * comment and an import or export list are left alone; a spread
 * (`...vestForms`) is renamed.
 */
export function renameIdentifier(
  source: string,
  from: string,
  to: string
): string {
  return replaceCode(
    source,
    identifier(from),
    () => to,
    codeOutsideImports(source)
  );
}

export function identifier(name: string): RegExp {
  return new RegExp(
    `(?<![\\w$])(?<!(?:^|[^.])\\.)${escape(name)}(?![\\w$])`,
    'g'
  );
}

function escape(name: string): string {
  return name.replaceAll('$', '\\$');
}

const IMPORT_LIST =
  /\b(?:import|export)\s+(?:type\s+)?(?:[\w$]+\s*,\s*)?\{[^}]*\}\s*from\b/g;

/** The code view of a file, with its import and re-export lists blanked. */
export function codeOutsideImports(source: string): string {
  return maskLiterals(source).replaceAll(IMPORT_LIST, (list) =>
    list.replaceAll(/[^\n]/g, ' ')
  );
}

/**
 * True when the file also uses `name` as a member: a class field that
 * exposes the import to a template, an object key, or a property that is
 * read. A rename of the import would then break the member's readers, so
 * the import keeps its local name through an alias.
 */
function isMemberName(code: string, name: string): boolean {
  const escaped = escape(name);
  return new RegExp(
    [
      `(?<!\\.)\\.\\s*${escaped}(?![\\w$])`,
      `(?<=[{,]\\s*)${escaped}\\s*:`,
      `(?:^|[;{}]|\\b(?:readonly|static|public|private|protected|override|declare))\\s*${escaped}\\s*[=:(;?!]`,
    ].join('|'),
    'm'
  ).test(code);
}

import {
  codeOutsideImports,
  identifier,
  importsFrom,
  printSpecifier,
  renameIdentifier,
  type Specifier,
} from './imports';
import type { MigrationNote } from './tables';
import {
  enclosingBrace,
  lastCodeIndex,
  lineOf,
  maskLiterals,
  matchingBracket,
  openingParenthesis,
} from './text';

const ONLY_STATEMENT = /^[ \t]*only\(\s*([A-Za-z_$][\w$]*)\s*\);?[ \t]*\r?\n/gm;
const ONLY_CALL = /(?<![\w$.])only\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/g;
/** The code before a suite callback: `create(`, `create<Model>(`. */
const SUITE_CALL =
  /(?<![\w$.])(?:create|staticSuite)\s*(?:<[^;(){}]*>)?\s*\(\s*(?:async\s+)?$/;

/** `kept` holds, per `only(field);` statement left in place, the reason. */
export type SuiteMigration = { content: string; kept: string[] };

export function migrateVestSuites(source: string): SuiteMigration {
  const names = vestImports(source);
  let content = source;

  const renamesStatic = names.some(
    ({ name, alias }) => name === 'staticSuite' && !alias
  );
  if (renamesStatic) {
    content = renameIdentifier(content, 'staticSuite', 'create');
  }

  const kept: string[] = [];
  if (importsOnly(names)) {
    // A removal also edits the callback header, so every round reads the
    // statements again. `kept` counts the ones already decided.
    for (;;) {
      const code = maskLiterals(content);
      const statement = [...code.matchAll(ONLY_STATEMENT)][kept.length];
      if (!statement) break;
      const result = removeFieldFocus(content, code, statement);
      if (typeof result === 'string') content = result;
      else kept.push(result.reason);
    }
  }

  return { content: rewriteVestImports(content, renamesStatic), kept };
}

/**
 * Notes for the `only(field)` calls that are still in `content`: the ones
 * {@link migrateVestSuites} kept, and the ones it does not read, such as a
 * call that shares its line with other code.
 */
export function fieldFocusNotes(
  content: string,
  kept: readonly string[]
): MigrationNote[] {
  if (!importsOnly(vestImports(content))) return [];
  const code = maskLiterals(content);
  const statements = [...code.matchAll(ONLY_STATEMENT)];
  return [...code.matchAll(ONLY_CALL)].map((call) => {
    const position = statements.findIndex(
      (statement) =>
        statement.index <= call.index &&
        call.index < statement.index + statement[0].length
    );
    const field = call[1] ?? '';
    const reason =
      kept[position] ?? 'the migration reads a full statement only';
    return {
      line: lineOf(content, call.index),
      message: `Remove only(${field}) and the ${field} parameter by hand: ${reason}.`,
    };
  });
}

function vestImports(source: string): Specifier[] {
  return importsFrom(source, 'vest').flatMap(
    ({ specifiers }) => specifiers ?? []
  );
}

function importsOnly(names: readonly Specifier[]): boolean {
  return names.some(({ name, alias }) => name === 'only' && !alias);
}

/**
 * Removes `only(field);` and the `field` parameter of the suite callback
 * around it. The directive focuses the field itself in v3. Returns the new
 * source, or the reason why the statement stays.
 */
function removeFieldFocus(
  source: string,
  code: string,
  statement: RegExpMatchArray
): string | { reason: string } {
  const start = statement.index ?? 0;
  const field = statement[1] ?? '';

  const before = code.slice(0, start).trimEnd();
  if (before.endsWith(')') || /\belse$/.test(before)) {
    return { reason: 'it can be the body of an if or else' };
  }

  const bodyStart = enclosingBrace(code, start);
  const bodyEnd =
    bodyStart === -1 ? -1 : matchingBracket(code, bodyStart, '{', '}');
  if (bodyStart === -1 || bodyEnd === -1)
    return { reason: 'no suite callback found' };

  let cursor = lastCodeIndex(code, bodyStart - 1);
  const arrow = code.slice(cursor - 1, cursor + 1) === '=>';
  if (arrow) cursor = lastCodeIndex(code, cursor - 2);
  const open = code[cursor] === ')' ? openingParenthesis(code, cursor) : -1;
  const lead = code.slice(0, Math.max(open, 0));
  const keyword = /\bfunction\s*[\w$]*\s*$/.exec(lead);
  const beforeCallback = arrow ? lead : lead.slice(0, keyword?.index ?? 0);
  if (open === -1 || !SUITE_CALL.test(beforeCallback)) {
    return { reason: 'it is not directly inside the suite callback' };
  }

  const end = start + statement[0].length;
  const body = code.slice(bodyStart, start) + code.slice(end, bodyEnd);
  const header = code.slice(open + 1, cursor);
  const uses = (header + body).match(identifier(field))?.length ?? 0;
  // One use is the parameter itself.
  if (uses > 1) return { reason: `${field} is still used` };

  const parameters = splitParameters(source.slice(open + 1, cursor));
  const position = parameters.findIndex(({ text }) =>
    new RegExp(
      `^\\s*${field.replaceAll('$', '\\$')}\\??\\s*(:[\\s\\S]*)?$`
    ).test(text)
  );
  const parameter = parameters[position];
  if (!parameter)
    return { reason: `${field} is not a parameter of the callback` };

  // Drop a blank line that only separated `only(field)` from the tests.
  const blank = /^[ \t]*\r?\n/.exec(source.slice(end));
  const afterBrace = source.slice(bodyStart + 1, start).trim() === '';
  const tail = source.slice(end + (afterBrace && blank ? blank[0].length : 0));

  const previous = parameters[position - 1];
  const cutFrom = open + 1 + (previous ? previous.end : parameter.start);
  const cutTo = open + 1 + parameter.start + parameter.text.trimEnd().length;
  const next = parameters[position + 1];
  const head = previous
    ? source.slice(0, cutFrom) + source.slice(cutTo, start)
    : source.slice(0, cutFrom) +
      source.slice(next ? open + 1 + next.start : cutTo, start).trimStart();
  return head + tail;
}

type Parameter = { text: string; start: number; end: number };

function splitParameters(list: string): Parameter[] {
  const parameters: Parameter[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < list.length; index++) {
    const char = list[index];
    if (char === ',' && depth === 0) {
      parameters.push({ text: list.slice(start, index), start, end: index });
      start = index + 1;
    } else if (char === '=' && list[index + 1] === '>') {
      index++;
    } else if (char === '(' || char === '[' || char === '{' || char === '<') {
      depth++;
    } else if (char === ')' || char === ']' || char === '}' || char === '>') {
      depth--;
    }
  }
  parameters.push({ text: list.slice(start), start, end: list.length });
  return parameters;
}

/** Drops an `only` import that has no use left, and renames `staticSuite`. */
function rewriteVestImports(source: string, renamesStatic: boolean): string {
  const usesOnly = identifier('only').test(codeOutsideImports(source));
  let content = source;
  const statements = importsFrom(source, 'vest');
  for (let index = statements.length - 1; index >= 0; index--) {
    const statement = statements[index];
    if (!statement?.specifiers) continue;
    const { specifiers, listStart, listEnd } = statement;
    const before = specifiers.map((specifier) => printSpecifier(specifier));
    const after = [
      ...new Set(
        specifiers
          .filter(({ name, alias }) => usesOnly || name !== 'only' || !!alias)
          .map((specifier) =>
            printSpecifier(
              renamesStatic &&
                specifier.name === 'staticSuite' &&
                !specifier.alias
                ? { ...specifier, name: 'create' }
                : specifier
            )
          )
      ),
    ];
    if (after.join(',') === before.join(',')) continue;
    const list = source.slice(listStart, listEnd).includes('\n')
      ? `\n${after.map((name) => `  ${name},`).join('\n')}\n`
      : ` ${after.join(', ')} `;
    content = content.slice(0, listStart) + list + content.slice(listEnd);
  }
  return content;
}

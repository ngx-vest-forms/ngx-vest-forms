import {
  identifier,
  parseSpecifiers,
  printSpecifier,
  renameIdentifier,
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

const VEST_IMPORT = /import\s+(type\s+)?\{([^}]*)\}\s*from\s*(['"])vest\3/;
const ONLY_STATEMENT = /^[ \t]*only\(\s*([A-Za-z_$][\w$]*)\s*\);?[ \t]*\r?\n/gm;

export function migrateVestSuites(
  source: string,
  notes: MigrationNote[]
): string {
  const vestImport = VEST_IMPORT.exec(source);
  if (!vestImport) return source;
  const names = parseSpecifiers(vestImport[2] ?? '') ?? [];
  let content = source;

  if (names.some(({ name, alias }) => name === 'staticSuite' && !alias)) {
    content = renameIdentifier(content, 'staticSuite', 'create');
  }

  // Last statement first, so that earlier indexes stay valid.
  const statements = [...content.matchAll(ONLY_STATEMENT)];
  for (let index = statements.length - 1; index >= 0; index--) {
    const statement = statements[index];
    if (statement) content = removeFieldFocus(content, statement, notes);
  }

  return rewriteVestImport(content);
}

/**
 * Removes `only(field);` and the `field` parameter of the suite callback
 * around it. The directive focuses the field itself in v3.
 */
function removeFieldFocus(
  source: string,
  statement: RegExpMatchArray,
  notes: MigrationNote[]
): string {
  const start = statement.index ?? 0;
  const field = statement[1] ?? '';
  const code = maskLiterals(source);
  const keep = (reason: string): string => {
    notes.push({
      line: lineOf(source, start),
      message: `Remove only(${field}) and the ${field} parameter by hand: ${reason}.`,
    });
    return source;
  };

  const bodyStart = enclosingBrace(code, start);
  const bodyEnd =
    bodyStart === -1 ? -1 : matchingBracket(code, bodyStart, '{', '}');
  if (bodyStart === -1 || bodyEnd === -1)
    return keep('no suite callback found');

  let cursor = lastCodeIndex(code, bodyStart - 1);
  const arrow = code.slice(cursor - 1, cursor + 1) === '=>';
  if (arrow) cursor = lastCodeIndex(code, cursor - 2);
  const open = code[cursor] === ')' ? openingParenthesis(code, cursor) : -1;
  const named = /\bfunction\s*[\w$]*\s*$/.test(
    code.slice(0, Math.max(open, 0))
  );
  if (open === -1 || !(arrow || named)) {
    return keep('it is not directly inside the suite callback');
  }

  const end = start + statement[0].length;
  const body = code.slice(bodyStart, start) + code.slice(end, bodyEnd);
  if (identifier(field).test(body)) return keep(`${field} is still used`);

  const parameters = splitParameters(source.slice(open + 1, cursor));
  const position = parameters.findIndex(({ text }) =>
    new RegExp(
      `^\\s*${field.replaceAll('$', '\\$')}\\??\\s*(:[\\s\\S]*)?$`
    ).test(text)
  );
  const parameter = parameters[position];
  if (!parameter) return keep(`${field} is not a parameter of the callback`);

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
  for (let index = 0; index <= list.length; index++) {
    const char = list[index];
    if (index === list.length || (char === ',' && depth === 0)) {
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
  return parameters;
}

function rewriteVestImport(source: string): string {
  const usesOnly = /(?<![\w$.])only\s*\(/.test(source);
  return source.replace(
    /(import\s+(?:type\s+)?\{)([^}]*)(\}\s*from\s*(['"])vest\4)/,
    (statement: string, head: string, list: string, tail: string) => {
      const specifiers = parseSpecifiers(list);
      if (!specifiers) return statement;
      const printed = [
        ...new Set(
          specifiers
            .filter(({ name, alias }) => usesOnly || name !== 'only' || !!alias)
            .map((specifier) => printSpecifier(specifier))
        ),
      ];
      if (printed.length === specifiers.length) return statement;
      return list.includes('\n')
        ? `${head}\n${printed.map((name) => `  ${name},`).join('\n')}\n${tail}`
        : `${head} ${printed.join(', ')} ${tail}`;
    }
  );
}

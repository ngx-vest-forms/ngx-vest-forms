/** Text scanning helpers shared by the v3 migration rewrites. */

/**
 * Blanks out comments and the text of string literals, so that a scan for
 * brackets or identifiers reads code only. Indexes stay the same. The
 * expressions of a template literal stay readable.
 */
export function maskLiterals(source: string): string {
  let out = '';
  let index = 0;
  const blank = (to: number): void => {
    out += source.slice(index, to).replaceAll(/[^\n]/g, ' ');
    index = to;
  };
  // One entry per open template literal: the brace depth of its expression.
  const templates: number[] = [];
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (char === '/' && next === '/') {
      const end = source.indexOf('\n', index);
      blank(end === -1 ? source.length : end);
    } else if (char === '/' && next === '*') {
      const end = source.indexOf('*/', index + 2);
      blank(end === -1 ? source.length : end + 2);
    } else if (char === "'" || char === '"') {
      const end = endOfString(source, index + 1, char);
      out += char;
      index++;
      blank(end === -1 ? source.length : end);
      if (end !== -1) {
        out += char;
        index++;
      }
    } else if (char === '`' || (char === '}' && templates.at(-1) === 0)) {
      if (char === '}') templates.pop();
      out += char;
      index++;
      let end = index;
      while (end < source.length && source[end] !== '`') {
        if (source[end] === '\\') end++;
        else if (source[end] === '$' && source[end + 1] === '{') break;
        end++;
      }
      blank(Math.min(end, source.length));
      if (source[index] === '`') {
        out += '`';
        index++;
      } else if (source[index] === '$') {
        templates.push(0);
        out += '${';
        index += 2;
      }
    } else if (
      char === '/' &&
      opensRegExp(out) &&
      endOfRegExp(source, index + 1) !== -1
    ) {
      const end = endOfRegExp(source, index + 1);
      out += '/';
      index++;
      blank(end);
      out += '/';
      index++;
    } else {
      const depth = templates.at(-1);
      if (depth !== undefined && (char === '{' || char === '}')) {
        templates[templates.length - 1] = depth + (char === '{' ? 1 : -1);
      }
      out += char;
      index++;
    }
  }
  return out;
}

/** True where a `/` starts a regular expression and not a division. */
function opensRegExp(before: string): boolean {
  const code = before.trimEnd();
  const previous = code.at(-1);
  return (
    previous === undefined ||
    '(,=:[!&|?{};<>+-*%~^'.includes(previous) ||
    /(?<![\w$.])(?:return|typeof|case|in|of|void|delete|throw|await|yield)$/.test(
      code
    )
  );
}

/** Index of the `/` that closes a regular expression on this line, or -1. */
function endOfRegExp(source: string, from: number): number {
  let inClass = false;
  for (let index = from; index < source.length; index++) {
    const char = source[index];
    if (char === '\n') return -1;
    if (char === '\\') index++;
    else if (char === '[') inClass = true;
    else if (char === ']') inClass = false;
    else if (char === '/' && !inClass) return index;
  }
  return -1;
}

/**
 * Replaces the matches of `pattern` that are code: a match in a string or a
 * comment stays as it is.
 */
export function replaceCode(
  source: string,
  pattern: RegExp,
  replace: (found: RegExpMatchArray) => string,
  code = maskLiterals(source)
): string {
  let out = '';
  let index = 0;
  for (const found of code.matchAll(pattern)) {
    out += source.slice(index, found.index) + replace(found);
    index = found.index + found[0].length;
  }
  return out + source.slice(index);
}

export function findAll(text: string, pattern: RegExp): number[] {
  return [...text.matchAll(pattern)].map((found) => found.index ?? 0);
}

export function lineOf(text: string, index: number): number {
  let line = 1;
  for (let cursor = 0; cursor < index && cursor < text.length; cursor++) {
    if (text[cursor] === '\n') line++;
  }
  return line;
}

/** Index of the last character at or before `from` that is not whitespace. */
export function lastCodeIndex(source: string, from: number): number {
  let index = from;
  while (index >= 0 && /\s/.test(source[index] ?? '')) index--;
  return index;
}

/** Index of the `{` that opens the block around `from`, or -1. */
export function enclosingBrace(source: string, from: number): number {
  let depth = 0;
  for (let index = from - 1; index >= 0; index--) {
    if (source[index] === '}') depth++;
    else if (source[index] === '{' && depth-- === 0) return index;
  }
  return -1;
}

export function openingParenthesis(source: string, close: number): number {
  let depth = 0;
  for (let index = close; index >= 0; index--) {
    if (source[index] === ')') depth++;
    else if (source[index] === '(' && --depth === 0) return index;
  }
  return -1;
}

export function matchingBracket(
  source: string,
  open: number,
  opener: string,
  closer: string
): number {
  let depth = 0;
  for (let index = open; index < source.length; index++) {
    if (source[index] === opener) depth++;
    else if (source[index] === closer && --depth === 0) return index;
  }
  return -1;
}

/** Index of the quote that closes a string opened just before `from`. */
export function endOfString(
  source: string,
  from: number,
  quote: string
): number {
  for (let index = from; index < source.length; index++) {
    const char = source[index];
    if (char === '\\') {
      index++;
    } else if (quote === '`' && char === '$' && source[index + 1] === '{') {
      index = endOfExpression(source, index + 2);
      if (index === -1) return -1;
    } else if (char === quote) {
      return index;
    }
  }
  return -1;
}

/** Index of the `}` that closes a `${` expression starting at `from`. */
function endOfExpression(source: string, from: number): number {
  let depth = 0;
  for (let index = from; index < source.length; index++) {
    const char = source[index];
    if (char === '"' || char === "'" || char === '`') {
      index = endOfString(source, index + 1, char);
      if (index === -1) return -1;
    } else if (char === '/' && source[index + 1] === '*') {
      index = source.indexOf('*/', index + 2) + 1;
      if (index === 0) return -1;
    } else if (char === '{') {
      depth++;
    } else if (char === '}' && depth-- === 0) {
      return index;
    }
  }
  return -1;
}

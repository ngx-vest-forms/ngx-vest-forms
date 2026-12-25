import {
  ATTRIBUTES,
  ELEMENTS,
  EXPORT_AS,
  FORM_ATTRIBUTES,
  REMOVED_ATTRIBUTES,
  type MigrationNote,
} from './tables';
import { findAll, lineOf, replaceCode } from './text';

const TAG_OPEN = /<(\/?)([a-zA-Z][\w:-]*)/y;
const WHITESPACE = /\s+/y;
const ATTRIBUTE_NAME = /[^\s=>"']+/y;
const ATTRIBUTE_VALUE = /\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/y;

function match(pattern: RegExp, text: string, index: number): string | null {
  pattern.lastIndex = index;
  return pattern.exec(text)?.[0] ?? null;
}

/**
 * Renames v2 elements, attributes and `exportAs` references in a template.
 * It reads tags and attribute names only, so a `class="ngx-control-wrapper"`
 * value or a property named `formControlState` in an expression stays as is.
 */
export function migrateTemplate(template: string): string {
  let out = '';
  let index = 0;
  while (index < template.length) {
    const start = template.indexOf('<', index);
    if (start === -1) break;
    // `<` in an interpolation is a comparison, not a tag.
    const interpolation = template.indexOf('{{', index);
    if (interpolation !== -1 && interpolation < start) {
      const close = template.indexOf('}}', interpolation);
      const end = close === -1 ? template.length : close + 2;
      out += template.slice(index, end);
      index = end;
      continue;
    }
    out += template.slice(index, start);
    if (template.startsWith('<!--', start)) {
      const end = template.indexOf('-->', start);
      index = end === -1 ? template.length : end + 3;
      out += template.slice(start, index);
      continue;
    }
    TAG_OPEN.lastIndex = start;
    const tag = TAG_OPEN.exec(template);
    if (!tag) {
      out += '<';
      index = start + 1;
      continue;
    }
    const [text, slash = '', name = ''] = tag;
    out += `<${slash}${ELEMENTS.get(name) ?? name}`;
    index = start + text.length;
    [out, index] = migrateAttributes(template, index, out, name);
  }
  return out + template.slice(index);
}

function migrateAttributes(
  template: string,
  from: number,
  written: string,
  tag: string
): [string, number] {
  let out = written;
  let index = from;
  let space = '';
  while (index < template.length) {
    const gap = match(WHITESPACE, template, index);
    if (gap) {
      space += gap;
      index += gap.length;
      continue;
    }
    if (template[index] === '>' || template.startsWith('/>', index)) {
      const close = template[index] === '>' ? '>' : '/>';
      return [out + space + close, index + close.length];
    }
    let name = match(ATTRIBUTE_NAME, template, index);
    if (!name) {
      out += space + template[index];
      space = '';
      index += 1;
      continue;
    }
    if (name.endsWith('/') && template[index + name.length] === '>') {
      name = name.slice(0, -1);
    }
    if (!name) {
      out += space + template[index];
      space = '';
      index += 1;
      continue;
    }
    index += name.length;
    const value = match(ATTRIBUTE_VALUE, template, index);
    index += value?.length ?? 0;
    if (REMOVED_ATTRIBUTES.has(name) && !value) {
      space = '';
      continue;
    }
    out +=
      space +
      renameAttribute(name, tag) +
      renameDisplayMode(name, renameReference(name, value ?? ''));
    space = '';
  }
  return [out + space, index];
}

/**
 * The v2 selectors were `form[scVestForm]`, `form[validateRootForm]` and bare
 * attributes such as `[formControlState]`. The same name on another element,
 * or bound on one, is a property of the application's own component.
 */
function renameAttribute(name: string, tag: string): string {
  const bound = name.startsWith('[') && name.endsWith(']');
  const bare = bound ? name.slice(1, -1) : name;
  const renamed = ATTRIBUTES.get(bare);
  if (!renamed) return name;
  if (FORM_ATTRIBUTES.has(bare) ? tag !== 'form' : bound) return name;
  return bound ? `[${renamed}]` : renamed;
}

function renameReference(name: string, value: string): string {
  if (!name.startsWith('#') && !name.startsWith('ref-')) return value;
  return value.replace(
    /(["'])([\w$]+)\1$/,
    (text, quote: string, exportAs: string) =>
      EXPORT_AS.has(exportAs)
        ? `${quote}${EXPORT_AS.get(exportAs)}${quote}`
        : text
  );
}

/**
 * `'on-blur'` was an alias of `'on-blur-or-submit'`. A plain attribute holds
 * the mode itself, a binding holds an expression.
 */
function renameDisplayMode(name: string, value: string): string {
  if (name === 'errorDisplayMode') {
    return value.replace(
      /^(\s*=\s*)(["']?)on-blur\2$/,
      '$1$2on-blur-or-submit$2'
    );
  }
  if (name !== '[errorDisplayMode]' && name !== 'bind-errorDisplayMode') {
    return value;
  }
  return value.replace(
    /^(\s*=\s*)(["'])([\s\S]*)\2$/,
    (_, equals: string, quote: string, expression: string) =>
      equals + quote + renameModeResult(expression) + quote
  );
}

/**
 * Renames the mode only where the expression returns it: the whole
 * expression, a branch of a conditional or a fallback. A call argument, a
 * comparison and a pipe argument can mean something else, so they stay and
 * the compiler reports the ones that are modes.
 */
function renameModeResult(expression: string): string {
  if (/(?<!\|)\|(?!\|)/.test(expression)) return expression;
  let depth = 0;
  return expression.replace(
    /(["'`])(?:(?!\1)[\s\S])*\1|[([{]|[)\]}]/g,
    (token, quote: string | undefined, index: number) => {
      if (!quote) {
        depth += /[([{]/.test(token) ? 1 : -1;
        return token;
      }
      const isResult =
        depth === 0 &&
        /(^|[?:|])\s*$/.test(expression.slice(0, index)) &&
        /^\s*(:|$)/.test(expression.slice(index + token.length));
      return isResult && token.slice(1, -1) === 'on-blur'
        ? `${quote}on-blur-or-submit${quote}`
        : token;
    }
  );
}

export function templateNotes(template: string, offset = 0): MigrationNote[] {
  return findAll(template, /\[?\(?ngxModel(Group)?\)?\]?\s*=/g).map(
    (index) => ({
      line: lineOf(template, index) + offset,
      message:
        'ngxModel and ngxModelGroup are removed: bind ngModel or ngModelGroup instead.',
    })
  );
}

/**
 * Renames the v2 selectors in a stylesheet. Strings, comments and paths such
 * as `url(/img/sc-control-wrapper.svg)` keep their text.
 */
export function migrateStyles(styles: string): string {
  const attributes = replaceCode(
    styles,
    /\[(sc-control-wrapper|scControlWrapper|ngx-control-wrapper|sc-form-group-wrapper|scFormGroupWrapper)\]/g,
    (found) => `[${ATTRIBUTES.get(found[1] ?? '') ?? found[1]}]`
  );
  return replaceCode(
    attributes,
    /(?<![\w/-])(?<!url\([^)]*)sc-(control|form-group)-wrapper(?![\w-])/g,
    (found) => `ngx-${found[1]}-wrapper`
  );
}

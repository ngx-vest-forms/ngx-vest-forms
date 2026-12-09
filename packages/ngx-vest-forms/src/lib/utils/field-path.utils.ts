import {
  logDiagnostic,
  NGX_VEST_FORMS_DIAGNOSTICS,
} from '../errors/error-catalog';

/**
 * Utilities that convert between Field Path strings and segment arrays such
 * as Standard Schema issue paths (`['addresses', 0, 'street']`).
 *
 * - {@link toFieldPath} builds the Field Path the library uses as a key:
 *   `'addresses.0.street'`. Form errors, Warnings, touched and validated
 *   fields, the Validation Config and Vest field names all use this format.
 * - {@link stringifyFieldPath} builds a bracket-notation label for display
 *   and logs: `'addresses[0].street'`. It is not a key.
 * - `parseFieldPath` reads both formats back into segments.
 *
 * @example
 * ```typescript
 * toFieldPath(['user', 'addresses', 0, 'street'])
 * // 'user.addresses.0.street'
 *
 * stringifyFieldPath(['user', 'addresses', 0, 'street'])
 * // 'user.addresses[0].street'
 *
 * parseFieldPath('user.addresses.0.street')
 * // ['user', 'addresses', 0, 'street']
 * ```
 */

/**
 * @internal
 * Returns whether a path segment is unsafe for object writes/merges.
 *
 * Unsafe segments are blocked to prevent prototype pollution vectors.
 */
export function isUnsafePathSegment(segment: string | number): boolean {
  // Plain comparisons (not a Set lookup) so static analysis such as CodeQL
  // recognises this as a prototype-pollution guard at the call sites.
  return (
    segment === '__proto__' ||
    segment === 'prototype' ||
    segment === 'constructor'
  );
}

/**
 * @internal
 * Internal utility for parsing field path strings.
 *
 * **Not intended for external use.** While this function can parse field paths,
 * it's primarily used internally. Most users won't need to parse field paths manually.
 * If you do need this functionality, consider using your own implementation tailored
 * to your specific needs.
 *
 * Converts a dot/bracket notation path (e.g. `'addresses[0].street'`)
 * to a Standard Schema path array (e.g. `['addresses', 0, 'street']`).
 *
 * **Use cases:**
 * - Converting Angular form paths to schema-compatible arrays
 * - Parsing Vest field names for array access
 * - Processing validation error paths from different sources
 *
 * **Supported formats:**
 * - Dot notation: `'user.name'` → `['user', 'name']`
 * - Bracket notation: `'addresses[0]'` → `['addresses', 0]`
 * - Mixed: `'user.addresses[0].street'` → `['user', 'addresses', 0, 'street']`
 *
 * @param path - The dot/bracket notation path string
 * @returns Array of path segments (strings for properties, numbers for array indices)
 *
 * @example
 * ```typescript
 * parseFieldPath('email')              // ['email']
 * parseFieldPath('user.profile.name')  // ['user', 'profile', 'name']
 * parseFieldPath('items[0]')           // ['items', 0]
 * parseFieldPath('users[0].addresses[1].street')
 * // ['users', 0, 'addresses', 1, 'street']
 * ```
 */
export function parseFieldPath(path: string): Array<string | number> {
  if (!path) return [];

  // Normalize bracket notation to dot notation first so malformed inputs like
  // 'a.[0]' (which becomes 'a..0') are caught alongside 'a..b', '.a', 'a.', '.'.
  const startsWithBracket = path.startsWith('[');
  const segments = path.replaceAll(/\[(\d+)\]/g, '.$1').split('.');

  // Empty segments after normalization signal a malformed path. The single
  // legitimate case is a leading empty produced by a path that originally
  // started with '[' (e.g. '[0].x' → '.0.x' → ['', '0', 'x']).
  for (let i = 0; i < segments.length; i++) {
    if (segments[i] === '' && !(i === 0 && startsWithBracket)) {
      if (typeof ngDevMode !== 'undefined' && ngDevMode) {
        logDiagnostic(NGX_VEST_FORMS_DIAGNOSTICS.INVALID_FIELD_PATH, path);
      }
      return [];
    }
  }

  return segments
    .filter((part) => part !== '')
    .map((part) => (/^\d+$/.test(part) ? Number(part) : part));
}

/**
 * Converts a segment array (e.g. `['users', 0, 'name']`) to the Field Path
 * that the library uses as a key (`'users.0.name'`).
 *
 * Use it to build a key from segments, for example from a Standard Schema
 * issue path. The result matches the keys of `formState().errors`,
 * `getAllFormErrors`, `fieldWarnings`, the Validation Config, `FieldPath<T>`
 * and the field names in a Vest Suite. Number segments become dot segments,
 * because a template-driven form registers array items under numeric
 * `ngModelGroup` names.
 *
 * `parseFieldPath` reads the result back into segments, with two limits: a
 * numeric string segment (`'0'`) comes back as the number `0`, and a segment
 * that contains a dot comes back as two segments.
 *
 * @param segments - Path segments: strings for properties, numbers for array indices.
 * @returns The dot-notation Field Path, or `''` for an empty array.
 *
 * @example
 * ```typescript
 * toFieldPath(['email'])                  // 'email'
 * toFieldPath(['users', 0, 'name'])       // 'users.0.name'
 * toFieldPath([])                         // ''
 *
 * const key = toFieldPath(issue.path);    // look up formState().errors[key]
 * ```
 */
export function toFieldPath(segments: ReadonlyArray<string | number>): string {
  return segments.join('.');
}

/**
 * Converts a segment array (e.g. `['addresses', 0, 'street']`) to a
 * bracket-notation label (e.g. `'addresses[0].street'`) for display and logs.
 * `parseFieldPath` can read the label back into segments.
 *
 * The label is not the Field Path format the library uses as a key. Errors,
 * Warnings, the Validation Config and Vest field names use dots for array
 * indices (`'addresses.0.street'`), so a key built with this function does
 * not match them. Use {@link toFieldPath} to build a key.
 *
 * **Format rules:**
 * - String segments joined with dots: `['user', 'name']` → `'user.name'`
 * - Number segments use brackets: `['items', 0]` → `'items[0]'`
 * - Mixed paths combine both: `['users', 0, 'email']` → `'users[0].email'`
 *
 * @param path - Array of path segments (strings for properties, numbers for indices)
 * @returns Bracket-notation label, or `''` for an empty array
 *
 * @example
 * ```typescript
 * stringifyFieldPath(['email'])                     // 'email'
 * stringifyFieldPath(['user', 'profile', 'name'])   // 'user.profile.name'
 * stringifyFieldPath(['items', 0])                  // 'items[0]'
 * stringifyFieldPath(['users', 0, 'addresses', 1, 'street'])
 * // 'users[0].addresses[1].street'
 * ```
 */
export function stringifyFieldPath(
  path: ReadonlyArray<string | number>
): string {
  if (!path || path.length === 0) return '';

  let result = '';

  for (let i = 0; i < path.length; i++) {
    const segment = path[i];

    if (typeof segment === 'number') {
      // Array index - add as bracket notation
      result += `[${segment}]`;
    } else {
      // Property name - add with dot prefix if not first segment
      if (i > 0) result += '.';
      result += segment;
    }
  }

  return result;
}

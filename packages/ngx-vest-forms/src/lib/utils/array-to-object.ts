import { isUnsafePathSegment } from './field-path.utils';

/**
 * Recursively maps array element types to records keyed by numeric index.
 *
 * This is the type-level counterpart of {@link deepArrayToObject}: arrays
 * become `Record<number, ...>` while plain objects keep their keys and common
 * built-in non-plain objects (`Date`, `RegExp`, `Error`, `Map`, `Set`,
 * `WeakMap`, `WeakSet`, `Promise`, and functions) are preserved as-is.
 *
 * Note: TypeScript's structural type system cannot distinguish a plain-shaped
 * custom class instance (such as `class Box { values = ['a']; }`) from a plain
 * object literal at the type level, even though `deepArrayToObject` returns
 * non-plain instances by reference at runtime.
 */
export type DeepArrayToObject<T> =
  T extends ReadonlyArray<infer U>
    ? Record<number, DeepArrayToObject<U>>
    : T extends Date | RegExp | Error | ((...args: never[]) => unknown)
      ? T
      : T extends
            | ReadonlyMap<infer _K, infer _V>
            | WeakMap<infer _WK, infer _WV>
            | ReadonlySet<infer _S>
            | WeakSet<infer _WS>
            | Promise<infer _P>
        ? T
        : T extends object
          ? { [K in keyof T]: DeepArrayToObject<T[K]> }
          : T;

/**
 * Converts a flat array to an object with numeric keys.
 *
 * Does not recurse into nested arrays or objects. Useful for template-driven
 * forms that require an object structure (numeric keys) instead of an array.
 *
 * @param array - The flat array to convert.
 * @returns An object whose keys are the original array indices.
 *
 * @example
 * ```ts
 * arrayToObject(['a', 'b', 'c']);
 * // => { 0: 'a', 1: 'b', 2: 'c' }
 * ```
 */
export function arrayToObject<T>(array: readonly T[]): Record<number, T> {
  return array.reduce(
    (acc, value, index) => {
      acc[index] = value;
      return acc;
    },
    {} as Record<number, T>
  );
}

/**
 * Recursively converts arrays to objects with numeric keys, including nested arrays in objects.
 * Useful for template-driven forms that require object structure for nested arrays.
 * Empty slots of a sparse array get no key, as in {@link arrayToObject}.
 *
 * @param array - The (possibly nested) array to convert.
 * @returns A deeply converted object where every array level is keyed by index.
 *
 * @example
 * ```ts
 * deepArrayToObject([{ tags: ['x', 'y'] }]);
 * // => { 0: { tags: { 0: 'x', 1: 'y' } } }
 * ```
 */
export function deepArrayToObject<T>(
  array: readonly T[]
): Record<number, DeepArrayToObject<T>> {
  return Object.fromEntries(
    // Unlike map(), flatMap() leaves no hole for an empty slot, which
    // Object.fromEntries() would throw on.
    array.flatMap((value, index) => [[index, recursivelyConvertArrays(value)]])
  ) as Record<number, DeepArrayToObject<T>>;
}

/**
 * Recursively traverses a value and converts any nested arrays to objects.
 */
function recursivelyConvertArrays<T>(value: T): DeepArrayToObject<T> {
  if (Array.isArray(value)) {
    return deepArrayToObject(value as unknown[]) as DeepArrayToObject<T>;
  }
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entryValue]) => [
        key,
        recursivelyConvertArrays(entryValue),
      ])
    ) as DeepArrayToObject<T>;
  }
  return value as DeepArrayToObject<T>;
}

/**
 * Public API: Convert selected numeric-keyed object properties back to arrays.
 *
 * Conversion is *explicit by key*. A numeric-keyed object becomes an array
 * when its key is listed in `keys`, when it sits inside a converted branch, or
 * when it contains a converted key (it held that list as an array item). Any
 * other numeric-keyed object stays an object. As a convenience the result is
 * unwrapped to the bare converted array when the input is a single-entry
 * wrapper whose only key was converted.
 *
 * An empty `{}` under a converted key, or anywhere inside a converted branch,
 * becomes `[]`. A form model can't tell an emptied array from an empty object,
 * so a list whose items were all removed comes back as `[]`.
 *
 * A sound precise return type is not expressible here: the runtime shape
 * depends on the runtime `keys` values and the single-entry unwrap, neither of
 * which is recoverable in the type system. The return is therefore `unknown`;
 * callers that know the concrete result shape should assert it
 * (e.g. `objectToArray(model, ['list']) as { list: string[] }`).
 *
 * Security: Unsafe prototype-related keys (`__proto__`, `prototype`,
 * `constructor`) are left out at every level.
 *
 * @param object - The (object-shaped) form model being converted.
 * @param keys - The keys whose numeric-keyed sub-objects become arrays.
 * @returns The converted value as `unknown` (assert the concrete shape).
 *
 * @example
 * ```ts
 * const model = {
 *   name: 'Ada',
 *   addresses: { 0: { city: 'A' }, 1: { city: 'B' } },
 * };
 * objectToArray(model, ['addresses']) as {
 *   name: string;
 *   addresses: { city: string }[];
 * };
 * // => { name: 'Ada', addresses: [{ city: 'A' }, { city: 'B' }] }
 *
 * // Single-entry wrapper is unwrapped to the bare array:
 * objectToArray({ list: { 0: { id: 1 } } }, ['list']);
 * // => [{ id: 1 }]
 * ```
 */
export function objectToArray(
  object: object,
  keys: readonly string[]
): unknown {
  const { value: processed } = objectToArrayInternal(object, keys);
  if (isPlainObject(processed)) {
    const entries: Array<[string, unknown]> = Object.entries(processed);
    if (entries.length === 1) {
      const firstEntry = entries[0];
      if (!firstEntry) {
        return processed;
      }
      const [k, v] = firstEntry;
      if (
        keys.includes(k) &&
        Array.isArray(v) &&
        v.every((element) => typeof element === 'object' && element !== null)
      ) {
        return v;
      }
    }
  }
  return processed;
}

/**
 * Result of one step of {@link objectToArrayInternal}: the converted value, and
 * whether an object was turned into an array anywhere inside it.
 */
type ConvertedValue = { value: unknown; converted: boolean };

/**
 * Internal recursive worker. Conversion cascades down: once a listed key is
 * converted, every numeric-keyed object inside it becomes an array too. It
 * also runs up: a numeric-keyed object whose contents were converted becomes
 * an array, since it held them as array items.
 */
function objectToArrayInternal(
  object: unknown,
  keys: readonly string[],
  currentKey?: string,
  parentCascade = false
): ConvertedValue {
  if (Array.isArray(object)) {
    // Recursively process each item in the array
    const items = object.map((item) =>
      objectToArrayInternal(item, keys, undefined, parentCascade)
    );
    return {
      value: items.map((item) => item.value),
      converted: items.some((item) => item.converted),
    };
  }

  if (isPlainObject(object)) {
    if (isNumericObject(object)) {
      // First, recursively process the contents
      const processedContents: Record<string, unknown> = {};
      let hasChanges = false;

      const explicit = !!currentKey && keys.includes(currentKey);
      const childCascade = parentCascade || explicit;

      for (const [key, value] of Object.entries(object)) {
        const processed = objectToArrayInternal(value, keys, key, childCascade);
        processedContents[key] = processed.value;
        if (processed.converted) {
          hasChanges = true;
        }
      }

      // Decision: should we convert this numeric object to an array?
      // Yes, if: explicitly targeted, parent was converted, or children changed.
      const shouldConvert = explicit || parentCascade || hasChanges;

      return {
        value: shouldConvert
          ? Object.keys(processedContents)
              .sort((a, b) => Number(a) - Number(b))
              .map((k) => processedContents[k])
          : processedContents,
        converted: shouldConvert,
      };
    }

    // For regular objects, process recursively. Unsafe keys (an own
    // `__proto__` from JSON.parse) are left out, so they can't set the
    // result's prototype.
    const result: Record<string, unknown> = {};
    let converted = false;
    for (const [key, value] of Object.entries(object)) {
      if (!isUnsafePathSegment(key)) {
        const processed = objectToArrayInternal(
          value,
          keys,
          key,
          parentCascade
        );
        result[key] = processed.value;
        converted = converted || processed.converted;
      }
    }
    return { value: result, converted };
  }

  return { value: object, converted: false };
}

/**
 * Checks whether a value is a plain object (null-prototype or Object.prototype
 * from any realm), excluding arrays, Date, RegExp, and custom class instances.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}

/**
 * Checks if a value is a plain object with only numeric keys (not an array).
 */
function isNumericObject(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false;
  return Object.keys(value).every((k) => /^\d+$/.test(k));
}

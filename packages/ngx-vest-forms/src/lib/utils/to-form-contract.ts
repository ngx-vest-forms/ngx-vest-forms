import type { StandardSchemaV1 } from '@standard-schema/spec';
import type { NgxDeepPartial } from './deep-partial';
import type { NgxDeepRequired } from './deep-required';
import { validateShape } from './shape-validation';

/**
 * Wraps an object contract (an `NgxDeepRequired<T>` example with a default
 * value for every property) behind the {@link StandardSchemaV1} interface, so
 * the directive checks every `formContract` input through one path. The
 * object contract is the Form Contract form that needs no schema library.
 * `[formContract]` and `provideFormContract(...)` accept it directly; call
 * this function only when you need an explicit `StandardSchemaV1` value.
 *
 * The resulting schema:
 * - Always returns the input as a successful value (never blocks form validity)
 * - In dev mode, walks the value with `validateShape` to surface typo and
 *   structural warnings via the existing error catalog logger
 *
 * It also helps a migration from the removed `[formShape]` input to
 * `[formContract]`: existing shape objects work without a rewrite.
 *
 * @example
 * ```ts
 * import { toFormContract } from 'ngx-vest-forms';
 *
 * protected readonly contract = toFormContract<MyFormModel>(myFormShape);
 * ```
 */
export function toFormContract<T>(
  shape: NgxDeepRequired<T>
): StandardSchemaV1<NgxDeepPartial<T>> {
  return {
    '~standard': {
      version: 1,
      vendor: 'ngx-vest-forms',
      validate: (input: unknown) => {
        if (input && typeof input === 'object' && !Array.isArray(input)) {
          validateShape(
            input as Record<string, unknown>,
            shape as unknown as Record<string, unknown>
          );
        }
        return { value: input as NgxDeepPartial<T> };
      },
    },
  };
}

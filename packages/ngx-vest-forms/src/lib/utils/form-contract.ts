import type { StandardSchemaV1 } from '@standard-schema/spec';
import { logWarning, NGX_VEST_FORMS_ERRORS } from '../errors/error-catalog';
import type { NgxFormContract } from '../tokens/form-contract.token';
import type { NgxDeepPartial } from './deep-partial';
import type { NgxDeepRequired } from './deep-required';
import { toFieldPath } from './field-path.utils';
import { toFormContract } from './to-form-contract';

type StandardSchemaIssue = StandardSchemaV1.Issue;
type StandardSchemaIssuePathSegment =
  | PropertyKey
  | StandardSchemaV1.PathSegment;

/**
 * Normalizes both supported Form Contract forms behind one Standard Schema
 * seam: an object contract (`NgxDeepRequired<T>`) and a Standard Schema.
 *
 * The object contract branch goes through {@link toFormContract}, which always yields a
 * `StandardSchemaV1<NgxDeepPartial<T>>` (it never narrows back to the required
 * `T`), so the honest return type is `StandardSchemaV1<NgxDeepPartial<T>>`.
 */
export function normalizeFormContract<T>(
  contract: NgxFormContract<T>
): StandardSchemaV1<NgxDeepPartial<T>> {
  return typeof contract === 'object' &&
    contract !== null &&
    '~standard' in contract
    ? (contract as StandardSchemaV1<NgxDeepPartial<T>>)
    : toFormContract<T>(contract as NgxDeepRequired<T>);
}

/**
 * Converts a Standard Schema issue path into the Field Path format of form
 * errors and Vest field names (`'items.0.name'`), so an NGX-004 warning names
 * the same key as the NGX-001/NGX-002 shape warnings and `formState().errors`.
 */
export function stringifyFormContractIssuePath(
  path?: readonly StandardSchemaIssuePathSegment[]
): string {
  if (!path || path.length === 0) {
    return '<root>';
  }

  const normalizedPath = path.map((segment) => {
    const key =
      typeof segment === 'object' && segment !== null && 'key' in segment
        ? segment.key
        : segment;
    // `toFieldPath` works with string | number; coerce symbols (rare in
    // Standard Schema issue paths) to their string form for a readable label.
    return typeof key === 'symbol' ? key.toString() : key;
  });

  return toFieldPath(normalizedPath) || '<root>';
}

/**
 * Emits development warnings for contract issues without affecting runtime
 * validity. This stays intentionally separate from user-facing Vest errors.
 */
export function logFormContractIssues(
  issues?: readonly StandardSchemaIssue[]
): void {
  if (!issues || issues.length === 0) {
    return;
  }

  for (const issue of issues) {
    logWarning(
      NGX_VEST_FORMS_ERRORS.SCHEMA_ISSUE,
      stringifyFormContractIssuePath(issue.path),
      issue.message
    );
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as PromiseLike<unknown> | null)?.then === 'function';
}

/**
 * Validates a value against the supplied form contract and logs any synchronous
 * Standard Schema issues. Async contract validators are ignored by the
 * directive's development-only diagnostic pass.
 */
export function validateFormContract<T>(
  value: T,
  contract: NgxFormContract<T>
): void {
  const result = normalizeFormContract(contract)['~standard'].validate(value);

  if (isThenable(result)) {
    // Async contracts are not checked. Settle the promise so a rejection
    // doesn't surface as an unhandled rejection. Checked as a thenable, so a
    // promise from another realm is handled too.
    Promise.resolve(result).catch(() => undefined);
    return;
  }

  if (result.issues) {
    logFormContractIssues(result.issues);
  }
}

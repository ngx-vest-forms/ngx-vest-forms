export const NGX_VEST_FORMS_ERRORS = {
  EXTRA_PROPERTY: {
    code: 'NGX-001',
    message: (path: string) =>
      `Contract mismatch: Property '${path}' is present in the form value but not defined in the form contract.`,
  },
  TYPE_MISMATCH: {
    code: 'NGX-002',
    message: (path: string, expected: string, actual: string) =>
      `Type mismatch at '${path}': Expected '${expected}' but got '${actual}'.`,
  },
  CONTROL_NOT_FOUND: {
    code: 'NGX-003',
    message: (path: string) =>
      `Control not found: Could not find form control at path '${path}'. Check your [ngModel] name attributes.`,
  },
  SCHEMA_ISSUE: {
    code: 'NGX-004',
    message: (path: string, message: string) =>
      `Form contract issue at '${path}': ${message}`,
  },
} as const;

/**
 * Diagnostics that are not tied to the structural form contract.
 *
 * These are routed through {@link logDiagnostic} (no contract-hint suffix).
 * The logger checks `ngDevMode` itself, so production builds stay silent. A
 * guard at the call site is optional; it only saves building the arguments.
 */
export const NGX_VEST_FORMS_DIAGNOSTICS = {
  SYNC_CONFLICT_DROPPED: {
    code: 'NGX-100',
    message: () =>
      'Bidirectional formValue/model sync detected a divergent simultaneous change. ' +
      'The divergent change was dropped (form value wins) and tracking baselines were ' +
      'advanced so subsequent single-sided changes sync correctly. Prefer unidirectional ' +
      'updates: use [formValue] with (formValueChange) and avoid mutating the model and ' +
      'form controls in the same tick.',
  },
  ROOT_FORM_NGFORM_MISSING: {
    code: 'NGX-101',
    message: () =>
      '[ValidateRootFormDirective] NgForm not found. Ensure the directive is used on a ' +
      '<form> element with the ngxVestForm directive. Common setup mistakes: ' +
      '(1) Missing ngxVestForm directive, (2) Directive on non-form element, ' +
      '(3) NgForm not imported in module/component.',
  },
  ROOT_FORM_VALIDATION_ERROR: {
    code: 'NGX-102',
    message: (detail: string) =>
      `[validate-root-form] Observable error: ${detail}`,
  },
  ASYNC_BRIDGE_NO_CONTEXT: {
    code: 'NGX-103',
    message: (source: string) =>
      `[ngx-vest-forms] ${source}: No FormDirective context found. Validation skipped (fail-open).`,
  },
  ASYNC_BRIDGE_UNRESOLVED_PATH: {
    code: 'NGX-104',
    message: (source: string) =>
      `[ngx-vest-forms] ${source}: Could not resolve control path. Ensure the control has a ` +
      'valid name/path and is registered in the form tree.',
  },
  ERROR_DISPLAY_MODE_CONFLICT: {
    code: 'NGX-105',
    message: () =>
      '[ngx-vest-forms] Potential UX issue: errorDisplayMode is "on-blur" but updateOn is ' +
      '"submit". Errors will only show after form submission, not after blur.',
  },
  VALIDATION_CONFIG_IDLE_TIMEOUT: {
    code: 'NGX-106',
    message: () =>
      '[ngx-vest-forms] validationConfig: timed out waiting for the form to leave the ' +
      'PENDING state. Continuing dependent validation to avoid stalling.',
  },
  VALIDATION_CONFIG_DEPENDENTS_TIMEOUT: {
    code: 'NGX-107',
    message: (missing: string) =>
      `[ngx-vest-forms] validationConfig: timed out waiting for dependent controls: ${missing}. ` +
      'Continuing without them.',
  },
  SIGNAL_CONTROL_NOT_REGISTERED: {
    code: 'NGX-108',
    message: (name: string) =>
      `[ngx-vest-forms] ngModel "${name}" on a Signal Forms control was not registered in its ` +
      'form in time, so its validators were not attached and Vest will not validate it. ' +
      'Check its name and that it sits inside the form (or uses ngModelOptions standalone).',
  },
  INVALID_FIELD_PATH: {
    code: 'NGX-109',
    message: (path: string) =>
      `[ngx-vest-forms] field-path.utils: Invalid field path '${path}'. ` +
      "Leading dots, trailing dots, consecutive dots, and '.[' separators are not allowed.",
  },
  VALIDATION_CONFIG_DUPLICATE_DEPENDENCIES: {
    code: 'NGX-110',
    message: (trigger: string, duplicates: readonly string[]) =>
      `[ngx-vest-forms] ValidationConfigBuilder: Duplicate dependencies detected.\n` +
      `  Trigger: '${trigger}'\n` +
      `  Duplicates: ${duplicates.map((d) => `'${d}'`).join(', ')}\n` +
      `  These will be automatically deduplicated.`,
  },
  VALIDATION_CONFIG_DUPLICATE_BIDIRECTIONAL: {
    code: 'NGX-111',
    message: (field1: string, field2: string) =>
      `[ngx-vest-forms] ValidationConfigBuilder: Duplicate bidirectional relationship detected.\n` +
      `  Fields: '${field1}' ↔ '${field2}'\n` +
      `  This bidirectional relationship was already configured.`,
  },
} as const;

// The `typeof ngDevMode !== 'undefined' && ngDevMode` guards below stay
// inline, as in `validation-config-builder.ts`: Angular's build replaces
// `ngDevMode` with `false` and drops the guarded code on that exact pattern.

/**
 * Logs a form-contract warning through the shared catalog and appends the
 * contract hint. The dev-mode guard is inside, so production stays silent.
 */
export function logWarning<T extends unknown[]>(
  error: { code: string; message: (...args: T) => string },
  ...args: T
): void {
  if (typeof ngDevMode !== 'undefined' && ngDevMode) {
    console.warn(
      `[${error.code}] ${error.message(...args)}\nCheck your [formContract] input, provideFormContract(...) provider, and the initial [formValue].`
    );
  }
}

/**
 * Logs a non-contract diagnostic (warning) through the shared catalog.
 *
 * Unlike {@link logWarning}, this does not append the form-contract hint
 * suffix. The guard is inside: production builds stay silent even when a
 * caller forgets its own. A call-site guard is optional; it only saves
 * building the arguments.
 */
export function logDiagnostic<T extends unknown[]>(
  diagnostic: { code: string; message: (...args: T) => string },
  ...args: T
): void {
  if (typeof ngDevMode !== 'undefined' && ngDevMode) {
    console.warn(`[${diagnostic.code}] ${diagnostic.message(...args)}`);
  }
}

/** Names that changed between v2 and v3, and the notes for the rest. */

export type MigrationNote = { line: number; message: string };
export type MigrationResult = { content: string; notes: MigrationNote[] };

export const MIGRATION_GUIDE_URL =
  'https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/docs/migration/MIGRATION-v2.x-to-v3.0.0.md';

export const ELEMENTS: ReadonlyMap<string, string> = new Map([
  ['sc-control-wrapper', 'ngx-control-wrapper'],
  ['sc-form-group-wrapper', 'ngx-form-group-wrapper'],
]);

export const ATTRIBUTES: ReadonlyMap<string, string> = new Map([
  ['sc-control-wrapper', 'ngxControlWrapper'],
  ['ngx-control-wrapper', 'ngxControlWrapper'],
  ['scControlWrapper', 'ngxControlWrapper'],
  ['sc-form-group-wrapper', 'ngxFormGroupWrapper'],
  ['scFormGroupWrapper', 'ngxFormGroupWrapper'],
  ['scVestForm', 'ngxVestForm'],
  ['validateRootForm', 'ngxValidateRootForm'],
  ['validateRootFormMode', 'ngxValidateRootFormMode'],
  ['formControlState', 'ngxControlState'],
  ['formErrorDisplay', 'ngxErrorDisplay'],
  ['formErrorControl', 'ngxErrorControl'],
  ['formShape', 'formContract'],
]);

/** Attributes and inputs of the directives that match a `<form>` only. */
export const FORM_ATTRIBUTES: ReadonlySet<string> = new Set([
  'scVestForm',
  'formShape',
  'validateRootForm',
  'validateRootFormMode',
]);

/** `exportAs` names read by a template reference such as `#f="scVestForm"`. */
export const EXPORT_AS: ReadonlyMap<string, string> = new Map([
  ['scVestForm', 'ngxVestForm'],
  ['formControlState', 'ngxControlState'],
  ['formErrorDisplay', 'ngxErrorDisplay'],
  ['formErrorControl', 'ngxErrorControl'],
]);

/** Alias selectors of `ngModel` and `ngModelGroup`; v3 has no such alias. */
export const REMOVED_ATTRIBUTES: ReadonlySet<string> = new Set([
  'ngxModel',
  'ngxModelGroup',
]);

export const RENAMED_EXPORTS: ReadonlyMap<string, string> = new Map([
  ['vestForms', 'NgxVestForms'],
  ['ROOT_FORM_CONSTANT', 'ROOT_FORM'],
  ['DeepPartial', 'NgxDeepPartial'],
  ['DeepRequired', 'NgxDeepRequired'],
  ['NgxTypedVestSuite', 'NgxVestSuite'],
  ['SC_ERROR_DISPLAY_MODE_TOKEN', 'NGX_ERROR_DISPLAY_MODE_TOKEN'],
  ['ScErrorDisplayMode', 'NgxErrorDisplayMode'],
  ['set', 'setValueAtPath'],
]);

export const INTERNAL_EXPORTS: ReadonlySet<string> = new Set([
  'fastDeepEqual',
  'shallowEqual',
  'parseFieldPath',
  'getFormControlField',
  'getFormGroupField',
  'mergeValuesAndRawValues',
]);

export const MANUAL_EXPORTS: ReadonlyMap<string, string> = new Map([
  [
    'validateShape',
    'validateShape() is removed: [formContract] checks the value of the form, so delete a call on that value; for another value use toFormContract(shape).',
  ],
  [
    'FormCompatibleDeepRequired',
    'FormCompatibleDeepRequired is removed: move the Date coercion into a schema, or copy the type from the migration guide.',
  ],
  [
    'NgxFormCompatibleDeepRequired',
    'NgxFormCompatibleDeepRequired is removed: move the Date coercion into a schema, or copy the type from the migration guide.',
  ],
  [
    'getAllFormErrors',
    'getAllFormErrors() returns { errors, warnings }: read errors[path] and warnings[path].',
  ],
]);

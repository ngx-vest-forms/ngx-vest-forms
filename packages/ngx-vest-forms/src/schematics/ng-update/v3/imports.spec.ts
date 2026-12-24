import { describe, expect, it } from 'vitest';
import { migrateFile } from './transforms';

const ts = (source: string) => migrateFile('/app/form.ts', source);

describe('v3 migration: one import per name', () => {
  it('drops ROOT_FORM_CONSTANT when ROOT_FORM is imported above it', () => {
    expect(
      ts(`import { ROOT_FORM } from 'ngx-vest-forms';
import { ROOT_FORM_CONSTANT } from 'ngx-vest-forms';
console.log(ROOT_FORM, ROOT_FORM_CONSTANT);
`).content
    ).toBe(`import { ROOT_FORM } from 'ngx-vest-forms';
console.log(ROOT_FORM, ROOT_FORM);
`);
  });

  it('drops ROOT_FORM when the renamed ROOT_FORM_CONSTANT is above it', () => {
    expect(
      ts(`import { ROOT_FORM_CONSTANT, NgxVestForms } from 'ngx-vest-forms';
import { ROOT_FORM, type NgxVestSuite } from 'ngx-vest-forms';
console.log(ROOT_FORM, ROOT_FORM_CONSTANT);
`).content
    ).toBe(`import { ROOT_FORM, NgxVestForms } from 'ngx-vest-forms';
import { type NgxVestSuite } from 'ngx-vest-forms';
console.log(ROOT_FORM, ROOT_FORM);
`);
  });

  it('keeps a type import next to a value import of the same name', () => {
    const source = `import type { NgxVestSuite } from 'ngx-vest-forms';
import { NgxVestSuite, NgxVestForms } from 'ngx-vest-forms';
`;

    expect(ts(source).content).toBe(source);
  });

  it('keeps the import of each declare module block', () => {
    const source = `declare module 'first' {
  import type { NgxDeepPartial } from 'ngx-vest-forms';
  export type First = NgxDeepPartial<{ name: string }>;
}
declare module 'second' {
  import type { NgxDeepPartial } from 'ngx-vest-forms';
  export type Second = NgxDeepPartial<{ name: string }>;
}
`;

    expect(ts(source).content).toBe(source);
  });
});

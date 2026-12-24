import { describe, expect, it } from 'vitest';
import { migrateFile } from './transforms';

const ts = (source: string) => migrateFile('/app/form.ts', source);

describe('v3 migration: Vest suites', () => {
  it('turns a staticSuite into create and drops the field focus', () => {
    const { content, notes } =
      ts(`import { enforce, only, staticSuite, test } from 'vest';

export const suite = staticSuite((model: Model, field?: string) => {
  only(field);

  test('name', 'This field is required', () => {
    enforce(model.name).isNotBlank(); // field
  });
});
`);

    expect(content).toBe(`import { enforce, create, test } from 'vest';

export const suite = create((model: Model) => {
  test('name', 'This field is required', () => {
    enforce(model.name).isNotBlank(); // field
  });
});
`);
    expect(notes).toEqual([]);
  });

  it('handles a parameter list that spans lines and a typed field', () => {
    const { content } = ts(`import { create, only, test } from 'vest';

export const suite: NgxVestSuite<Model> = create(
  (
    model: Model,
    field?: FormFieldName<Model>
  ) => {
    only(field);
    test(\`items.\${model.index}.name\`, 'Required', () => {});
  }
);
`);

    expect(content).toBe(`import { create, test } from 'vest';

export const suite: NgxVestSuite<Model> = create(
  (
    model: Model
  ) => {
    test(\`items.\${model.index}.name\`, 'Required', () => {});
  }
);
`);
  });

  it.each([
    [
      'the field is read elsewhere in the callback',
      `export const suite = create((model: Model, field?: string) => {
  only(field);
  log(field);
});`,
      'field is still used',
    ],
    [
      'the call is conditional',
      `export const suite = create((model: Model, field?: string) => {
  if (field) {
    only(field);
  }
});`,
      'not directly inside the suite callback',
    ],
  ])('keeps only() when %s', (_, suite, reason) => {
    const source = `import { create, only } from 'vest';\n\n${suite}\n`;
    const { content, notes } = ts(source);

    expect(content).toBe(source);
    expect(notes).toEqual([
      { line: expect.any(Number), message: expect.stringContaining(reason) },
    ]);
  });

  it('lists the Vest 5 calls that have no mechanical rewrite', () => {
    const { notes } = ts(`import { create, test } from 'vest';
import promisify from 'vest/promisify';

export const suite = create((model: Model) => {
  test.memo('email', 'Taken', async () => {}, [model.email]);
});
export const run = promisify(suite);
`);

    expect(
      notes.map(({ line, message }) => [line, message.split(':')[0]])
    ).toEqual([
      [5, 'test.memo() is removed'],
      [7, 'promisify() is removed'],
    ]);
  });
});

describe('v3 migration: repeat runs', () => {
  it('changes nothing in v3 source', () => {
    const source = `import { NgxVestForms, ROOT_FORM, setValueAtPath as set } from 'ngx-vest-forms';
import { fastDeepEqual } from 'ngx-vest-forms/internal';
import { create, test } from 'vest';

export const suite = create((model: Model) => {
  test(ROOT_FORM, 'Required', () => {});
});

@Component({
  imports: [NgxVestForms],
  template: \`<form ngxVestForm ngxValidateRootForm [formContract]="shape"><ngx-control-wrapper /><div ngxControlWrapper></div></form>\`,
})
export class FormComponent {}
`;

    expect(ts(source)).toEqual({ content: source, notes: [] });
  });
});

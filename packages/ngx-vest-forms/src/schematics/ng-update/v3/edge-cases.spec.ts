import { describe, expect, it } from 'vitest';
import { migrateFile, migrateStyles, migrateTemplate } from './transforms';

const ts = (source: string) => migrateFile('/app/form.ts', source);

describe('v3 migration: text that is not code', () => {
  it('reads a comparison in an interpolation as text', () => {
    expect(
      migrateTemplate('{{ a<b }}<sc-control-wrapper></sc-control-wrapper>')
    ).toBe('{{ a<b }}<ngx-control-wrapper></ngx-control-wrapper>');
  });

  it('leaves strings, comments and paths in a stylesheet alone', () => {
    const styles = `/* sc-control-wrapper */
.icon { background: url('/img/sc-control-wrapper.svg'); }
.icon::after { content: 'sc-control-wrapper'; }
.logo { background: url(/img/sc-control-wrapper.svg); }
.mark { background: url(sc-control-wrapper.svg); }
`;
    expect(migrateStyles(styles)).toBe(styles);
  });

  it('skips a template: that is part of a string', () => {
    const source = `const example = "template: '<form scVestForm>'";\n`;

    expect(ts(source).content).toBe(source);
  });

  it('reads a regular expression after a keyword as a literal', () => {
    const source = `function pattern() { return /"/; }
const example = "template: '<form scVestForm>'";
`;

    expect(ts(source).content).toBe(source);
  });

  it('skips a comment in a template expression', () => {
    expect(
      ts(
        '@Component({ template: `<sc-control-wrapper>${/* } */ name}</sc-control-wrapper>` })\nclass A {}\n'
      ).content
    ).toBe(
      '@Component({ template: `<ngx-control-wrapper>${/* } */ name}</ngx-control-wrapper>` })\nclass A {}\n'
    );
  });

  it('finds the end of a template that nests a literal with a brace', () => {
    expect(
      ts(
        '@Component({ template: `<sc-control-wrapper>${`}`}</sc-control-wrapper>` })\nclass A {}\n'
      ).content
    ).toBe(
      '@Component({ template: `<ngx-control-wrapper>${`}`}</ngx-control-wrapper>` })\nclass A {}\n'
    );
  });
});

describe('v3 migration: aliased imports', () => {
  it('replaces an aliased cloneDeep and drops its import', () => {
    expect(
      ts(
        `import { cloneDeep as copy } from 'ngx-vest-forms';\nconst next = copy(value);\n`
      ).content
    ).toBe(`const next = structuredClone(value);\n`);
  });

  it('reports a removed export under its local name, on its final line', () => {
    const { notes } = ts(`import {
  DeepPartial,
  cloneDeep,
  getAllFormErrors as errorsOf,
} from 'ngx-vest-forms';

@Component({ template: '<input [ngxModel]="name" />' })
class Page {
  errors = errorsOf(this.form);
}
`);

    expect(
      notes.map(({ line, message }) => [line, message.slice(0, 16)])
    ).toEqual([
      [3, 'ngxModel and ngx'],
      [5, 'getAllFormErrors'],
    ]);
  });
});

describe('v3 migration: field focus edge cases', () => {
  it('removes two focus calls from one callback', () => {
    expect(
      ts(`import { create, only, test } from 'vest';
export const suite = create((model, a, b) => {
  only(a);
  only(b);
  test('x', 'bad', () => {});
});
`).content
    ).toBe(`import { create, test } from 'vest';
export const suite = create((model) => {
  test('x', 'bad', () => {});
});
`);
  });

  it('sees a use of the field after a regular expression with a brace', () => {
    const source = `import { create, only } from 'vest';
export const suite = create((model, field) => {
  only(field);
  const pattern = /[}]/;
  log(field, pattern);
});
`;
    const { content, notes } = ts(source);

    expect(content).toBe(source);
    expect(notes).toEqual([
      {
        line: 3,
        message:
          'Remove only(field) and the field parameter by hand: field is still used.',
      },
    ]);
  });

  it('leaves an only(field) line inside a string alone', () => {
    const source = `import { create, test } from 'vest';
export const suite = create((model) => {
  const text = \`
  only(field);
\`;
  test('a', text, () => {});
});
`;

    expect(ts(source).content).toBe(source);
  });

  it('leaves a helper and an only() that is not from vest alone', () => {
    const source = `import { create, test } from 'vest';
function only(name: string) {}
function helper(field: string) {
  only(field);
}
`;

    expect(ts(source).content).toBe(source);
  });

  it('reports a focus call that it does not read', () => {
    const { content, notes } = ts(`import { create, only } from 'vest';
function helper(field: string) {
  only(field);
}
export const suite = create((model, field) => { only(field); });
`);

    expect(content).toContain('create((model, field) => { only(field); })');
    expect(notes.map(({ line }) => line)).toEqual([3, 5]);
  });

  it('sees a use of the field after a regular expression in an arrow', () => {
    const source = `import { create, only, test } from 'vest';
export const suite = create((model, field) => {
  only(field);
  const closes = (value: string) => /[}]/.test(value);
  test(field, 'bad', () => closes(model));
});
`;

    expect(ts(source).content).toBe(source);
  });

  it('keeps a focus call that is the body of an else', () => {
    const source = `import { create, only, skip, test } from 'vest';
export const suite = create((model, field) => {
  if (model.all) skip('a');
  else
    only(field);
  test('a', 'bad', () => {});
});
`;
    const { content, notes } = ts(source);

    expect(content).toBe(source);
    expect(notes.map(({ line }) => line)).toEqual([5]);
  });

  it('keeps a field that a later parameter reads', () => {
    const source = `import { create, only } from 'vest';
export const suite = create((model, field, other = field) => {
  only(field);
});
`;

    expect(ts(source).content).toBe(source);
  });

  it('reads every import from vest', () => {
    expect(
      ts(`import type { SuiteResult } from 'vest';
import { only, staticSuite, test } from 'vest';
export const suite = staticSuite((model, field) => {
  only(field);
  test('a', 'bad', () => {});
});
`).content
    ).toBe(`import type { SuiteResult } from 'vest';
import { create, test } from 'vest';
export const suite = create((model) => {
  test('a', 'bad', () => {});
});
`);
  });

  it('keeps the only import while a reference is left', () => {
    const source = `import { create, only } from 'vest';
export const suite = create((model, fields: string[]) => {
  fields.forEach(only);
});
`;

    expect(ts(source).content).toBe(source);
  });
});

describe('v3 migration: attributes of other elements', () => {
  it('leaves an input of an application component alone', () => {
    const template =
      '<app-child [formShape]="shape" [formControlState]="state" [validateRootForm]="on" />';

    expect(migrateTemplate(template)).toBe(template);
  });

  it('renames the form inputs and the bare state attributes', () => {
    expect(
      migrateTemplate(
        '<form scVestForm [formShape]="shape" validateRootForm><div formControlState></div></form>'
      )
    ).toBe(
      '<form ngxVestForm [formContract]="shape" ngxValidateRootForm><div ngxControlState></div></form>'
    );
  });
});

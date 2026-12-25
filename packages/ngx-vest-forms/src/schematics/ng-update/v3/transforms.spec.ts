import { describe, expect, it } from 'vitest';
import { migrateFile, migrateStyles, migrateTemplate } from './transforms';

const ts = (source: string) => migrateFile('/app/form.ts', source);

describe('v3 migration: templates', () => {
  it('renames the sc- elements and the v2 attribute selectors', () => {
    const template = `
      <form scVestForm #vest="scVestForm" validateRootForm [validateRootFormMode]="'live'" [formShape]="shape">
        <sc-control-wrapper><input name="a" [ngModel]="a" /></sc-control-wrapper>
        <div sc-control-wrapper></div>
        <div scControlWrapper></div>
        <div ngx-control-wrapper></div>
        <sc-form-group-wrapper ngModelGroup="g"></sc-form-group-wrapper>
        <div scFormGroupWrapper></div>
        <div formErrorDisplay #display="formErrorDisplay"></div>
        <div formControlState #state="formControlState"></div>
        <div formErrorControl #control="formErrorControl"></div>
      </form>`;

    expect(migrateTemplate(template)).toBe(`
      <form ngxVestForm #vest="ngxVestForm" ngxValidateRootForm [ngxValidateRootFormMode]="'live'" [formContract]="shape">
        <ngx-control-wrapper><input name="a" [ngModel]="a" /></ngx-control-wrapper>
        <div ngxControlWrapper></div>
        <div ngxControlWrapper></div>
        <div ngxControlWrapper></div>
        <ngx-form-group-wrapper ngModelGroup="g"></ngx-form-group-wrapper>
        <div ngxFormGroupWrapper></div>
        <div ngxErrorDisplay #display="ngxErrorDisplay"></div>
        <div ngxControlState #state="ngxControlState"></div>
        <div ngxErrorControl #control="ngxErrorControl"></div>
      </form>`);
  });

  it('removes the ngxModel and ngxModelGroup alias attributes', () => {
    expect(
      migrateTemplate(
        `<div ngModelGroup="g" ngxModelGroup><input name="a" ngxModel [ngModel]="a" /><input\n  ngxModel\n  name="b"></div>`
      )
    ).toBe(
      `<div ngModelGroup="g"><input name="a" [ngModel]="a" /><input\n  name="b"></div>`
    );
  });

  it.each([
    ['errorDisplayMode="on-blur"', 'errorDisplayMode="on-blur-or-submit"'],
    ['errorDisplayMode=on-blur', 'errorDisplayMode=on-blur-or-submit'],
    [
      `[errorDisplayMode]="'on-blur'"`,
      `[errorDisplayMode]="'on-blur-or-submit'"`,
    ],
    [
      `bind-errorDisplayMode="'on-blur'"`,
      `bind-errorDisplayMode="'on-blur-or-submit'"`,
    ],
    [
      `[errorDisplayMode]="late() ? 'on-blur' : mode() ?? 'on-blur'"`,
      `[errorDisplayMode]="late() ? 'on-blur-or-submit' : mode() ?? 'on-blur-or-submit'"`,
    ],
    [
      `[errorDisplayMode]="isSelected('on-blur') ? 'on-submit' : 'on-blur'"`,
      `[errorDisplayMode]="isSelected('on-blur') ? 'on-submit' : 'on-blur-or-submit'"`,
    ],
  ])('renames the error display mode in %s', (v2, v3) => {
    const wrap = (attribute: string) =>
      `<ngx-control-wrapper ${attribute}></ngx-control-wrapper>`;

    expect(migrateTemplate(wrap(v2))).toBe(wrap(v3));
    expect(migrateTemplate(wrap(v3))).toBe(wrap(v3));
  });

  it.each([
    `[errorDisplayMode]="timing === 'on-blur' ? 'always' : 'on-submit'"`,
    `[errorDisplayMode]="pick(a ? 'on-blur' : b)"`,
    `[errorDisplayMode]="timing | toMode: 'on-blur'"`,
  ])("leaves 'on-blur' alone where it is not the result: %s", (attribute) => {
    const template = `<ngx-control-wrapper ${attribute}></ngx-control-wrapper>`;

    expect(migrateTemplate(template)).toBe(template);
  });

  it("leaves 'on-blur' in other attributes alone", () => {
    const template = `<app-field mode="on-blur" [when]="'on-blur'"></app-field>`;

    expect(migrateTemplate(template)).toBe(template);
  });

  it('leaves attribute values, expressions, text and comments alone', () => {
    const template = `
      <!-- <sc-control-wrapper> was the v2 name -->
      <div class="card ngx-control-wrapper wide" [class.on]="formControlState.valid">
        @if (count < limit) { <p title="a > b">validateRootForm {{ formErrorDisplay }}</p> }
      </div>`;

    expect(migrateTemplate(template)).toBe(template);
  });

  it('reports a bound ngxModel, which has no single replacement', () => {
    const { content, notes } = migrateFile(
      '/app/form.html',
      `<form ngxVestForm>\n  <input name="a" [ngxModel]="a" />\n</form>`
    );

    expect(content).toContain('[ngxModel]="a"');
    expect(notes).toEqual([
      { line: 2, message: expect.stringContaining('bind ngModel') },
    ]);
  });

  it('rewrites an inline template and nothing else in the component', () => {
    const { content } = ts(`
@Component({
  selector: 'app-form',
  template: \`<form scVestForm [suite]="suite"><sc-control-wrapper /></form>\`,
})
export class FormComponent {
  protected readonly formControlState = 'mine';
}
`);

    expect(content).toContain(
      'template: `<form ngxVestForm [suite]="suite"><ngx-control-wrapper /></form>`'
    );
    expect(content).toContain("readonly formControlState = 'mine'");
  });
});

describe('v3 migration: styles', () => {
  it('renames the sc- selectors and host classes', () => {
    expect(
      migrateStyles(
        `sc-control-wrapper, .sc-control-wrapper, [sc-control-wrapper], [scFormGroupWrapper], .misc-control-wrapper {}`
      )
    ).toBe(
      `ngx-control-wrapper, .ngx-control-wrapper, [ngxControlWrapper], [ngxFormGroupWrapper], .misc-control-wrapper {}`
    );
  });
});

describe('v3 migration: imports from ngx-vest-forms', () => {
  it('renames the removed exports and their uses', () => {
    const { content } = ts(`import {
  DeepPartial,
  DeepRequired,
  NgxTypedVestSuite,
  ROOT_FORM,
  ROOT_FORM_CONSTANT,
  SC_ERROR_DISPLAY_MODE_TOKEN,
  ScErrorDisplayMode,
  vestForms,
} from 'ngx-vest-forms';

type Model = DeepPartial<{ name: string }>;
const shape: DeepRequired<Model> = { name: '' };
const mode: ScErrorDisplayMode = 'on-submit';
declare const suite: NgxTypedVestSuite<Model>;
export const imports = [...vestForms];
export const providers = [{ provide: SC_ERROR_DISPLAY_MODE_TOKEN, useValue: mode }];
export const keys = [ROOT_FORM_CONSTANT, ROOT_FORM, shape, suite];
`);

    expect(content).toBe(`import {
  NgxDeepPartial,
  NgxDeepRequired,
  NgxVestSuite,
  ROOT_FORM,
  NGX_ERROR_DISPLAY_MODE_TOKEN,
  NgxErrorDisplayMode,
  NgxVestForms,
} from 'ngx-vest-forms';

type Model = NgxDeepPartial<{ name: string }>;
const shape: NgxDeepRequired<Model> = { name: '' };
const mode: NgxErrorDisplayMode = 'on-submit';
declare const suite: NgxVestSuite<Model>;
export const imports = [...NgxVestForms];
export const providers = [{ provide: NGX_ERROR_DISPLAY_MODE_TOKEN, useValue: mode }];
export const keys = [ROOT_FORM, ROOT_FORM, shape, suite];
`);
  });

  it('leaves a name in a string or a comment as it is', () => {
    const { content } = ts(`import { ROOT_FORM_CONSTANT } from "ngx-vest-forms";
// ROOT_FORM_CONSTANT is the key of the form-level errors.
export const key = ROOT_FORM_CONSTANT;
export const label = "ROOT_FORM_CONSTANT";
`);

    expect(content).toBe(`import { ROOT_FORM } from "ngx-vest-forms";
// ROOT_FORM_CONSTANT is the key of the form-level errors.
export const key = ROOT_FORM;
export const label = "ROOT_FORM_CONSTANT";
`);
  });

  it('keeps the local name of set and of an aliased import', () => {
    const { content } =
      ts(`import { set, DeepPartial as Partial } from 'ngx-vest-forms';
import { DeepPartial } from 'ts-essentials';

const cache = new Map<string, DeepPartial<object>>();
export function write(model: Partial<object>): void {
  set(model, 'a.b', 1);
  cache.set('a', model);
}
`);

    expect(content)
      .toBe(`import { setValueAtPath as set, NgxDeepPartial as Partial } from 'ngx-vest-forms';
import { DeepPartial } from 'ts-essentials';

const cache = new Map<string, DeepPartial<object>>();
export function write(model: Partial<object>): void {
  set(model, 'a.b', 1);
  cache.set('a', model);
}
`);
  });

  it('replaces cloneDeep with structuredClone and drops its import', () => {
    const { content } = ts(`import { cloneDeep } from 'ngx-vest-forms';
import { cloneDeep as lodashClone } from 'lodash-es';

export const copy = (value: object) => cloneDeep(value) ?? lodashClone(value);
`);

    expect(content).toBe(`import { cloneDeep as lodashClone } from 'lodash-es';

export const copy = (value: object) => structuredClone(value) ?? lodashClone(value);
`);
  });

  it('moves the internal helpers to ngx-vest-forms/internal', () => {
    const { content } = ts(
      `import { fastDeepEqual, NgxVestForms, parseFieldPath } from "ngx-vest-forms";\n`
    );

    expect(content).toBe(
      `import { NgxVestForms } from "ngx-vest-forms";\nimport { fastDeepEqual, parseFieldPath } from "ngx-vest-forms/internal";\n`
    );
  });

  it('reads an import list that holds a comment', () => {
    const { content } = ts(`import {
  vestForms, // the directive array
  ROOT_FORM,
} from 'ngx-vest-forms';
export const imports = [vestForms];
`);

    expect(content)
      .toBe(`import { NgxVestForms, ROOT_FORM } from 'ngx-vest-forms';
export const imports = [NgxVestForms];
`);
  });

  it('leaves an import in a comment as it is', () => {
    const source = `// import { cloneDeep } from 'ngx-vest-forms';
import { cloneDeep } from 'lodash-es';
export const copy = cloneDeep(value);
`;

    expect(ts(source).content).toBe(source);
  });

  it('renames a use that is cast with as', () => {
    expect(
      ts(`import { ROOT_FORM_CONSTANT } from 'ngx-vest-forms';
export const key = ROOT_FORM_CONSTANT as string;
`).content
    ).toBe(`import { ROOT_FORM } from 'ngx-vest-forms';
export const key = ROOT_FORM as string;
`);
  });

  it('keeps the local name when a class member carries it too', () => {
    expect(
      ts(`import { ROOT_FORM_CONSTANT } from 'ngx-vest-forms';

@Component({ template: '{{ errors()[ROOT_FORM_CONSTANT] }}' })
class Page {
  protected readonly ROOT_FORM_CONSTANT = ROOT_FORM_CONSTANT;
}
`).content
    ).toBe(`import { ROOT_FORM as ROOT_FORM_CONSTANT } from 'ngx-vest-forms';

@Component({ template: '{{ errors()[ROOT_FORM_CONSTANT] }}' })
class Page {
  protected readonly ROOT_FORM_CONSTANT = ROOT_FORM_CONSTANT;
}
`);
  });

  it('lists the removed exports that need a decision', () => {
    const { notes } =
      ts(`import { getAllFormErrors, validateShape } from 'ngx-vest-forms';

export function check(form: never, value: never, shape: never) {
  validateShape(value, shape);
  return getAllFormErrors(form)['users[0].name'];
}
`);

    expect(
      notes.map(({ line, message }) => [line, message.split(':')[0]])
    ).toEqual([
      [4, 'validateShape() is removed'],
      [5, 'getAllFormErrors() returns { errors, warnings }'],
      [5, 'Reported paths use dots for array indices'],
    ]);
  });
});

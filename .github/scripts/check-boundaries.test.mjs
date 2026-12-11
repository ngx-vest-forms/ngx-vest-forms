// Self-test for check-boundaries.mjs. Each rule must fire on a seeded
// violation and stay quiet on the fixed version, so a broken check fails
// `pnpm check:boundaries` instead of passing silently.
//
// Run: node --test .github/scripts/check-boundaries.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  RULE,
  analyzeTemplate,
  bindingSegments,
  childFormViolations,
  findComponents,
  packageNameOf,
  roleAlertViolations,
  undeclaredImports,
  undocumentedExports,
  runtimeExportNames,
} from './check-boundaries.mjs';

const ruleIds = (violations) => violations.map((violation) => violation.rule);

describe('bindingSegments', () => {
  it('drops the root call and optional chaining', () => {
    assert.deepEqual(bindingSegments('formValue().address?.street'), ['address', 'street']);
    assert.deepEqual(bindingSegments('item.value'), ['value']);
  });

  it('returns null for index access and other non-path expressions', () => {
    assert.equal(bindingSegments('formValue().lines[0].qty'), null);
    assert.equal(bindingSegments('getValue()'), null);
  });
});

describe('R1 no-two-way-ngmodel', () => {
  it('fires on [(ngModel)] in an inline template', () => {
    const { violations } = analyzeTemplate(
      '<input name="email" [(ngModel)]="model.email" />',
      'demo.html',
    );
    assert.deepEqual(ruleIds(violations), [RULE.twoWay]);
    assert.match(violations[0].message, /Replace it with a one-way \[ngModel\] binding/);
  });

  it('is quiet on one-way [ngModel]', () => {
    const { violations } = analyzeTemplate(
      '<input name="email" [ngModel]="formValue().email" />',
      'demo.html',
    );
    assert.deepEqual(violations, []);
  });
});

describe('R2 field-path-matches-binding', () => {
  it('fires when name and group do not spell the binding path', () => {
    const { violations } = analyzeTemplate(
      `<div ngModelGroup="address">
         <input name="street" [ngModel]="formValue().address?.zipCode" />
       </div>`,
      'demo.html',
    );
    assert.deepEqual(ruleIds(violations), [RULE.fieldPath]);
    assert.match(violations[0].message, /Field Path of this control is "address.street"/);
    assert.match(violations[0].message, /reads "address.zipCode"/);
  });

  it('fires on a control with no name', () => {
    const { violations } = analyzeTemplate('<input [ngModel]="formValue().email" />', 'demo.html');
    assert.deepEqual(ruleIds(violations), [RULE.fieldPath]);
    assert.match(violations[0].message, /has no name/);
    assert.match(violations[0].message, /standalone: true/);
  });

  it('is quiet when name and group match the binding', () => {
    const { violations, stats } = analyzeTemplate(
      `<form>
         <div ngModelGroup="address">
           <input name="street" [ngModel]="formValue().address?.street" />
         </div>
       </form>`,
      'demo.html',
    );
    assert.deepEqual(violations, []);
    assert.equal(stats.checked, 1);
  });

  it('fires on a dotted name with no group, which Angular stores as one key', () => {
    const { violations } = analyzeTemplate('<input name="address.street" [ngModel]="formValue().address?.street" />', 'demo.html');
    assert.deepEqual(ruleIds(violations), [RULE.fieldPath]);
  });

  it('uses the name from ngModelOptions, which overrides the attribute', () => {
    const { violations } = analyzeTemplate(
      `<input name="email" [ngModel]="formValue().email" [ngModelOptions]="{ name: 'other' }" />`,
      'demo.html',
    );
    assert.deepEqual(ruleIds(violations), [RULE.fieldPath]);
  });

  it('reads quoted option keys for name and standalone', () => {
    const named = analyzeTemplate(
      `<input name="email" [ngModel]="formValue().email" [ngModelOptions]="{ 'name': 'other' }" />`,
      'demo.html',
    );
    assert.deepEqual(ruleIds(named.violations), [RULE.fieldPath]);
    const standalone = analyzeTemplate(
      `<input [ngModel]="draft" [ngModelOptions]="{ 'standalone': true }" />`,
      'demo.html',
    );
    assert.equal(standalone.stats.skipped.standalone, 1);
  });

  it('reads the group of an explicit ng-template, and not twice for *ngIf', () => {
    for (const template of [
      '<ng-template ngModelGroup="address"><input name="street" [ngModel]="formValue().address?.street" /></ng-template>',
      '<div *ngIf="show" ngModelGroup="address"><input name="street" [ngModel]="formValue().address?.street" /></div>',
    ]) {
      assert.deepEqual(analyzeTemplate(template, 'demo.html').violations, [], template);
    }
  });

  it('checks a control with standalone: false, which still joins the form', () => {
    const { violations, stats } = analyzeTemplate(
      `<input name="nick" [ngModel]="formValue().name" [ngModelOptions]="{ standalone: false }" />`,
      'demo.html',
    );
    assert.equal(stats.skipped.standalone, 0);
    assert.deepEqual(ruleIds(violations), [RULE.fieldPath]);
  });

  it('counts and skips dynamic names, dynamic groups, and standalone controls', () => {
    const { violations, stats } = analyzeTemplate(
      `<form>
         <div [ngModelGroup]="entry[0]">
           <input name="x" [ngModel]="formValue().x" />
         </div>
         <input [name]="key" [ngModel]="formValue().y" />
         <input [ngModel]="draft" [ngModelOptions]="{ standalone: true }" />
         <input name="z" [ngModel]="formValue().items[0].z" />
       </form>`,
      'demo.html',
    );
    assert.deepEqual(violations, []);
    assert.equal(stats.skipped.dynamicGroup, 1);
    assert.equal(stats.skipped.dynamicName, 1);
    assert.equal(stats.skipped.standalone, 1);
    assert.equal(stats.skipped.notAPropertyPath, 1);
  });
});

describe('R3 child-form-view-providers (template side)', () => {
  it('reports a template with ngModelGroup and no form ancestor', () => {
    const { stats } = analyzeTemplate(
      '<div ngModelGroup="values"><input name="a" [ngModel]="data().a" /></div>',
      'child.html',
    );
    assert.equal(stats.hasGroupWithoutForm, true);
  });

  it('does not treat a group inside a form as a child form', () => {
    const { stats } = analyzeTemplate(
      '<form><div ngModelGroup="values"><input name="a" [ngModel]="formValue().values?.a" /></div></form>',
      'page.html',
    );
    assert.equal(stats.hasGroupWithoutForm, false);
  });
});

describe('R3 child-form-view-providers (component side)', () => {
  const component = (viewProviders) => `
import { Component } from '@angular/core';
import { vestFormsViewProviders } from 'ngx-vest-forms';

@Component({
  selector: 'ngx-child',
  templateUrl: './child.html',
  ${viewProviders},
})
export class ChildComponent {}
`;
  const childTemplate = { file: 'child.html', line: 3 };

  it('reads the viewProviders identifiers of a component', () => {
    const [found] = findComponents(component('viewProviders: [vestFormsViewProviders]'), 'child.ts');
    assert.equal(found.className, 'ChildComponent');
    assert.deepEqual(found.viewProviders, ['vestFormsViewProviders']);
    assert.equal(found.templateUrl, './child.html');
  });

  it('fires when the owning component lacks vestFormsViewProviders', () => {
    const [owner] = findComponents(component(''), 'child.ts');
    const problems = childFormViolations([{ ...childTemplate, owner: { file: 'child.ts', component: owner } }]);
    assert.deepEqual(ruleIds(problems), [RULE.viewProviders]);
    assert.match(problems[0].message, /ChildComponent is a Child Form Component/);
    assert.match(problems[0].message, /viewProviders: \[vestFormsViewProviders\]/);
  });

  it('fires when a child-form template has no owning component', () => {
    const problems = childFormViolations([{ ...childTemplate, owner: undefined }]);
    assert.deepEqual(ruleIds(problems), [RULE.viewProviders]);
  });

  it('reads a spread or a bare identifier as the provider too', () => {
    for (const form of ['viewProviders: [...vestFormsViewProviders]', 'viewProviders: vestFormsViewProviders']) {
      const [owner] = findComponents(component(form), 'child.ts');
      assert.deepEqual(childFormViolations([{ ...childTemplate, owner: { file: 'child.ts', component: owner } }]), [], form);
    }
  });

  it('is quiet when the owning component lists the provider', () => {
    const [owner] = findComponents(component('viewProviders: [vestFormsViewProviders]'), 'child.ts');
    assert.deepEqual(childFormViolations([{ ...childTemplate, owner: { file: 'child.ts', component: owner } }]), []);
  });
});

describe('R4 library-no-role-alert', () => {
  it('fires on role="alert" in a library template', () => {
    const violations = roleAlertViolations(
      '<div><p role="alert">{{ message }}</p></div>',
      'control-wrapper.component.html',
    );
    assert.deepEqual(ruleIds(violations), [RULE.libraryAlert]);
    assert.match(violations[0].message, /Use role="status" with aria-live="polite"/);
  });

  it('ignores role="alert" inside an HTML comment, and accepts role="status"', () => {
    const violations = roleAlertViolations(
      '<!-- role="alert" is only text here --><p role="status">{{ message }}</p>',
      'control-wrapper.component.html',
    );
    assert.deepEqual(violations, []);
  });
});

describe('R5 library-declared-imports', () => {
  const declared = new Set(['@angular/core', '@angular/forms', 'rxjs', 'vest', '@standard-schema/spec', 'tslib']);

  it('maps a specifier to its package name', () => {
    assert.equal(packageNameOf('@angular/core/rxjs-interop'), '@angular/core');
    assert.equal(packageNameOf('rxjs/operators'), 'rxjs');
    assert.equal(packageNameOf('./utils/equality'), null);
  });

  it('fires on an import the package does not declare, and names the fix', () => {
    const problems = undeclaredImports(
      "import { z } from 'zod';\nexport const schema = z.string();\n",
      'packages/ngx-vest-forms/src/lib/x.ts',
      declared,
    );
    assert.equal(problems.length, 1);
    assert.equal(problems[0].rule, RULE.declaredImport);
    assert.match(problems[0].message, /"zod" is not declared/);
    assert.match(problems[0].message, /peerDependencies or dependencies/);
  });

  it('fires on an import of the library by its own package name', () => {
    const problems = undeclaredImports("import { ROOT_FORM } from 'ngx-vest-forms';\n", 'packages/ngx-vest-forms/src/lib/x.ts', declared);
    assert.equal(problems.length, 1);
  });

  it('is quiet on declared packages and on relative imports', () => {
    const problems = undeclaredImports(
      "import { Injectable } from '@angular/core';\nimport type { X } from './x';\nimport { of } from 'rxjs';\n",
      'packages/ngx-vest-forms/src/lib/x.ts',
      declared,
    );
    assert.deepEqual(problems, []);
  });
});

describe('R6 public-export-documented', () => {
  it('fires on an export that no doc names, and names the fix', () => {
    const problems = undocumentedExports(['clearFields', 'keepFields'], 'Use `clearFields()` to clear.');
    assert.equal(problems.length, 1);
    assert.equal(problems[0].rule, RULE.documentedExport);
    assert.match(problems[0].message, /^keepFields is a public export that no doc names/);
    assert.match(problems[0].message, /utils\/README\.md/);
  });

  it('needs the whole name, not a longer name that contains it', () => {
    assert.equal(undocumentedExports(['clearFields'], 'Only clearFieldsWhen is here.').length, 1);
  });
});

describe('R6 export list', () => {
  it('reads the runtime names of an entry point and skips type exports', () => {
    const names = runtimeExportNames(
      "export { A, type B, C as D } from './a';\nexport type { E } from './e';\nexport const F = 1;\nexport type G = string;\nexport function H() {}\n",
      'public-api.ts',
    );
    assert.deepEqual(names, ['A', 'D', 'F', 'H']);
  });

  it('refuses export *, which hides its names', () => {
    assert.throws(() => runtimeExportNames("export * from './a';\n", 'public-api.ts'), /export \*/);
  });

  it('matches a name that contains $', () => {
    assert.equal(undocumentedExports(['$value'], 'Read `$value` here.').length, 0);
  });
});

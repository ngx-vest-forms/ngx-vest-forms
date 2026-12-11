# Dynamic forms

When an `@if` branch removes a control, three things go out of step. This guide shows the one handler that corrects all three.

| What goes out of step | Why | Correction |
| --- | --- | --- |
| The Form Model keeps the old value | Angular removes the control from `ngForm.form.value`, but your `formValue` signal still holds the value. Conditional rules and the submit can read it. | Field Clearing: `clearFieldsWhen()`, `clearFields()` or `keepFieldsWhen()` |
| The Suite keeps the old result | A Vest 6 Suite keeps its results between Focused Runs. | `removeField(path)` |
| The validity of the form stays the same | A Structure Change that replaces a control with static content emits no value change, so no validation runs. | `triggerFormValidation()` |

A switch between two controls that have the same `name` (for example a change of an input's `type`) keeps the same control. It needs none of these corrections.

## The pattern

Do all three corrections in the `(formValueChange)` handler. A write to `formValue` from a separate `(ngModelChange)` handler, while `(formValueChange)` is bound, gives two writes in one tick and the [`NGX-100`](./TROUBLESHOOTING.md#ngx-100-divergent-same-tick-formmodel-writes) warning.

```ts
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import {
  clearFieldsWhen,
  FormDirective,
  NgxVestForms,
  type NgxDeepPartial,
  type NgxVestSuite,
} from 'ngx-vest-forms';
import { create, enforce, omitWhen, test } from 'vest';

type ProcedureFormModel = NgxDeepPartial<{
  procedureType: 'typeA' | 'typeB' | 'typeC';
  fieldA: string;
  fieldB: string;
}>;

// `omitWhen` mirrors each template condition, so a hidden field has no rules.
const procedureSuite: NgxVestSuite<ProcedureFormModel> = create((model) => {
  test('procedureType', 'Procedure type is required', () => {
    enforce(model.procedureType).isNotBlank();
  });

  omitWhen(model.procedureType !== 'typeA', () => {
    test('fieldA', 'Field A is required for Type A', () => {
      enforce(model.fieldA).isNotBlank();
    });
  });

  omitWhen(model.procedureType !== 'typeB', () => {
    test('fieldB', 'Field B is required for Type B', () => {
      enforce(model.fieldB).isNotBlank();
    });
  });
});

@Component({
  selector: 'app-procedure-form',
  imports: [NgxVestForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form
      ngxVestForm
      [suite]="suite"
      [formValue]="formValue()"
      (formValueChange)="handleFormChange($event)"
      #vestForm="ngxVestForm"
    >
      <ngx-control-wrapper>
        <label for="procedureType">Procedure type</label>
        <select
          id="procedureType"
          name="procedureType"
          [ngModel]="formValue().procedureType"
        >
          <option value="typeA">Type A</option>
          <option value="typeB">Type B</option>
          <option value="typeC">Type C (no input)</option>
        </select>
      </ngx-control-wrapper>

      @if (formValue().procedureType === 'typeA') {
        <ngx-control-wrapper>
          <label for="fieldA">Field A</label>
          <input id="fieldA" name="fieldA" [ngModel]="formValue().fieldA" />
        </ngx-control-wrapper>
      } @else if (formValue().procedureType === 'typeB') {
        <ngx-control-wrapper>
          <label for="fieldB">Field B</label>
          <input id="fieldB" name="fieldB" [ngModel]="formValue().fieldB" />
        </ngx-control-wrapper>
      } @else if (formValue().procedureType === 'typeC') {
        <p>No additional input required for this procedure type.</p>
      }

      <button type="submit">Submit</button>
    </form>
  `,
})
export class ProcedureFormComponent {
  private readonly vestForm =
    viewChild.required<FormDirective<ProcedureFormModel>>('vestForm');

  private readonly injector = inject(Injector);

  protected readonly formValue = signal<ProcedureFormModel>({});
  protected readonly suite = procedureSuite;

  protected handleFormChange(value: ProcedureFormModel): void {
    const hideA = value.procedureType !== 'typeA';
    const hideB = value.procedureType !== 'typeB';
    // Read before the set below: this handler runs on every edit, and only a
    // switch to Type C replaces a control with static content.
    const toStaticContent =
      value.procedureType === 'typeC' &&
      this.formValue().procedureType !== 'typeC';

    // 1. Field Clearing: drop the values of the controls that are gone.
    this.formValue.set(clearFieldsWhen(value, { fieldA: hideA, fieldB: hideB }));

    // 2. Make the Suite forget their results and stop their async rules.
    if (hideA) {
      this.vestForm().removeField('fieldA');
    }
    if (hideB) {
      this.vestForm().removeField('fieldB');
    }

    // 3. Type C renders no control, so nothing else starts a validation.
    //    Wait for the render, so the removed control is out of the form.
    if (toStaticContent) {
      afterNextRender(() => this.vestForm().triggerFormValidation(), {
        injector: this.injector,
      });
    }
  }
}
```

The `/conditional-structure` page of the Examples App (`apps/examples/src/app/pages/conditional-structure-demo`) shows Field Clearing. Its branches switch between controls through a value change, so it needs neither `removeField()` nor `triggerFormValidation()`.

## Field Clearing

`clearFieldsWhen()`, `clearFields()` and `keepFieldsWhen()` return a new object and leave their input unchanged. The [utilities reference](../packages/ngx-vest-forms/src/lib/utils/README.md#field-clearing-utilities) has an example for each.

The three helpers accept top-level keys only (`keyof T`). A dotted path is a type error. To clear a top-level key is to clear its full nested object:

```ts
import { clearFieldsWhen } from 'ngx-vest-forms';

type OrderFormModel = {
  useShippingAddress?: boolean;
  shippingAddress?: { street?: string; city?: string };
};

export function clearHiddenShipping(value: OrderFormModel): OrderFormModel {
  // Clears street and city together.
  return clearFieldsWhen(value, {
    shippingAddress: !value.useShippingAddress,
  });
}
```

To clear one nested property and keep the others, spread the nested object and set that property to `undefined`, or call `clearFieldsWhen()` on the nested object.

## `removeField()` and `resetField()`

| The control | Call | Effect |
| --- | --- | --- |
| is removed (an `@if` branch, a deleted array row) | `vestForm().removeField(path)` | Runs Vest's `suite.remove(path)`, which stops a pending async rule for that field, and clears the stored Warnings. |
| stays, and your code resets its value | `vestForm().resetField(path)` | Runs Vest's `suite.resetField(path)`, clears the Warnings and the held messages, and validates the control again. |

## `triggerFormValidation()`

<!-- snippet-check: fragment method signature; no call to check -->
```ts
triggerFormValidation(path?: string): void
```

- **Without `path`:** runs the validators of each control in the form again, deepest first, then runs `updateValueAndValidity({ emitEvent: true })` on the root form. Each field rule and each Root-Form Rule runs again, async rules included.
- **With `path`:** if `path` is an `ngModelGroup` or a `FormArray`, runs the validators of each control below it, deepest first. Then it runs `updateValueAndValidity({ emitEvent: true })` on that target, so its ancestors calculate their validity again up to the root. Use a field or group path (for example `'address'` or `'address.street'`) when one section needs validation, such as after a change of `[validationFocus]`. An unknown path logs `[NGX-003]` in development mode and does nothing.

`triggerFormValidation()` does not mark a control as touched and does not show errors. To show errors from code (for example, one button that submits several forms), call `markAllAsTouched()`. With the default `'on-blur-or-submit'` Display Mode, a submit through `(ngSubmit)` or `(submitSettled)` calls `markAllAsTouched()` for you.

## Related guides

- [ValidationConfig vs root-form](./VALIDATION-CONFIG-VS-ROOT-FORM.md)
- [Troubleshooting diagnostics](./TROUBLESHOOTING.md)

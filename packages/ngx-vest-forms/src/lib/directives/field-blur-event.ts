import type { NgForm } from '@angular/forms';
import { mergeValuesAndRawValues, setValueAtPath } from '../utils/form-utils';
import {
  readElementValueForBlur,
  resolveFieldFromBlur,
} from './field-path-resolver';
import type { NgxFieldBlurEvent } from './form-directive.types';

/**
 * @internal
 * The `fieldBlur` payload for a `focusout` whose target is a named control
 * of `ngForm`, or `null` when the target is not one.
 */
export function fieldBlurEvent<T>(
  ngForm: NgForm,
  target: EventTarget | null
): NgxFieldBlurEvent<T> | null {
  const resolved = resolveFieldFromBlur(ngForm, target);
  if (!resolved) {
    return null;
  }
  const { field, control, element } = resolved;

  // `control.value` is the value the model gets, parsed by the control's
  // value accessor. Only with `updateOn: 'submit'` is it stale at blur time;
  // then read the DOM element where its value can be trusted.
  const domValue =
    control.updateOn === 'submit'
      ? readElementValueForBlur(element)
      : undefined;
  const value = domValue !== undefined ? domValue : control.value;

  const formValue = mergeValuesAndRawValues<T>(ngForm.form);
  setValueAtPath(formValue as object, field, value);

  return {
    field,
    value,
    formValue,
    dirty: control.dirty,
    touched: control.touched,
    valid: control.valid,
    pending: control.pending,
  };
}

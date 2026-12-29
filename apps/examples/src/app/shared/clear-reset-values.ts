import { type AbstractControl, FormGroup } from '@angular/forms';

/**
 * Angular's reset writes `null` into every control, but a field that was never
 * filled in is absent from the Form Value. Call this after `resetForm()`, so
 * the next edit does not copy those nulls into a model whose Form Contract
 * does not accept them.
 */
export function clearResetValues(control: AbstractControl): void {
  if (control instanceof FormGroup) {
    Object.values(control.controls).forEach(clearResetValues);
  } else if (control.value === null) {
    control.setValue(undefined);
  }
}

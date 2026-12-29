import { Component, computed, signal, viewChild } from '@angular/core';
import type { NgxSubmitSettledEvent } from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { Card } from '../../ui/card/card.component';
import { ExampleLayout } from '../../ui/example-layout/example-layout.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import { signalFormsInteropContent } from './signal-forms-interop.content';
import { SignalFormsInteropFormBody } from './signal-forms-interop.form';
import type { SignalFormsInteropModel } from './signal-forms-interop.model';
import { signalFormsInteropSuite } from './signal-forms-interop.validations';

/**
 * Signal Forms interop demo: controls written for Angular Signal Forms
 * (`FormValueControl`, `FormCheckboxControl`) used with `[ngModel]` inside an
 * `ngxVestForm`, with no `ControlValueAccessor`. Public API only.
 */
@Component({
  selector: 'ngx-signal-forms-interop-page',
  imports: [
    Card,
    AlertPanel,
    FormStateCardComponent,
    ExampleLayout,
    SignalFormsInteropFormBody,
  ],
  templateUrl: './signal-forms-interop.page.html',
})
export class SignalFormsInteropPageComponent {
  protected readonly exampleContent = signalFormsInteropContent;
  protected readonly suite = signalFormsInteropSuite;

  protected readonly formValue = signal<SignalFormsInteropModel>({});
  protected readonly submittedValue = signal<SignalFormsInteropModel | null>(
    null
  );

  private readonly formBody = viewChild(SignalFormsInteropFormBody);

  protected readonly feedback = computed(() => this.formBody()?.feedback);

  protected onSubmit(
    event: NgxSubmitSettledEvent<SignalFormsInteropModel>
  ): void {
    // On an invalid submit the directive focuses the first invalid control,
    // which here is the stepper's inner input or the switch button.
    this.submittedValue.set(event.valid ? structuredClone(event.value) : null);
  }

  protected reset(): void {
    this.submittedValue.set(null);
    this.formBody()?.resetFormState({});
    this.formValue.set({});
  }
}

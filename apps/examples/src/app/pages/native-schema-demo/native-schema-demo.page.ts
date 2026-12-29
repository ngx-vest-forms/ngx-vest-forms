import { Component, signal, viewChild } from '@angular/core';
import type { NgxSubmitSettledEvent } from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { ExampleLayout } from '../../ui/example-layout/example-layout.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import { nativeSchemaContent } from './native-schema-demo.content';
import { NativeSchemaDemoFormBody } from './native-schema-demo.form';
import type { NativeSchemaDemoModel } from './native-schema-demo.model';
import { nativeSchemaDemoSuite } from './native-schema-demo.validations';

@Component({
  selector: 'ngx-native-schema-demo-page',
  imports: [
    AlertPanel,
    ExampleLayout,
    FormStateCardComponent,
    NativeSchemaDemoFormBody,
  ],
  templateUrl: './native-schema-demo.page.html',
})
export class NativeSchemaDemoPageComponent {
  protected readonly formValue = signal<NativeSchemaDemoModel>({});

  protected readonly suite = nativeSchemaDemoSuite;

  protected readonly exampleContent = nativeSchemaContent;

  protected readonly outcome = signal<'success' | 'invalid' | null>(null);

  private readonly formBody = viewChild(NativeSchemaDemoFormBody);

  protected onFormValueChange(value: NativeSchemaDemoModel): void {
    this.formValue.set(value);
    // The outcome describes the value that was submitted; an edit makes it stale.
    this.outcome.set(null);
  }

  protected onSubmit(
    event: NgxSubmitSettledEvent<NativeSchemaDemoModel>
  ): void {
    this.outcome.set(event.valid ? 'success' : 'invalid');
  }

  protected reset(): void {
    this.outcome.set(null);
    this.formBody()?.resetFormState({});
    this.formValue.set({});
  }
}

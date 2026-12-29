import { Component, signal, viewChild } from '@angular/core';
import type { NgxSubmitSettledEvent } from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { ExampleLayout } from '../../ui/example-layout/example-layout.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import { zodSchemaContent } from './zod-schema-demo.content';
import { ZodSchemaDemoFormBody } from './zod-schema-demo.form';
import type { ZodSchemaDemoModel } from './zod-schema-demo.model';
import { zodSchemaDemoSuite } from './zod-schema-demo.validations';

@Component({
  selector: 'ngx-zod-schema-demo-page',
  imports: [
    AlertPanel,
    ExampleLayout,
    FormStateCardComponent,
    ZodSchemaDemoFormBody,
  ],
  templateUrl: './zod-schema-demo.page.html',
})
export class ZodSchemaDemoPageComponent {
  protected readonly formValue = signal<ZodSchemaDemoModel>({});

  protected readonly suite = zodSchemaDemoSuite;

  protected readonly exampleContent = zodSchemaContent;

  protected readonly outcome = signal<'success' | 'invalid' | null>(null);

  private readonly formBody = viewChild(ZodSchemaDemoFormBody);

  protected onFormValueChange(value: ZodSchemaDemoModel): void {
    this.formValue.set(value);
    // The outcome describes the value that was submitted; an edit makes it stale.
    this.outcome.set(null);
  }

  protected onSubmit(event: NgxSubmitSettledEvent<ZodSchemaDemoModel>): void {
    this.outcome.set(event.valid ? 'success' : 'invalid');
  }

  protected reset(): void {
    this.outcome.set(null);
    this.formBody()?.resetFormState({});
    this.formValue.set({});
  }
}

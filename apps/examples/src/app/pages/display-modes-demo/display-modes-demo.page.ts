import { Component, signal, viewChild } from '@angular/core';
import type {
  NgxErrorDisplayMode,
  NgxSubmitSettledEvent,
  NgxWarningDisplayMode,
} from 'ngx-vest-forms';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { ExampleLayout } from '../../ui/example-layout/example-layout.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import { displayModesContent } from './display-modes-demo.content';
import { DisplayModesDemoFormBody } from './display-modes-demo.form';
import type { DisplayModesDemoModel } from './display-modes-demo.model';
import { displayModesDemoSuite } from './display-modes-demo.validations';

@Component({
  selector: 'ngx-display-modes-demo-page',
  imports: [
    AlertPanel,
    ExampleLayout,
    FormStateCardComponent,
    DisplayModesDemoFormBody,
  ],
  templateUrl: './display-modes-demo.page.html',
})
export class DisplayModesDemoPageComponent {
  protected readonly exampleContent = displayModesContent;

  protected readonly formValue = signal<DisplayModesDemoModel>({});

  protected readonly suite = displayModesDemoSuite;

  protected readonly outcome = signal<'success' | 'invalid' | null>(null);

  // `Record` makes the compiler report a mode that has no description.
  protected readonly errorModeDescriptions: Record<
    NgxErrorDisplayMode,
    string
  > = {
    'on-blur-or-submit':
      'Default. The error shows after you leave the field or submit.',
    'on-submit': 'The error shows only after you submit.',
    'on-dirty':
      'The error shows while you type, or after you leave the field or submit.',
    always: 'The error shows at once, before you touch the field.',
  };
  protected readonly warningModeDescriptions: Record<
    NgxWarningDisplayMode,
    string
  > = {
    'on-validated-or-touch':
      'Default. The warning shows once validation has finished, or after you leave the field or submit.',
    'on-touch': 'The warning shows after you leave the field or submit.',
    'on-dirty':
      'The warning shows while you type, or after you leave the field or submit.',
    always: 'The warning shows at once, before you touch the field.',
  };
  protected readonly errorModes = Object.keys(this.errorModeDescriptions);
  protected readonly warningModes = Object.keys(this.warningModeDescriptions);

  protected readonly errorMode =
    signal<NgxErrorDisplayMode>('on-blur-or-submit');
  protected readonly warningMode = signal<NgxWarningDisplayMode>(
    'on-validated-or-touch'
  );

  private readonly formBody = viewChild(DisplayModesDemoFormBody);

  // The options are the keys of the records above, so the select only gives
  // back a known mode.
  protected onErrorModeChange(mode: string): void {
    this.errorMode.set(mode as NgxErrorDisplayMode);
    this.reset();
  }

  protected onWarningModeChange(mode: string): void {
    this.warningMode.set(mode as NgxWarningDisplayMode);
    this.reset();
  }

  protected onFormValueChange(value: DisplayModesDemoModel): void {
    this.formValue.set(value);
    // The outcome describes the value that was submitted; an edit makes it stale.
    this.outcome.set(null);
  }

  protected onSubmit(
    event: NgxSubmitSettledEvent<DisplayModesDemoModel>
  ): void {
    this.outcome.set(event.valid ? 'success' : 'invalid');
  }

  protected reset(): void {
    this.outcome.set(null);
    this.formBody()?.resetFormState({});
    this.formValue.set({});
  }
}

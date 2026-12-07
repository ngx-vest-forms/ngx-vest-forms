import { Component, signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { NgxVestForms } from '../exports';
import { type FormModel, formValidationSuite, selectors } from './simple-form';

@Component({
  template: `
    <form
      class="p-4"
      ngxVestForm
      [formValue]="formValue()"
      [validationConfig]="validationConfig"
      [suite]="suite"
      (formValueChange)="setFormValue($event)"
    >
      <div
        class="sm:col-span-2"
        ngxControlWrapper
        data-testid="ngx-control-wrapper__passwords"
        ngModelGroup="passwords"
      >
        <div class="grid gap-4 sm:grid-cols-2 sm:gap-6">
          <div
            class="w-full"
            ngxControlWrapper
            data-testid="ngx-control-wrapper__password"
          >
            <label>
              <span>Password</span>
              <input
                placeholder="Type password"
                type="password"
                data-testid="input__password"
                [ngModel]="formValue().passwords?.password"
                name="password"
              />
            </label>
          </div>
          <div
            class="w-full"
            ngxControlWrapper
            data-testid="ngx-control-wrapper__confirm-password"
          >
            <label>
              <span>Confirm</span>
              <input
                placeholder="Confirm password"
                type="password"
                data-testid="input__confirm-password"
                [ngModel]="formValue().passwords?.confirmPassword"
                name="confirmPassword"
              />
            </label>
          </div>
        </div>
      </div>
      <button
        data-testid="btn__toggle-validation-config"
        (click)="toggle()"
        type="button"
      >
        Toggle validation config
      </button>
    </form>
  `,
  imports: [NgxVestForms],
})
class ValidationConfigStoryTestComponent {
  protected readonly formValue = signal<FormModel>({});
  protected readonly suite = formValidationSuite;

  protected validationConfig: Record<string, string[]> = {
    'passwords.password': ['passwords.confirmPassword'],
  };

  protected toggle(): void {
    this.validationConfig = this.validationConfig['passwords.password']
      ? {}
      : {
          'passwords.password': ['passwords.confirmPassword'],
        };
  }

  protected setFormValue(value: FormModel): void {
    this.formValue.set(value);
  }
}

describe('simple-form-with-validation-config stories', () => {
  beforeEach(() => {
    formValidationSuite.reset?.();
  });

  it('updates cross-field revalidation when the component swaps validationConfig references', async () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const { fixture } = await render(ValidationConfigStoryTestComponent);
    await vi.advanceTimersByTimeAsync(0);

    const elements = {
      passwordInput: screen.getByTestId(
        selectors.inputPassword
      ) as HTMLInputElement,
      confirmPasswordInput: screen.getByTestId(
        selectors.inputConfirmPassword
      ) as HTMLInputElement,
      confirmPasswordWrapper: screen.getByTestId(
        selectors.ngxControlWrapperConfirmPassword
      ),
      toggleButton: screen.getByTestId(selectors.btnToggleValidationConfig),
    };

    await user.click(elements.confirmPasswordInput);
    await user.tab();
    await vi.advanceTimersByTimeAsync(0);

    await user.click(elements.toggleButton);
    await vi.advanceTimersByTimeAsync(0);
    await user.clear(elements.passwordInput);
    await user.type(elements.passwordInput, 'f');

    // Past the validation-config debounce: confirm error must stay absent while disabled.
    await vi.advanceTimersByTimeAsync(150);
    fixture.detectChanges();
    expect(elements.passwordInput.classList.contains('ng-valid')).toBe(true);
    expect(elements.confirmPasswordWrapper).not.toHaveTextContent(
      'Confirm password is required'
    );

    await user.click(elements.toggleButton);
    await vi.advanceTimersByTimeAsync(0);
    await user.clear(elements.passwordInput);
    await user.type(elements.passwordInput, 'fg');

    await vi.advanceTimersByTimeAsync(150);
    fixture.detectChanges();
    expect(elements.confirmPasswordWrapper).toHaveTextContent(
      'Confirm password is required'
    );
  });
});

import { Component, signal, viewChild } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { create, enforce, test as vestTest } from 'vest';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { NgxVestForms } from '../exports';
import type { FormDirective } from './form.directive';

describe('FormModelDirective', () => {
  @Component({
    template: `
      <form
        ngxVestForm
        [suite]="suite"
        [formValue]="model()"
        (formValueChange)="model.set($event)"
        #vestForm="ngxVestForm"
      >
        <input name="email" [ngModel]="model().email" placeholder="email" />
        <input
          name="password"
          [ngModel]="model().password"
          placeholder="password"
          type="password"
        />
        <button type="submit">Submit</button>
        <div data-testid="form-valid">{{ vestForm.formState().valid }}</div>
      </form>
    `,
    imports: [NgxVestForms],
  })
  class HostComponent {
    readonly vestForm =
      viewChild.required<FormDirective<{ email: string; password: string }>>(
        'vestForm'
      );
    model = signal<{ email: string; password: string }>({
      email: '',
      password: '',
    });
    suite = create((data: { email?: string; password?: string } = {}) => {
      vestTest('email', 'Email is required', () => {
        enforce(data.email).isNotEmpty();
      });
      vestTest('password', 'Password too short', () => {
        enforce(data.password).longerThanOrEquals(8);
      });
    });
  }

  /**
   * Renders `HostComponent` under fake timers. The Suite runs after a
   * `timer(0)` debounce, so tests advance the clock instead of waiting on
   * real time.
   */
  async function renderWithFakeTimers() {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const view = await render(HostComponent);
    const settle = async () => {
      await vi.advanceTimersByTimeAsync(500);
      await view.fixture.whenStable();
    };
    await settle();
    return { user, settle, form: view.fixture.componentInstance.vestForm() };
  }

  it('should validate field and return errors when invalid', async () => {
    const { user, settle, form } = await renderWithFakeTimers();
    const email = screen.getByPlaceholderText('email');
    const password = screen.getByPlaceholderText('password');

    await user.type(email, 'test@example.com');
    await user.type(password, 'short');
    await user.tab();
    await settle();

    expect(form.formState().valid).toBe(false);
    expect(form.formState().errors['password']).toEqual(['Password too short']);
    expect(form.formState().errors['email']).toBeUndefined();
  });

  it('should return no errors and a valid form when validation passes', async () => {
    const { user, settle, form } = await renderWithFakeTimers();
    const email = screen.getByPlaceholderText('email');
    const password = screen.getByPlaceholderText('password');

    // Precondition: the Suite rejects the empty initial values.
    expect(form.formState().valid).toBe(false);

    await user.type(email, 'test@example.com');
    await user.type(password, 'long-enough-password');
    await user.tab();
    await settle();

    expect(form.formState().valid).toBe(true);
    expect(form.formState().errors).toEqual({});
    expect(form.ngForm.form.get('email')?.errors).toBeNull();
    expect(form.ngForm.form.get('password')?.errors).toBeNull();
  });

  it('should run the Suite for the field path taken from the ngModel name attribute (email)', async () => {
    const { user, settle, form } = await renderWithFakeTimers();
    const email = screen.getByPlaceholderText('email');
    const password = screen.getByPlaceholderText('password');

    // Make both fields valid first, then break only `email`.
    await user.type(email, 'a');
    await user.type(password, 'long-enough-password');
    await user.tab();
    await settle();
    expect(form.formState().errors).toEqual({});

    await user.clear(email);
    await user.tab();
    await settle();

    // The `email` test of the Suite reported under the Field Path `email`,
    // and the `password` control stayed clean.
    expect(form.formState().errors['email']).toEqual(['Email is required']);
    expect(form.formState().errors['password']).toBeUndefined();
    expect(form.ngForm.form.get('email')?.errors?.['errors']).toEqual([
      'Email is required',
    ]);
    expect(form.ngForm.form.get('password')?.errors).toBeNull();
  });

  it('should hydrate initial value with recommended [ngModel] binding', async () => {
    @Component({
      template: `
        <form
          ngxVestForm
          [suite]="suite"
          [(formValue)]="model"
          #vestForm="ngxVestForm"
        >
          <input name="email" [ngModel]="model().email" placeholder="email" />
        </form>
      `,
      imports: [NgxVestForms],
    })
    class PrepopulatedHost {
      model = signal<{ email: string }>({ email: 'preset@example.com' });
      suite = create((data: { email?: string } = {}) => {
        vestTest('email', 'Email required', () => {
          enforce(data.email).isNotEmpty();
        });
      });
    }
    await render(PrepopulatedHost);
    const email = screen.getByPlaceholderText('email') as HTMLInputElement;
    expect(email.value).toBe('preset@example.com');
  });

  it('should not warn for standalone helper inputs inside an ngxVestForm', async () => {
    const consoleWarnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {});

    @Component({
      template: `
        <form
          ngxVestForm
          [suite]="suite"
          [formValue]="model()"
          (formValueChange)="model.set($event)"
        >
          <input name="email" [ngModel]="model().email" placeholder="email" />
          <input
            [ngModel]="helperValue()"
            [ngModelOptions]="{ standalone: true }"
            (ngModelChange)="helperValue.set($event)"
            placeholder="helper"
          />
        </form>
      `,
      imports: [NgxVestForms],
    })
    class StandaloneHelperHostComponent {
      model = signal<{ email: string }>({ email: '' });
      helperValue = signal('');
      suite = create((data: { email?: string } = {}) => {
        vestTest('email', 'Email is required', () => {
          enforce(data.email).isNotEmpty();
        });
      });
    }

    await render(StandaloneHelperHostComponent);

    expect(consoleWarnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining('Could not resolve control path')
    );

    consoleWarnSpy.mockRestore();
  });
});

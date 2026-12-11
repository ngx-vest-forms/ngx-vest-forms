import { Component, signal, viewChild } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { create, enforce, test as vestTest } from 'vest';
import { describe, expect, it } from 'vitest';
import { NgxVestForms } from '../exports';
import type { FormDirective, NgxSubmitSettledEvent } from './form.directive';

type Model = { username?: string; email?: string };

/**
 * A submit that starts while the async check of the last edit is pending
 * makes Vest runs overlap. After an overlap, Vest reports the suite as
 * invalid although no test fails (ealush/vest#1375). The form takes its
 * validity from Angular and from the errors of each field, so it must still
 * settle as valid.
 */
describe('FormDirective: a submit overtakes a pending async check', () => {
  it('settles as valid when every rule passes', async () => {
    const suite = create((model: Model = {}) => {
      vestTest('username', 'Username is required', () => {
        enforce(model.username).isNotBlank();
      });
      vestTest('username', 'Username is taken', async () => {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 80);
        });
        enforce(model.username).notEquals('taken');
      });
      vestTest('email', 'Email is required', () => {
        enforce(model.email).isNotBlank();
      });
    });

    @Component({
      template: `
        <form
          ngxVestForm
          [suite]="suite"
          [formValue]="formValue()"
          (formValueChange)="formValue.set($event)"
          (submitSettled)="settled.set($event)"
          #vest="ngxVestForm"
        >
          <label for="username">Username</label>
          <input
            id="username"
            name="username"
            [ngModel]="formValue().username"
          />
          <label for="email">Email</label>
          <input id="email" name="email" [ngModel]="formValue().email" />
          <button type="submit">Save</button>
        </form>
      `,
      imports: [NgxVestForms],
    })
    class Host {
      readonly suite = suite;
      readonly formValue = signal<Model>({});
      readonly settled = signal<NgxSubmitSettledEvent<Model> | null>(null);
      readonly vestForm = viewChild.required<FormDirective<Model>>('vest');
    }

    const { fixture } = await render(Host);
    const host = fixture.componentInstance;
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Email'), 'a@b.co');
    await user.type(screen.getByLabelText('Username'), 'free');
    expect(host.vestForm().pending()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(
      () => {
        expect(host.settled()).not.toBeNull();
      },
      { timeout: 3000 }
    );
    expect(host.settled()?.valid).toBe(true);
    expect(host.settled()?.errors).toEqual({});
    expect(host.vestForm().formState().valid).toBe(true);
  });
});

import { Component, signal, viewChild } from '@angular/core';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { create, enforce, test as vestTest } from 'vest';
import { describe, expect, it } from 'vitest';
import { NgxVestForms } from '../exports';
import type { FormDirective, NgxSubmitSettledEvent } from './form.directive';

type Model = { username?: string; email?: string };

/**
 * Each edit of a field starts a Vest run. Two edits while the field's async
 * check is pending make the runs overlap. The form takes its validity from
 * Angular and from the errors of each field, not from the suite's
 * `isValid()`, so a submit settles as valid. The peer range still admits
 * vestjs-runtime 2.0.18, where `isValid()` is false after an overlap although
 * no test fails (ealush/vest#1375).
 *
 * A submit starts no Vest run here (no Root-Form Rule, no Validation Config);
 * it waits for the pending check to settle.
 */
describe('FormDirective: overlapping runs of a pending async check', () => {
  it('settles a submit as valid when every rule passes', async () => {
    let releaseCheck!: () => void;
    const checkGate = new Promise<void>((resolve) => {
      releaseCheck = resolve;
    });
    let checksStarted = 0;

    const suite = create((model: Model = {}) => {
      vestTest('username', 'Username is required', () => {
        enforce(model.username).isNotBlank();
      });
      vestTest('username', 'Username is taken', async () => {
        checksStarted += 1;
        await checkGate;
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
    // The gate is still closed, so each edit's check is still pending.
    await waitFor(() => {
      expect(checksStarted).toBeGreaterThanOrEqual(2);
    });
    expect(host.vestForm().pending()).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(host.settled()).toBeNull();
    releaseCheck();

    await waitFor(() => {
      expect(host.settled()).not.toBeNull();
    });
    expect(host.settled()?.valid).toBe(true);
    expect(host.settled()?.errors).toEqual({});
    expect(host.vestForm().formState().valid).toBe(true);
  });
});

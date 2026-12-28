import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ValidationConfigDemoPageComponent } from './validation-config-demo.page';
import { validationDemoSuite } from './validation-demo.validations';

const setup = async () => {
  validationDemoSuite.reset();
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(ValidationConfigDemoPageComponent);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;

  const click = (name: string) => {
    const button = [...root.querySelectorAll('button')].find(
      (element) => element.textContent.trim() === name
    );
    button!.click();
    return fixture.whenStable();
  };
  const fill = async (name: string, value: string) => {
    const control = root.querySelector<HTMLInputElement | HTMLSelectElement>(
      `[name="${name}"]`
    )!;
    control.value = value;
    control.dispatchEvent(
      new Event(control.tagName === 'SELECT' ? 'change' : 'input')
    );
    await fixture.whenStable();
  };
  const fillValid = async () => {
    await fill('password', 'long-enough-password');
    await fill('confirmPassword', 'long-enough-password');
    await fill('country', 'NL');
    await fill('state', 'Utrecht');
    await fill('zipCode', '3511 AA');
    await fill('startDate', '2026-03-10');
    await fill('endDate', '2026-03-11');
  };
  const status = () =>
    [...root.querySelectorAll('[role="status"]')].find((element) =>
      element.textContent.includes('Form submitted')
    );
  return { click, fill, fillValid, status };
};

describe('Validation Config demo page: submit feedback', () => {
  it('announces a valid submit and clears the message on reset', async () => {
    const { click, fillValid, status } = await setup();

    await fillValid();
    expect(status()).toBeUndefined();
    await click('Submit Form');
    await vi.waitFor(() => {
      expect(status()).toBeDefined();
    });

    await click('Reset Form');
    expect(status()).toBeUndefined();
  });

  it('changes the message on each valid submit, so it is announced again', async () => {
    const { click, fillValid, status } = await setup();

    await fillValid();
    await click('Submit Form');
    await vi.waitFor(() => {
      expect(status()?.textContent).toContain('Valid submits: 1.');
    });

    await click('Submit Form');
    await vi.waitFor(() => {
      expect(status()?.textContent).toContain('Valid submits: 2.');
    });
  });

  it('clears the message when a later submit fails', async () => {
    const { click, fill, fillValid, status } = await setup();

    await fillValid();
    await click('Submit Form');
    await vi.waitFor(() => {
      expect(status()).toBeDefined();
    });

    await fill('endDate', '2026-03-01');
    await click('Submit Form');
    await vi.waitFor(() => {
      expect(status()).toBeUndefined();
    });
  });
});

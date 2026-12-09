import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgxVestForms, ROOT_FORM } from 'ngx-vest-forms';
import { create, enforce, test } from 'vest';

type NamesForm = {
  names?: {
    firstName?: string;
    lastName?: string;
  };
};

// Only the Root-Form Rule can fail here: the field has no rule of its own.
const rootOnlySuite = create((model: NamesForm = {}) => {
  test(ROOT_FORM, 'Enter a first name or a last name', () => {
    enforce(model.names?.firstName ?? model.names?.lastName).isNotBlank();
  });
});

@Component({
  imports: [NgxVestForms],
  template: `
    <form
      ngxVestForm
      ngxValidateRootForm
      [formValue]="formValue()"
      [suite]="suite"
      (formValueChange)="formValue.set($event)"
      (validChange)="formValid.set($event)"
      (errorsChange)="rootErrors.set($event[rootKey] ?? [])"
    >
      <div ngModelGroup="names">
        <label for="firstName">First name</label>
        <input
          id="firstName"
          type="text"
          name="firstName"
          [ngModel]="formValue().names?.firstName"
        />
      </div>
      <button type="submit">Submit</button>
      <p data-testid="valid">Valid: {{ formValid() }}</p>
      <p data-testid="root-errors">{{ rootErrors().join('|') }}</p>
    </form>
  `,
})
class RootRuleConsumerComponent {
  protected readonly suite = rootOnlySuite;
  protected readonly rootKey = ROOT_FORM;
  protected readonly formValue = signal<NamesForm>({ names: {} });
  protected readonly formValid = signal(true);
  protected readonly rootErrors = signal<readonly string[]>([]);
}

describe('validateRootForm integration: a Root-Form Rule alone', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    rootOnlySuite.reset();
  });

  it('makes the form invalid on submit when only the Root-Form Rule fails, and valid once it passes', async () => {
    await TestBed.configureTestingModule({
      imports: [RootRuleConsumerComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(RootRuleConsumerComponent);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const text = (testId: string) =>
      host.querySelector(`[data-testid="${testId}"]`)?.textContent;
    const firstName = host.querySelector('#firstName') as HTMLInputElement;
    const submit = host.querySelector(
      'button[type="submit"]'
    ) as HTMLButtonElement;

    // Submit mode is the default: the Root-Form Rule has not run yet.
    expect(text('root-errors')).toBe('');

    submit.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(text('root-errors')).toBe('Enter a first name or a last name');
      expect(text('valid')).toContain('Valid: false');
    });

    firstName.value = 'Ada';
    firstName.dispatchEvent(new Event('input'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(text('root-errors')).toBe('');
      expect(text('valid')).toContain('Valid: true');
    });
  });
});

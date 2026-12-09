import { ApplicationRef, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgxVestForms, provideFormContract, ROOT_FORM } from 'ngx-vest-forms';
import { create, enforce, test } from 'vest';

type GeneralInfoForm = {
  generalInfo?: {
    firstName?: string;
    lastName?: string;
  };
};

const issueThirteenSuite = create((model: GeneralInfoForm = {}) => {
  test('generalInfo.firstName', 'First name is required', () => {
    enforce(model.generalInfo?.firstName).isNotBlank();
  });

  test(ROOT_FORM, 'General info must be complete', () => {
    enforce(model.generalInfo?.firstName).isNotBlank();
  });
});

@Component({
  imports: [NgxVestForms],
  providers: [
    provideFormContract({
      generalInfo: {
        firstName: '',
        lastName: '',
      },
    }),
  ],
  template: `
    <form
      ngxVestForm
      ngxValidateRootForm
      [formValue]="formValue()"
      [suite]="suite"
      (formValueChange)="formValue.set($event)"
      (validChange)="formValid.set($event)"
      (ngSubmit)="onSubmit()"
    >
      <div ngModelGroup="generalInfo">
        <div ngxControlWrapper>
          <label for="firstName">First name</label>
          <input
            id="firstName"
            class="input input-bordered input-primary"
            type="text"
            name="firstName"
            [ngModel]="formValue().generalInfo?.firstName"
          />
        </div>
      </div>
      <p>Valid: {{ formValid() }}</p>
    </form>
  `,
})
class PackageConsumerComponent {
  protected readonly suite = issueThirteenSuite;
  protected readonly formValue = signal<GeneralInfoForm>({ generalInfo: {} });
  protected readonly formValid = signal(false);

  protected onSubmit(): void {
    // no-op
  }
}

// Only the Root-Form Rule can fail here: the fields have no rule of their own.
const rootOnlySuite = create((model: GeneralInfoForm = {}) => {
  test(ROOT_FORM, 'Enter a first name or a last name', () => {
    enforce(
      model.generalInfo?.firstName ?? model.generalInfo?.lastName
    ).isNotBlank();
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
      <div ngModelGroup="generalInfo">
        <label for="rootOnlyFirstName">First name</label>
        <input
          id="rootOnlyFirstName"
          type="text"
          name="firstName"
          [ngModel]="formValue().generalInfo?.firstName"
        />
      </div>
      <button type="submit">Submit</button>
      <p data-testid="valid">Valid: {{ formValid() }}</p>
      <p data-testid="root-errors">{{ rootErrors().join('|') }}</p>
    </form>
  `,
})
class RootOnlyConsumerComponent {
  protected readonly suite = rootOnlySuite;
  protected readonly rootKey = ROOT_FORM;
  protected readonly formValue = signal<GeneralInfoForm>({ generalInfo: {} });
  protected readonly formValid = signal(true);
  protected readonly rootErrors = signal<readonly string[]>([]);
}

describe('validateRootForm integration', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    issueThirteenSuite.reset();
    rootOnlySuite.reset();
  });

  it('makes the form invalid on submit when only the Root-Form Rule fails, and valid once it passes', async () => {
    await TestBed.configureTestingModule({
      imports: [RootOnlyConsumerComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(RootOnlyConsumerComponent);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();

    const host = fixture.nativeElement as HTMLElement;
    const text = (testId: string) =>
      host.querySelector(`[data-testid="${testId}"]`)?.textContent;

    // Submit mode is the default: the Root-Form Rule has not run yet.
    expect(text('root-errors')).toBe('');

    host.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(text('root-errors')).toBe('Enter a first name or a last name');
      expect(text('valid')).toContain('Valid: false');
    });

    const firstName =
      host.querySelector<HTMLInputElement>('#rootOnlyFirstName');
    expect(firstName).not.toBeNull();
    firstName!.value = 'Ada';
    firstName!.dispatchEvent(new Event('input'));
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(text('root-errors')).toBe('');
      expect(text('valid')).toContain('Valid: true');
    });
  });

  it('wires the public-API directives so the form turns valid once the Suite passes', async () => {
    await TestBed.configureTestingModule({
      imports: [PackageConsumerComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(PackageConsumerComponent);
    fixture.detectChanges();
    await TestBed.inject(ApplicationRef).whenStable();

    const validText = () =>
      (fixture.nativeElement as HTMLElement).querySelector('p')?.textContent;
    const firstName = (fixture.nativeElement as HTMLElement).querySelector(
      '#firstName'
    ) as HTMLInputElement;

    // The Suite rejects the empty first name; a valid one makes the form valid.
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(validText()).toContain('Valid: false');
    });

    firstName.value = 'Ada';
    firstName.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(validText()).toContain('Valid: true');
    });
  });
});

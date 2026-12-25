import { JsonPipe } from '@angular/common';
import {
  ApplicationRef,
  Component,
  ErrorHandler,
  signal,
  viewChild,
  ViewChild,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NgForm } from '@angular/forms';
import { render, screen, waitFor } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { filter, firstValueFrom, from } from 'rxjs';
import { create, enforce, test, warn } from 'vest';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';
import { ROOT_FORM } from '../constants';
import { NgxVestForms } from '../exports';
import { getAllFormErrors } from '../utils/form-utils';
import type { NgxVestSuite } from '../utils/validation-suite';
import { FormDirective } from './form.directive';
import { ValidateRootFormDirective } from './validate-root-form.directive';

/**
 * Test validation suite for root form validation tests
 */
const createTestValidationSuite = create(
  (data: Record<string, unknown> = {}) => {
    test('password', 'Password is required', () => {
      enforce(String(data['password'] ?? '')).isNotBlank();
    });

    test('password', 'Password must be at least 8 characters', () => {
      enforce(String(data['password'] ?? '')).longerThanOrEquals(8);
    });

    test('confirmPassword', 'Confirm password is required', () => {
      enforce(String(data['confirmPassword'] ?? '')).isNotBlank();
    });

    test(ROOT_FORM, 'Passwords must match', () => {
      if (data['password'] && data['confirmPassword']) {
        enforce(data['confirmPassword']).equals(data['password']);
      }
    });
  }
);

/**
 * Test validation suite with multiple ROOT_FORM tests (like Brecht example)
 */
const createMultiRootFormValidationSuite = create(
  (data: Record<string, unknown> = {}) => {
    test('firstName', 'First name is required', () => {
      enforce(String(data['firstName'] ?? '')).isNotBlank();
    });

    test('lastName', 'Last name is required', () => {
      enforce(String(data['lastName'] ?? '')).isNotBlank();
    });

    test('age', 'Age is required', () => {
      enforce(String(data['age'] ?? '')).isNotBlank();
    });

    // Cross-field validation (like "Brecht is not 30 anymore")
    test(ROOT_FORM, 'Brecht is not 30 anymore', () => {
      enforce(
        data['firstName'] === 'Brecht' &&
          data['lastName'] === 'Billiet' &&
          data['age'] === 30
      ).isFalsy();
    });

    // Another root form test
    test(ROOT_FORM, 'Age must be numeric', () => {
      if (data['age']) {
        enforce(Number(data['age'])).greaterThan(0);
      }
    });
  }
);

/**
 * Same password rule as above, but the ROOT_FORM test is async, so the
 * submit pass stays PENDING until it settles.
 */
const createAsyncRootFormSuite = create(
  (data: Record<string, unknown> = {}) => {
    test(ROOT_FORM, 'Passwords must match', async () => {
      await Promise.resolve();
      enforce(data['confirmPassword']).equals(data['password']);
    });
  }
);

const whenStable = () => TestBed.inject(ApplicationRef).whenStable();

describe('ValidateRootFormDirective', () => {
  // Vest 6 `create()` returns stateful suites — both module-level suites are
  // shared by every test via `class TestComponent { suite = ... }`. Reset
  // before AND after each test: a single afterEach has been observed to be
  // insufficient on slower CI runners where the next test sometimes starts
  // before the previous reset has settled.
  beforeEach(() => {
    createTestValidationSuite.reset();
    createMultiRootFormValidationSuite.reset();
    createAsyncRootFormSuite.reset();
  });
  afterEach(() => {
    createTestValidationSuite.reset();
    createMultiRootFormValidationSuite.reset();
    createAsyncRootFormSuite.reset();
  });

  describe('integration with getAllFormErrors', () => {
    it('should expose ROOT_FORM errors via getAllFormErrors after submit', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
            #ngForm="ngForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;

        @ViewChild('ngForm', { static: false }) ngForm!: NgForm;
      }

      const fixture = await render(TestComponent);
      const component = fixture.fixture.componentInstance;

      // No error before submit
      expect(screen.queryByTestId('root-error')).toBeNull();

      // Submit form
      await userEvent.click(screen.getByTestId('submit'));

      // Wait for async validation to complete
      await waitFor(
        () => {
          const allErrors = getAllFormErrors(component.ngForm.control);
          expect(allErrors.errors[ROOT_FORM]).toBeDefined();
          expect(allErrors.errors[ROOT_FORM]).toContain('Passwords must match');
        },
        { timeout: 5000 }
      );

      // Error should appear in UI
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).toBeInTheDocument();
        },
        { timeout: 5000 }
      );
    });

    it('should handle multiple ROOT_FORM errors (Brecht scenario)', async () => {
      @Component({
        imports: [NgxVestForms, JsonPipe],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
            #ngForm="ngForm"
          >
            <input
              name="firstName"
              [ngModel]="model().firstName"
              data-testid="firstName"
            />
            <input
              name="lastName"
              [ngModel]="model().lastName"
              data-testid="lastName"
            />
            <input
              name="age"
              type="number"
              [ngModel]="model().age"
              data-testid="age"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">
                {{ errors()[ROOT_FORM] | json }}
              </div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          firstName: 'Brecht',
          lastName: 'Billiet',
          age: 30,
        });
        errors = signal<Record<string, string[]>>({});
        suite = createMultiRootFormValidationSuite;

        @ViewChild('ngForm', { static: false }) ngForm!: NgForm;
      }

      const fixture = await render(TestComponent);
      const component = fixture.fixture.componentInstance;

      // Submit form
      await userEvent.click(screen.getByTestId('submit'));

      // Wait for async validation to complete
      await waitFor(
        () => {
          const allErrors = getAllFormErrors(component.ngForm.control);
          expect(allErrors.errors[ROOT_FORM]).toBeDefined();
          expect(allErrors.errors[ROOT_FORM]).toContain(
            'Brecht is not 30 anymore'
          );
        },
        { timeout: 5000 }
      );

      // Error should appear in UI
      await waitFor(
        () => {
          const errorDiv = screen.queryByTestId('root-error');
          expect(errorDiv).toBeInTheDocument();
          expect(errorDiv?.textContent).toContain('Brecht is not 30 anymore');
        },
        { timeout: 5000 }
      );
    });

    it('should clear ROOT_FORM errors when condition no longer applies', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
            #ngForm="ngForm"
          >
            <input
              name="firstName"
              [ngModel]="model().firstName"
              data-testid="firstName"
            />
            <input
              name="lastName"
              [ngModel]="model().lastName"
              data-testid="lastName"
            />
            <input
              name="age"
              type="number"
              [ngModel]="model().age"
              data-testid="age"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          firstName: 'Brecht',
          lastName: 'Billiet',
          age: 30,
        });
        errors = signal<Record<string, string[]>>({});
        suite = createMultiRootFormValidationSuite;

        @ViewChild('ngForm', { static: false }) ngForm!: NgForm;
      }

      const fixture = await render(TestComponent);
      const component = fixture.fixture.componentInstance;

      // Submit form to trigger validation
      await userEvent.click(screen.getByTestId('submit'));

      // Wait for error to appear
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).toBeInTheDocument();
        },
        { timeout: 5000 }
      );

      // Change age to 31 to fix the validation
      const ageInput = screen.getByTestId('age');
      await userEvent.clear(ageInput);
      await userEvent.type(ageInput, '31');

      // Wait for error to disappear
      await waitFor(
        () => {
          const allErrors = getAllFormErrors(component.ngForm.control);
          expect(allErrors.errors[ROOT_FORM]).toBeUndefined();
        },
        { timeout: 5000 }
      );

      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).not.toBeInTheDocument();
        },
        { timeout: 5000 }
      );
    });
  });

  describe('disabled by default', () => {
    it('should not validate when ngxValidateRootForm is false', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            [ngxValidateRootForm]="false"
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            #vest="ngxVestForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        // Mismatched passwords: with root validation on, ROOT_FORM would fail.
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        suite = createTestValidationSuite;
        @ViewChild('vest', { static: true }) vest!: FormDirective<
          Record<string, unknown>
        >;
      }

      const { fixture } = await render(TestComponent);
      await userEvent.click(screen.getByTestId('submit'));
      await whenStable();

      // The Suite never ran the ROOT_FORM test and the form has no ROOT_FORM error.
      expect(createTestValidationSuite.get().isTested(ROOT_FORM)).toBe(false);
      expect(
        getAllFormErrors(fixture.componentInstance.vest.ngForm.control).errors[
          ROOT_FORM
        ]
      ).toBeUndefined();
    });
  });

  describe('submit mode (default)', () => {
    it('should not validate before form submission', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);

      // No error should appear before submit
      expect(screen.queryByTestId('root-error')).toBeNull();
    });

    it('should validate on form submission', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);

      // No error before submit
      expect(screen.queryByTestId('root-error')).toBeNull();

      // Click submit button
      await userEvent.click(screen.getByTestId('submit'));

      // Error should appear after submit
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).toBeInTheDocument();
        },
        { timeout: 5000 }
      );
    });

    it.each([
      {
        kind: 'synchronous',
        suite: createTestValidationSuite,
        expectedInHandler: 'INVALID',
      },
      {
        kind: 'async',
        suite: createAsyncRootFormSuite,
        expectedInHandler: 'PENDING',
      },
    ])(
      'gives the consumer (ngSubmit) handler a current status for a $kind suite',
      async ({ suite, expectedInHandler }) => {
        @Component({
          imports: [NgxVestForms],
          template: `
            <form
              ngxVestForm
              ngxValidateRootForm
              [suite]="suite"
              [formValue]="model()"
              (formValueChange)="model.set($event)"
              (ngSubmit)="onSubmit()"
              #form="ngForm"
            >
              <input name="password" [ngModel]="model().password" />
              <input
                name="confirmPassword"
                [ngModel]="model().confirmPassword"
              />
              <button type="submit" data-testid="submit">Submit</button>
            </form>
          `,
        })
        class TestComponent {
          @ViewChild('form') form!: NgForm;
          model = signal<Record<string, unknown>>({
            password: 'password123',
            confirmPassword: 'mismatch',
          });
          suite = suite;
          statusInHandler: string | null = null;
          settledStatus: Promise<string> | null = null;

          onSubmit(): void {
            const control = this.form.control;
            this.statusInHandler = control.status;
            this.settledStatus = control.pending
              ? firstValueFrom(
                  control.statusChanges.pipe(
                    filter((status) => status !== 'PENDING')
                  )
                )
              : Promise.resolve(control.status);
          }
        }

        const { fixture } = await render(TestComponent);
        await whenStable();

        await userEvent.click(screen.getByTestId('submit'));

        const component = fixture.componentInstance;
        expect(component.statusInHandler).toBe(expectedInHandler);
        await expect(component.settledStatus).resolves.toBe('INVALID');
        expect(
          getAllFormErrors(component.form.control).errors[ROOT_FORM]
        ).toEqual(['Passwords must match']);
      }
    );

    it('keeps the ROOT_FORM error for the (ngSubmit) handler while a field is invalid', async () => {
      const suite = create((data: { name?: string; code?: string } = {}) => {
        test('name', 'Name is required', () => {
          enforce(data.name ?? '').isNotBlank();
        });
        test(ROOT_FORM, 'Code must be ok', () => {
          enforce(data.code).equals('ok');
        });
      });

      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (ngSubmit)="onSubmit()"
            #form="ngForm"
          >
            <input name="name" [ngModel]="model().name" />
            <label>Code <input name="code" [ngModel]="model().code" /></label>
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        @ViewChild('form') form!: NgForm;
        model = signal<{ name?: string; code?: string }>({});
        suite = suite;
        rootErrorsInHandler: string[] | undefined;

        onSubmit(): void {
          this.rootErrorsInHandler = getAllFormErrors(this.form.control).errors[
            ROOT_FORM
          ];
        }
      }

      const { fixture } = await render(TestComponent);
      await whenStable();
      const component = fixture.componentInstance;

      // The first submit turns submit-mode root validation on. Typing then
      // validates the root form, while `name` stays invalid.
      await userEvent.click(screen.getByTestId('submit'));
      await userEvent.type(screen.getByLabelText('Code'), 'no');
      await waitFor(() => {
        expect(
          getAllFormErrors(component.form.control).errors[ROOT_FORM]
        ).toEqual(['Code must be ok']);
      });

      await userEvent.click(screen.getByTestId('submit'));

      expect(component.rootErrorsInHandler).toEqual(['Code must be ok']);
    });

    it('should stop submit-mode root validation after the form is reset', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
            <button type="reset" data-testid="reset">Reset</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);
      await userEvent.click(screen.getByTestId('submit'));
      await waitFor(() => {
        expect(screen.queryByTestId('root-error')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByTestId('reset'));
      await waitFor(() => {
        expect(screen.queryByTestId('root-error')).toBeNull();
      });

      // Mismatching values after the reset must wait for the next submit.
      await userEvent.type(screen.getByTestId('password'), 'password123');
      await userEvent.type(screen.getByTestId('confirm-password'), 'other');
      await whenStable();
      expect(screen.queryByTestId('root-error')).toBeNull();

      await userEvent.click(screen.getByTestId('submit'));
      await waitFor(() => {
        expect(screen.queryByTestId('root-error')).toBeInTheDocument();
      });
    });

    it('should clear submit-mode ROOT_FORM errors on clearSubmittedState()', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input name="password" [ngModel]="model().password" />
            <input name="confirmPassword" [ngModel]="model().confirmPassword" />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
            <button
              type="button"
              data-testid="clear"
              (click)="vest.clearSubmittedState()"
            >
              Clear
            </button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);
      await userEvent.click(screen.getByTestId('submit'));
      await waitFor(() => {
        expect(screen.queryByTestId('root-error')).toBeInTheDocument();
      });

      // No model change: only the submitted state is cleared.
      await userEvent.click(screen.getByTestId('clear'));
      await waitFor(() => {
        expect(screen.queryByTestId('root-error')).toBeNull();
      });
    });

    it('should revalidate after submit when values change', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);

      // Submit to enable validation
      await userEvent.click(screen.getByTestId('submit'));

      // Wait for error
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).toBeInTheDocument();
        },
        { timeout: 5000 }
      );

      // Fix the mismatch
      const confirmInput = screen.getByTestId('confirm-password');
      await userEvent.clear(confirmInput);
      await userEvent.type(confirmInput, 'password123');

      // Error should disappear
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).not.toBeInTheDocument();
        },
        { timeout: 5000 }
      );
    });
  });

  describe('live mode', () => {
    it('should validate without submit in live mode', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [ngxValidateRootFormMode]="'live'"
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);

      // Error should appear immediately in live mode
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).toBeInTheDocument();
        },
        { timeout: 5000 }
      );
    });

    it('should revalidate immediately when values change in live mode', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [ngxValidateRootFormMode]="'live'"
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input
              name="password"
              [ngModel]="model().password"
              data-testid="password"
            />
            <input
              name="confirmPassword"
              [ngModel]="model().confirmPassword"
              data-testid="confirm-password"
            />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'mismatch',
        });
        errors = signal<Record<string, string[]>>({});
        suite = createTestValidationSuite;
      }

      await render(TestComponent);

      // Error should appear
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).toBeInTheDocument();
        },
        { timeout: 5000 }
      );

      // Fix the mismatch
      const confirmInput = screen.getByTestId('confirm-password');
      await userEvent.clear(confirmInput);
      await userEvent.type(confirmInput, 'password123');

      // Error should disappear
      await waitFor(
        () => {
          expect(screen.queryByTestId('root-error')).not.toBeInTheDocument();
        },
        { timeout: 5000 }
      );
    });
  });

  describe('input identity', () => {
    it('does not revalidate for a new validationOptions object with the same values', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [ngxValidateRootFormMode]="'live'"
            [suite]="suite"
            [formValue]="model"
            [validationOptions]="options()"
          >
            <input name="password" [ngModel]="model.password" />
          </form>
        `,
      })
      class TestComponent {
        @ViewChild(NgForm) ngForm!: NgForm;
        model = { password: 'password123' };
        options = signal({ debounceTime: 0 });
        suite = createTestValidationSuite;
      }

      const { fixture } = await render(TestComponent);
      await whenStable();
      await Promise.resolve();
      const spy = vi.spyOn(
        fixture.componentInstance.ngForm.control,
        'updateValueAndValidity'
      );

      fixture.componentInstance.options.set({ debounceTime: 0 });
      await whenStable();
      await Promise.resolve();
      expect(spy).not.toHaveBeenCalled();

      fixture.componentInstance.options.set({ debounceTime: 5 });
      await whenStable();
      await Promise.resolve();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('debouncing', () => {
    it('should respect debounceTime in validation options', async () => {
      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [ngxValidateRootFormMode]="'live'"
            [suite]="suite()"
            [formValue]="model()"
          >
            <input name="password" [ngModel]="model()?.password" />
          </form>
        `,
      })
      class TestDebounceHost {
        model = signal<Record<string, unknown> | null>({
          password: 'abc12345',
        });
        suite = signal<NgxVestSuite<Record<string, unknown>> | null>(null);

        @ViewChild(ValidateRootFormDirective, { static: true })
        rootValidator!: ValidateRootFormDirective<Record<string, unknown>>;
      }

      const errors: Record<string, string[]> = {
        [ROOT_FORM]: ['debounced root error'],
      };
      const syncResult = {
        isPending: () => false,
        isValid: () => false,
        hasErrors: () => true,
        hasWarnings: () => false,
        isTested: () => true,
        getErrors: (field?: string) =>
          field !== undefined ? (errors[field] ?? []) : errors,
        getWarnings: (field?: string) => (field !== undefined ? [] : {}),
      };

      const mockRun = vi.fn().mockReturnValue(syncResult);
      const suiteMock = {
        only: () => ({ run: mockRun }),
        run: mockRun,
        get: () => syncResult,
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };

      vi.useFakeTimers();
      onTestFinished(() => {
        vi.useRealTimers();
      });

      const { fixture } = await render(TestDebounceHost);
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(10);
      mockRun.mockClear();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 500,
      });

      let settled: unknown;
      const resultPromise = firstValueFrom(from(validator({} as never))).then(
        (res) => {
          settled = res;
          return res;
        }
      );

      await vi.advanceTimersByTimeAsync(499);
      expect(mockRun).not.toHaveBeenCalled();
      expect(settled).toBeUndefined();

      await vi.advanceTimersByTimeAsync(1);
      const result = await resultPromise;

      expect(mockRun).toHaveBeenCalled();
      expect(result).toEqual({ errors: ['debounced root error'] });
    });
  });

  describe('when the suite throws for the ROOT_FORM run', () => {
    it('blocks submit with a visible ROOT_FORM error and recovers once the suite stops throwing', async () => {
      const suiteError = new Error('model.address is undefined');
      let throwOnRoot = true;
      // Field runs use the real suite; only the ROOT_FORM run throws, so the
      // invalid state comes from the Root Form alone.
      const suite = {
        only: (match: string | string[]) =>
          match === ROOT_FORM && throwOnRoot
            ? {
                run: () => {
                  throw suiteError;
                },
              }
            : createTestValidationSuite.only(match),
        run: (model: Record<string, unknown>) =>
          createTestValidationSuite.run(model),
        get: () => createTestValidationSuite.get(),
      } as unknown as NgxVestSuite<Record<string, unknown>>;
      const handleError = vi.fn();

      @Component({
        imports: [NgxVestForms],
        template: `
          <form
            ngxVestForm
            ngxValidateRootForm
            [suite]="suite"
            [formValue]="model()"
            (formValueChange)="model.set($event)"
            (errorsChange)="errors.set($event)"
            #vest="ngxVestForm"
          >
            <input name="password" [ngModel]="model().password" />
            <input name="confirmPassword" [ngModel]="model().confirmPassword" />
            @if (errors()[ROOT_FORM]) {
              <div data-testid="root-error">{{ errors()[ROOT_FORM]![0] }}</div>
            }
            <span data-testid="valid">{{ vest.formState().valid }}</span>
            <button type="submit" data-testid="submit">Submit</button>
          </form>
        `,
      })
      class TestComponent {
        ROOT_FORM = ROOT_FORM;
        model = signal<Record<string, unknown>>({
          password: 'password123',
          confirmPassword: 'password123',
        });
        errors = signal<Record<string, string[]>>({});
        suite = suite;

        @ViewChild(NgForm, { static: true })
        ngForm!: NgForm;
      }

      const { fixture } = await render(TestComponent, {
        providers: [{ provide: ErrorHandler, useValue: { handleError } }],
      });
      const { ngForm } = fixture.componentInstance;

      await userEvent.click(screen.getByTestId('submit'));
      await whenStable();

      await waitFor(() => {
        expect(screen.getByTestId('root-error')).toHaveTextContent(
          'Validation failed'
        );
      });
      expect(ngForm.form.invalid).toBe(true);
      expect(getAllFormErrors(ngForm.form).errors).toEqual({
        [ROOT_FORM]: ['Validation failed'],
      });
      expect(handleError).toHaveBeenCalledTimes(1);
      expect(handleError).toHaveBeenCalledWith(suiteError);

      throwOnRoot = false;
      await userEvent.click(screen.getByTestId('submit'));
      await whenStable();

      await waitFor(() => {
        expect(screen.queryByTestId('root-error')).toBeNull();
      });
      expect(ngForm.form.valid).toBe(true);
      expect(screen.getByTestId('valid')).toHaveTextContent('true');
      expect(handleError).toHaveBeenCalledTimes(1);
    });
  });

  describe('createAsyncValidator completion handling', () => {
    @Component({
      imports: [NgxVestForms],
      template: `
        <form
          ngxVestForm
          ngxValidateRootForm
          [ngxValidateRootFormMode]="'live'"
          [suite]="suite()"
          [formValue]="model()"
        >
          <input name="password" [ngModel]="model()?.password" />
        </form>
      `,
    })
    class TestCreateAsyncValidatorHost {
      model = signal<Record<string, unknown> | null>({ password: 'abc12345' });
      suite = signal<NgxVestSuite<Record<string, unknown>> | null>(null);

      @ViewChild(ValidateRootFormDirective, { static: true })
      rootValidator!: ValidateRootFormDirective<Record<string, unknown>>;
    }

    it('returns ROOT_FORM errors immediately for non-pending suite results', async () => {
      const errors: Record<string, string[]> = {
        [ROOT_FORM]: ['sync root error'],
      };
      const syncResult = {
        isPending: () => false,
        isValid: () => false,
        hasErrors: () => true,
        hasWarnings: () => false,
        isTested: () => true,
        getErrors: (field?: string) =>
          field !== undefined ? (errors[field] ?? []) : errors,
        getWarnings: (field?: string) => (field !== undefined ? [] : {}),
      };

      const mockRun = vi.fn().mockReturnValue(syncResult);
      const suiteMock = {
        only: () => ({ run: mockRun }),
        run: mockRun,
        get: () => syncResult,
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };

      const { fixture } = await render(TestCreateAsyncValidatorHost);
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      await whenStable();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 0,
      });
      const result = await firstValueFrom(from(validator({} as never)));

      expect(mockRun).toHaveBeenCalled();
      expect(result).toEqual({ errors: ['sync root error'] });
    });

    it('awaits thenable suite results when pending and returns resolved ROOT_FORM errors', async () => {
      const errors: Record<string, string[]> = {
        [ROOT_FORM]: ['async root error'],
      };
      const finalResult = {
        isPending: () => false,
        isValid: () => false,
        hasErrors: () => true,
        hasWarnings: () => false,
        isTested: () => true,
        getErrors: (field?: string) =>
          field !== undefined ? (errors[field] ?? []) : errors,
        getWarnings: (field?: string) => (field !== undefined ? [] : {}),
      };

      const pendingResult = {
        ...finalResult,
        isPending: () => true,
        then: (onfulfilled?: ((value: unknown) => unknown) | null) => {
          const value = onfulfilled ? onfulfilled(finalResult) : finalResult;
          return Promise.resolve(value);
        },
      };

      const mockRun = vi.fn().mockReturnValue(pendingResult);
      const suiteMock = {
        only: () => ({ run: mockRun }),
        run: mockRun,
        get: () => finalResult,
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };

      const { fixture } = await render(TestCreateAsyncValidatorHost);
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      await whenStable();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 0,
      });
      const result = await firstValueFrom(from(validator({} as never)));

      expect(mockRun).toHaveBeenCalled();
      expect(result).toEqual({ errors: ['async root error'] });
    });

    // Regression for #3: a falsy (null/undefined) formValue must NOT suppress
    // root-form cross-field rules. These rules (e.g. "at least one contact
    // method required") are precisely the ones that must run when the model
    // is empty. The model is normalised to `{}` and the suite still runs.
    it('reports a throwing suite to ErrorHandler and fails closed', async () => {
      const suiteError = new Error('model.address is undefined');
      const throwingRun = vi.fn(() => {
        throw suiteError;
      });
      const suiteMock = {
        only: () => ({ run: throwingRun }),
        run: throwingRun,
        get: vi.fn(),
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };
      const handleError = vi.fn();

      const { fixture } = await render(TestCreateAsyncValidatorHost, {
        providers: [{ provide: ErrorHandler, useValue: { handleError } }],
      });
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      await whenStable();
      handleError.mockClear();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 0,
      });
      const result = await firstValueFrom(from(validator({} as never)));

      expect(result).toEqual({
        vestInternalError: 'Validation failed',
        errors: ['Validation failed'],
      });
      expect(handleError).toHaveBeenCalledWith(suiteError);
    });

    it('still fails closed when the ErrorHandler itself throws', async () => {
      const throwingRun = vi.fn(() => {
        throw new Error('suite failed');
      });
      const suiteMock = {
        only: () => ({ run: throwingRun }),
        run: throwingRun,
        get: vi.fn(),
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };
      const handleError = vi.fn(() => {
        throw new Error('handler rethrows');
      });

      const { fixture } = await render(TestCreateAsyncValidatorHost, {
        providers: [{ provide: ErrorHandler, useValue: { handleError } }],
      });
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      await whenStable();
      handleError.mockClear();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 0,
      });
      const result = await firstValueFrom(from(validator({} as never)));

      expect(result).toEqual({
        vestInternalError: 'Validation failed',
        errors: ['Validation failed'],
      });
      expect(handleError).toHaveBeenCalled();
    });

    it('passes class instances and function-holding values to the suite without cloning them', async () => {
      class Money {
        readonly cents: number;
        constructor(cents: number) {
          this.cents = cents;
        }
        format = () => `${this.cents / 100}`;
      }
      const amount = new Money(1250);
      const okResult = {
        isPending: () => false,
        isValid: () => true,
        hasErrors: () => false,
        hasWarnings: () => false,
        isTested: () => true,
        getErrors: (field?: string) => (field !== undefined ? [] : {}),
        getWarnings: (field?: string) => (field !== undefined ? [] : {}),
      };
      const mockRun = vi.fn().mockReturnValue(okResult);
      const suiteMock = {
        only: () => ({ run: mockRun }),
        run: mockRun,
        get: () => okResult,
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };

      const { fixture } = await render(TestCreateAsyncValidatorHost);
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      instance.model.set({ amount });
      await whenStable();
      mockRun.mockClear();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 0,
      });
      const result = await firstValueFrom(from(validator({} as never)));

      expect(result).toBeNull();
      // Field-level validators share the mock, so read the root validator's
      // own call: the last one.
      const runArg = mockRun.mock.calls.at(-1)?.[0] as { amount: Money };
      expect(runArg.amount).toBe(amount);
      expect(runArg.amount).toBeInstanceOf(Money);
    });

    it('runs ROOT_FORM rules against an empty model when formValue is null', async () => {
      const errors: Record<string, string[]> = {
        [ROOT_FORM]: ['At least one contact method is required'],
      };
      const result = {
        isPending: () => false,
        isValid: () => false,
        hasErrors: () => true,
        hasWarnings: () => false,
        isTested: () => true,
        getErrors: (field?: string) =>
          field !== undefined ? (errors[field] ?? []) : errors,
        getWarnings: (field?: string) => (field !== undefined ? [] : {}),
      };

      const mockRun = vi.fn().mockReturnValue(result);
      const suiteMock = {
        only: () => ({ run: mockRun }),
        run: mockRun,
        get: () => result,
        reset: vi.fn(),
        resetField: vi.fn(),
        remove: vi.fn(),
        subscribe: vi.fn(),
        dump: vi.fn(),
        resume: vi.fn(),
      };

      const { fixture } = await render(TestCreateAsyncValidatorHost);
      const instance = fixture.componentInstance;
      instance.suite.set(
        suiteMock as unknown as NgxVestSuite<Record<string, unknown>>
      );
      // Explicitly null model — the previous falsy gate returned of(null)
      // here and the cross-field rule never ran.
      instance.model.set(null as unknown as Record<string, unknown>);
      await whenStable();

      const validator = instance.rootValidator.createAsyncValidator(ROOT_FORM, {
        debounceTime: 0,
      });
      const validationResult = await firstValueFrom(
        from(validator({} as never))
      );

      // The suite must have been invoked with an empty-object model...
      expect(mockRun).toHaveBeenCalled();
      const runArg = mockRun.mock.calls[0]?.[0];
      expect(runArg).toEqual({});
      // ...and the root-form error must be surfaced (not suppressed to null).
      expect(validationResult).toEqual({
        errors: ['At least one contact method is required'],
      });
    });
  });
});

describe('the model ROOT_FORM rules get', () => {
  type Model = { min?: string; max?: string; limit?: string };
  const createSuite = () =>
    create((model: Model) => {
      test(ROOT_FORM, 'Min and max must match', () => {
        enforce(model.min).equals(model.max);
      });
      test(ROOT_FORM, 'Above the limit', () => {
        enforce(model.min).notEquals(model.limit);
      });
    });

  @Component({
    imports: [NgxVestForms],
    template: `
      <form
        ngxVestForm
        ngxValidateRootForm
        ngxValidateRootFormMode="live"
        [suite]="suite"
      >
        <input aria-label="min" name="min" [ngModel]="initial.min" />
        <input aria-label="max" name="max" [ngModel]="initial.max" />
      </form>
    `,
  })
  class UnboundHost {
    readonly suite = createSuite();
    readonly initial: Model = { min: '1', max: '1' };
    readonly vestForm = viewChild.required(FormDirective);
  }

  @Component({
    imports: [NgxVestForms],
    template: `
      <form
        ngxVestForm
        ngxValidateRootForm
        ngxValidateRootFormMode="live"
        [suite]="suite"
        [formValue]="initial"
      >
        <input aria-label="min" name="min" [ngModel]="initial.min" />
        <input aria-label="max" name="max" [ngModel]="initial.max" />
      </form>
    `,
  })
  class OneWayHost {
    readonly suite = createSuite();
    readonly initial: Model = { min: '1', max: '1' };
    readonly vestForm = viewChild.required(FormDirective);
  }

  it.each([
    ['is not bound', UnboundHost],
    ['is bound one-way', OneWayHost],
  ])('has the live control values when [formValue] %s', async (_l, host) => {
    const { fixture } = await render<UnboundHost | OneWayHost>(host);
    const vestForm = fixture.componentInstance.vestForm();
    await expect.poll(() => vestForm.valid()).toBe(true);

    await userEvent.type(screen.getByLabelText('min'), '2');

    await expect
      .poll(() => vestForm.formState().errors)
      .toEqual({ [ROOT_FORM]: ['Min and max must match'] });
    await userEvent.type(screen.getByLabelText('max'), '2');
    await expect.poll(() => vestForm.formState().valid).toBe(true);
  });

  it('keeps model properties that have no control', async () => {
    @Component({
      imports: [NgxVestForms],
      template: `
        <form
          ngxVestForm
          ngxValidateRootForm
          ngxValidateRootFormMode="live"
          [suite]="suite"
          [formValue]="formValue()"
          (formValueChange)="formValue.set({ limit: '7', ...$event })"
        >
          <input name="min" [ngModel]="formValue().min" />
          <input name="max" [ngModel]="formValue().max" />
        </form>
      `,
    })
    class ExtraPropertyHost {
      readonly suite = createSuite();
      readonly formValue = signal<Model>({ min: '7', max: '7', limit: '7' });
      readonly vestForm = viewChild.required(FormDirective);
    }
    const { fixture } = await render(ExtraPropertyHost);

    await expect
      .poll(() => fixture.componentInstance.vestForm().formState().errors)
      .toEqual({ [ROOT_FORM]: ['Above the limit'] });
  });

  it('does not write control values into a class instance of the caller', async () => {
    class Address {
      readonly #country = 'NL';
      street = 'Old';
      get label() {
        return `${this.street} ${this.#country}`;
      }
    }
    type AddressModel = { address: Address };
    const seen: string[] = [];
    @Component({
      imports: [NgxVestForms],
      template: `
        <form
          ngxVestForm
          ngxValidateRootForm
          ngxValidateRootFormMode="live"
          [suite]="suite"
          [formValue]="model"
        >
          <div ngModelGroup="address">
            <input
              aria-label="street"
              name="street"
              [ngModel]="model.address.street"
            />
          </div>
        </form>
      `,
    })
    class InstanceHost {
      readonly model: AddressModel = { address: new Address() };
      readonly suite = create((model: AddressModel) => {
        test(ROOT_FORM, 'Street changed', () => {
          // The unchanged instance keeps its private field.
          seen.push(
            model.address.street === 'Old'
              ? model.address.label
              : model.address.street
          );
          enforce(model.address.street).equals('Old');
        });
      });
      readonly vestForm = viewChild.required(FormDirective);
    }
    const { fixture } = await render(InstanceHost);
    const host = fixture.componentInstance;
    await expect.poll(() => seen).toContain('Old NL');
    await expect.poll(() => host.vestForm().valid()).toBe(true);

    await userEvent.type(screen.getByLabelText('street'), 'er');

    await expect.poll(() => seen).toContain('Older');
    expect(host.model.address.street).toBe('Old');
  });
});

describe('ROOT_FORM warnings', () => {
  it('are in fieldWarnings while root validation is active and leave the form valid', async () => {
    const suite = create((_model: { name?: string }) => {
      test(ROOT_FORM, 'Check the totals', () => {
        warn();
        enforce(1).equals(2);
      });
    });
    @Component({
      imports: [NgxVestForms],
      template: `
        <form
          ngxVestForm
          [ngxValidateRootForm]="enabled()"
          ngxValidateRootFormMode="live"
          [suite]="suite"
        >
          <input name="name" [ngModel]="'Ada'" />
        </form>
      `,
    })
    class WarningHost {
      readonly suite = suite;
      readonly enabled = signal(true);
      readonly vestForm = viewChild.required(FormDirective);
    }
    const { fixture } = await render(WarningHost);
    const vestForm = fixture.componentInstance.vestForm();

    await expect
      .poll(() => vestForm.fieldWarnings().get(ROOT_FORM))
      .toEqual(['Check the totals']);
    await expect.poll(() => vestForm.valid()).toBe(true);

    fixture.componentInstance.enabled.set(false);
    await expect
      .poll(() => vestForm.fieldWarnings().has(ROOT_FORM))
      .toBe(false);
  });

  it.each([
    ['the suite is removed', 'remove'],
    ['the suite throws', 'throw'],
  ] as const)('are cleared when %s', async (_label, action) => {
    const warning = create((_model: { name?: string }) => {
      test(ROOT_FORM, 'Check the totals', () => {
        warn();
        enforce(1).equals(2);
      });
    });
    const throwing = create((_model: { name?: string }) => {
      throw new Error('suite failed');
    });
    @Component({
      imports: [NgxVestForms],
      template: `
        <form
          ngxVestForm
          ngxValidateRootForm
          ngxValidateRootFormMode="live"
          [suite]="suite()"
        >
          <input aria-label="name" name="name" [ngModel]="'Ada'" />
        </form>
      `,
    })
    class ClearedWarningHost {
      readonly suite = signal<typeof warning | null>(warning);
      readonly vestForm = viewChild.required(FormDirective);
    }
    const { fixture } = await render(ClearedWarningHost, {
      providers: [
        { provide: ErrorHandler, useValue: { handleError: vi.fn() } },
      ],
    });
    const host = fixture.componentInstance;
    await expect
      .poll(() => host.vestForm().fieldWarnings().has(ROOT_FORM))
      .toBe(true);

    host.suite.set(action === 'remove' ? null : throwing);
    await fixture.whenStable();
    await userEvent.type(screen.getByLabelText('name'), '!');

    await expect
      .poll(() => host.vestForm().fieldWarnings().has(ROOT_FORM))
      .toBe(false);
  });
});

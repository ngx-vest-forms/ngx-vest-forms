import type { NgxVestSuite } from 'ngx-vest-forms';
import { create, enforce, omitWhen, optional, test } from 'vest';
import { EMAIL_PATTERN } from '../../shared/validations/email.validations';
import type {
  WizardStep1Model,
  WizardStep2Model,
  WizardStep3Model,
} from './wizard-form.model';

/**
 * Step 1: Account Setup Validation
 * Demonstrates bidirectional validation:
 * - email ↔ confirmEmail
 * - password ↔ confirmPassword
 */
export const wizardStep1Suite: NgxVestSuite<WizardStep1Model> = create(
  (model: WizardStep1Model) => {
    // Email validation
    test('email', 'Email is required', () => {
      enforce(model.email).isNotBlank();
    });

    test('email', 'Enter a valid email address', () => {
      enforce(model.email ?? '').matches(EMAIL_PATTERN);
    });

    // Confirm email: required on its own, compared once both have a value
    test('confirmEmail', 'Confirm email is required', () => {
      enforce(model.confirmEmail).isNotBlank();
    });

    omitWhen(!model.email?.trim() || !model.confirmEmail?.trim(), () => {
      test('confirmEmail', 'Email addresses do not match', () => {
        enforce(model.confirmEmail).equals(model.email);
      });
    });

    // Password validation
    test('password', 'Password is required', () => {
      enforce(model.password).isNotBlank();
    });

    test('password', 'Password must be at least 8 characters', () => {
      enforce(model.password).longerThanOrEquals(8);
    });

    test('password', 'Password must contain at least one number', () => {
      enforce(model.password).matches(/\d/);
    });

    // Confirm password (depends on password)
    test('confirmPassword', 'Confirm password is required', () => {
      enforce(model.confirmPassword).isNotBlank();
    });

    omitWhen(!model.password?.trim() || !model.confirmPassword?.trim(), () => {
      test('confirmPassword', 'Passwords do not match', () => {
        enforce(model.confirmPassword).equals(model.password);
      });
    });
  }
);

/**
 * Step 2: Profile Information Validation
 * Demonstrates conditional validation:
 * - subscribeNewsletter → newsletterFrequency required
 */
export const wizardStep2Suite: NgxVestSuite<WizardStep2Model> = create(
  (model: WizardStep2Model) => {
    test('firstName', 'First name is required', () => {
      enforce(model.firstName).isNotBlank();
    });

    test('firstName', 'First name must be at least 2 characters', () => {
      enforce(model.firstName).longerThanOrEquals(2);
    });

    test('lastName', 'Last name is required', () => {
      enforce(model.lastName).isNotBlank();
    });

    test('lastName', 'Last name must be at least 2 characters', () => {
      enforce(model.lastName).longerThanOrEquals(2);
    });

    test('phone', 'Phone number is required', () => {
      enforce(model.phone).isNotBlank();
    });

    test('phone', 'Enter a valid phone number', () => {
      // Accept formats: +1234567890, (123) 456-7890, 123-456-7890, etc.
      enforce(model.phone).matches(/^[+]?[\d\s()-]{10,}$/);
    });

    test('dateOfBirth', 'Date of birth is required', () => {
      enforce(model.dateOfBirth).isNotEmpty();
    });

    // Conditional: Newsletter frequency only required when subscribed
    omitWhen(!model.subscribeNewsletter, () => {
      test('newsletterFrequency', 'Newsletter frequency is required', () => {
        enforce(model.newsletterFrequency).isNotBlank();
      });
    });
  }
);

/**
 * Step 3: Review & Confirmation Validation
 * Validates terms acceptance
 */
export const wizardStep3Suite: NgxVestSuite<WizardStep3Model> = create(
  (model: WizardStep3Model) => {
    test('acceptTerms', 'Accept the terms of service to continue', () => {
      enforce(model.acceptTerms).isTruthy();
    });

    test('acceptPrivacy', 'Accept the privacy policy to continue', () => {
      enforce(model.acceptPrivacy).isTruthy();
    });

    // Vest 6 optional(): comments is optional — when blank it won't block isValid().
    // When provided, it must still pass validation (at least 10 characters).
    optional('comments');

    test('comments', 'Comments must be at least 10 characters', () => {
      enforce(model.comments).longerThanOrEquals(10);
    });
  }
);

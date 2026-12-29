import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi, type Mocked } from 'vitest';
import { waitForSuiteResult } from '../../shared/testing/wait-for-suite-result';
import { createPurchaseValidationSuite } from './purchase.validations';
import type { SwapiService } from './swapi.service';

describe('Purchase Validations', () => {
  let mockSwapiService: Mocked<Pick<SwapiService, 'userIdExists'>>;

  beforeEach(() => {
    mockSwapiService = {
      userIdExists: vi.fn(),
    };
  });

  function deferredExists() {
    const subject = new Subject<boolean>();
    mockSwapiService.userIdExists.mockReturnValue(subject.asObservable());
    return {
      resolve(exists: boolean) {
        subject.next(exists);
        subject.complete();
      },
    };
  }

  it('should fail validation when userId exists (async)', async () => {
    const check = deferredExists();
    const suite = createPurchaseValidationSuite(mockSwapiService);

    const run = suite.only('userId').run({ userId: '1' });
    check.resolve(true);

    const { result } = await waitForSuiteResult(run);
    expect(result.hasErrors('userId')).toBe(true);
    expect(result.getErrors('userId')).toContain('User ID is already taken');
  });

  it('should pass validation when userId does not exist (async)', async () => {
    const check = deferredExists();
    const suite = createPurchaseValidationSuite(mockSwapiService);

    const run = suite.only('userId').run({ userId: '999' });
    expect(run.isPending('userId')).toBe(true);
    expect(run.isValid('userId')).toBe(false);

    check.resolve(false);
    const { result: finalResult } = await waitForSuiteResult(run);
    expect(finalResult.hasErrors('userId')).toBe(false);
    expect(finalResult.isPending('userId')).toBe(false);
  });

  it('should not check userId while another field is validated', async () => {
    const check = deferredExists();
    const suite = createPurchaseValidationSuite(mockSwapiService);

    const firstRun = suite.only('userId').run({ userId: '42' });
    check.resolve(true);
    await waitForSuiteResult(firstRun);

    const { result } = await waitForSuiteResult(
      suite.only('firstName').run({ userId: '42', firstName: 'Ada' })
    );

    expect(mockSwapiService.userIdExists).toHaveBeenCalledTimes(1);
    expect(result.getErrors('userId')).toContain('User ID is already taken');
  });

  // A userId can be in the model before its field is validated: an edit
  // form, or a value written by code.
  it('should check a userId that another field saw first', async () => {
    const check = deferredExists();
    const suite = createPurchaseValidationSuite(mockSwapiService);

    await waitForSuiteResult(
      suite.only('firstName').run({ userId: '42', firstName: 'Ada' })
    );
    expect(mockSwapiService.userIdExists).not.toHaveBeenCalled();

    const run = suite.only('userId').run({ userId: '42', firstName: 'Ada' });
    check.resolve(true);
    const { result } = await waitForSuiteResult(run);

    expect(mockSwapiService.userIdExists).toHaveBeenCalledTimes(1);
    expect(result.getErrors('userId')).toContain('User ID is already taken');
  });

  it('requires an emergency contact only for a known age under 18', () => {
    const suite = createPurchaseValidationSuite(mockSwapiService);
    const hasError = (age: number | undefined) =>
      suite.run({ age }).hasErrors('emergencyContact');

    expect(hasError(undefined)).toBe(false);
    expect(hasError(17)).toBe(true);
    expect(hasError(18)).toBe(false);
  });

  it('compares the addresses only once the billing address has data', () => {
    const suite = createPurchaseValidationSuite(mockSwapiService);
    const hasError = (street: string) =>
      suite
        .run({
          addresses: {
            billingAddress: { street },
            shippingAddress: { street },
            shippingAddressDifferentFromBillingAddress: true,
          },
        })
        .hasErrors('addresses');

    expect(hasError('')).toBe(false);
    expect(hasError('Main St')).toBe(true);
  });

  it('drops the password mismatch once the password is only whitespace', () => {
    const suite = createPurchaseValidationSuite(mockSwapiService);
    const mismatch = (password: string) =>
      suite
        .run({ passwords: { password, confirmPassword: 'different' } })
        .getErrors('passwords');

    expect(mismatch('longenough1')).toEqual(['Passwords do not match']);
    expect(mismatch('   ')).toEqual([]);
  });
});

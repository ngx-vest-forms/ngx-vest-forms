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
    expect(result.getErrors('userId')).toContain('userId is already taken');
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

  it('should memoize userId validation across repeated suite.only() runs', async () => {
    const check = deferredExists();
    const suite = createPurchaseValidationSuite(mockSwapiService);

    const firstRun = suite.only('userId').run({ userId: '42' });
    check.resolve(false);
    const { result: firstResult } = await waitForSuiteResult(firstRun);
    expect(firstResult.hasErrors('userId')).toBe(false);

    const { result: secondResult } = await waitForSuiteResult(
      suite.only('userId').run({ userId: '42' })
    );
    expect(secondResult.hasErrors('userId')).toBe(false);

    // Regression guard: memo() should reuse previous result for unchanged dependency.
    expect(mockSwapiService.userIdExists).toHaveBeenCalledTimes(1);
    expect(mockSwapiService.userIdExists).toHaveBeenCalledWith('42');
  });
});

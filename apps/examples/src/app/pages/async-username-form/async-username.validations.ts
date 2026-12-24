import type { NgxVestSuite } from 'ngx-vest-forms';
import { fromEvent, lastValueFrom, takeUntil } from 'rxjs';
import { create, enforce, omitWhen, skipWhen, test } from 'vest';
import type { AsyncUsernameModel } from './async-username.model';
import type { UsernameAvailabilityService } from './username-availability.service';

type AvailabilityCheck = Pick<UsernameAvailabilityService, 'isUsernameTaken'>;

const USERNAME_PATTERN = /^[a-z0-9_]+$/;

/**
 * Factory that builds the Async Username Availability suite around an
 * availability service. Mirrors `createPurchaseValidationSuite`: the suite is
 * a plain Vest spec with no Angular dependency, so it can be unit-tested by
 * calling `createAsyncUsernameSuite(fakeService).run(model)` directly (or
 * `.only('username').run(model)` to focus one field).
 *
 * Synchronous rules (required / length / pattern) run first. The async
 * availability check sits in `skipWhen`, so the network is only hit once
 * the username has no sync errors. The form validates one field per run, so
 * the check does not repeat while other fields change. It aborts the
 * in-flight request when the username changes by listening to the
 * Vest-provided `signal`'s `abort` event.
 *
 * The test is not wrapped in `memo` from `vest/memo`: a run of another field
 * skips the test, `memo` caches that skip for the username, and the check
 * does not run for that value while the entry is cached.
 */
export const createAsyncUsernameSuite = (
  service: AvailabilityCheck
): NgxVestSuite<AsyncUsernameModel> => {
  const suite: NgxVestSuite<AsyncUsernameModel> = create(
    (model: AsyncUsernameModel) => {
      const username = model.username ?? '';

      test('username', 'Username is required', () => {
        enforce(model.username).isNotBlank();
      });

      omitWhen(!username, () => {
        test('username', 'Username must be at least 3 characters', () => {
          enforce(username).longerThanOrEquals(3);
        });

        test(
          'username',
          'Use only lowercase letters, digits, and underscores',
          () => {
            enforce(username).matches(USERNAME_PATTERN);
          }
        );
      });

      // Only contact the remote endpoint while the synchronous username rules
      // above pass. `skipWhen` reads the result so far, so this does not repeat
      // those rules.
      skipWhen(
        (res) => res.hasErrors('username'),
        () => {
          test('username', 'Username is already taken', async ({ signal }) => {
            const taken = await lastValueFrom(
              service
                .isUsernameTaken(username)
                .pipe(takeUntil(fromEvent(signal, 'abort')))
            );

            enforce(taken).isFalsy();
          });
        }
      );

      test('displayName', 'Display name is required', () => {
        enforce(model.displayName).isNotBlank();
      });
    }
  );

  return suite;
};

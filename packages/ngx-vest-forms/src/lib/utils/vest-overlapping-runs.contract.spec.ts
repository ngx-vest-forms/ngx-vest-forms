import { create, enforce, test } from 'vest';
import { describe, expect, it } from 'vitest';

/**
 * Contract with Vest for overlapping runs: a run that starts while an async
 * test of an earlier run is still pending. A form does this on every blur
 * check that a submit, or the next edit, overtakes.
 *
 * `vest-runner.ts` reads only `getErrors(field)`, `getWarnings(field)` and
 * `isPending()` from a result, and the form takes its validity from Angular.
 * The first test keeps those selectors honest. The second test pins a Vest
 * defect that the library does not depend on, but that the `vestjs` skill
 * warns about.
 */
type Model = { username?: string };

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function createSuite() {
  return create((model: Model) => {
    test('username', 'Username is required', () => {
      enforce(model.username).isNotBlank();
    });
    test('username', 'Username is taken', async () => {
      await wait(5);
      enforce(model.username).notEquals('taken');
    });
  });
}

function overlap(model: Model) {
  const suite = createSuite();
  void suite.only('username').run(model);
  // The result is a thenable that settles with the last run; its type does
  // not say so.
  return Promise.resolve(suite.run(model));
}

describe('Vest contract: overlapping runs', () => {
  it('keeps the selectors that the runner reads correct', async () => {
    const free = await overlap({ username: 'free' });
    expect(free.getErrors('username')).toEqual([]);
    expect(free.getWarnings('username')).toEqual([]);
    expect(free.isPending()).toBe(false);

    const taken = await overlap({ username: 'taken' });
    expect(taken.getErrors('username')).toEqual(['Username is taken']);
    expect(taken.isPending()).toBe(false);
  });

  // https://github.com/ealush/vest/issues/1375, in Vest 6.3.4 and the 6.3.5
  // nightly of 2026-12-04. When this test fails, Vest
  // has corrected the defect: delete this test and the two `isValid()` notes
  // about overlapping runs in `.agents/skills/vestjs/`.
  it('still reports the suite as invalid when no test fails (Vest defect)', async () => {
    const result = await overlap({ username: 'free' });
    expect(result.hasErrors()).toBe(false);
    expect(result.isValid('username')).toBe(true);
    expect(result.isValid()).toBe(false);
  });
});

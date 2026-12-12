import { create, enforce, test } from 'vest';
import { describe, expect, it } from 'vitest';

/**
 * Contract with Vest for overlapping runs: a run that starts while an async
 * test of an earlier run is still pending. A form does this on every blur
 * check that a submit, or the next edit, overtakes.
 *
 * `vest-runner.ts` reads only `getErrors(field)`, `getWarnings(field)` and
 * `isPending()` from a result, and the form takes its validity from Angular.
 * This test keeps those selectors honest.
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
});

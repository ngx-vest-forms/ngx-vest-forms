import { describe, expect, it } from 'vitest';
import { errorGateOpen, warningGateOpen } from './display-mode-gates';
import type {
  NgxErrorDisplayMode,
  NgxWarningDisplayMode,
} from './form-error-display.directive';

type ErrorFlag = 'touched' | 'dirty' | 'submitted';
type WarningFlag = ErrorFlag | 'validated';

/**
 * Which flags open the gate, per mode: `'always'` or the flags of which at
 * least one must be set. The `Record` type forces a row for every mode.
 */
const ERROR_GATES: Record<
  NgxErrorDisplayMode,
  'always' | readonly ErrorFlag[]
> = {
  always: 'always',
  'on-dirty': ['dirty', 'touched', 'submitted'],
  'on-blur': ['touched', 'submitted'],
  'on-blur-or-submit': ['touched', 'submitted'],
  'on-submit': ['submitted'],
};

const WARNING_GATES: Record<
  NgxWarningDisplayMode,
  'always' | readonly WarningFlag[]
> = {
  always: 'always',
  'on-dirty': ['dirty', 'touched', 'submitted'],
  'on-touch': ['touched', 'submitted'],
  'on-validated-or-touch': ['validated', 'touched', 'submitted'],
};

/** Every true/false assignment of the given flags. */
function combinations<K extends string>(
  keys: readonly K[]
): Record<K, boolean>[] {
  return keys.reduce<Record<string, boolean>[]>(
    (rows, key) =>
      rows.flatMap((row) => [
        { ...row, [key]: false },
        { ...row, [key]: true },
      ]),
    [{}]
  ) as Record<K, boolean>[];
}

function opens<K extends string>(
  rule: 'always' | readonly K[],
  set: Record<K, boolean>
): boolean {
  return rule === 'always' || rule.some((flag) => set[flag]);
}

const ERROR_FLAGS = ['touched', 'dirty', 'submitted', 'hasErrorState'] as const;
const WARNING_FLAGS = [
  'touched',
  'dirty',
  'validated',
  'submitted',
  'hasWarnings',
] as const;

describe('errorGateOpen', () => {
  const modes = Object.keys(ERROR_GATES) as NgxErrorDisplayMode[];

  describe.each(modes)('mode %s', (mode) => {
    it.each(combinations(ERROR_FLAGS))('matches the table for %o', (set) => {
      const call = (updateOn: 'change' | 'blur' | 'submit') =>
        errorGateOpen({
          mode,
          updateOn,
          isTouched: set.touched,
          isDirty: set.dirty,
          formSubmitted: set.submitted,
          hasErrorState: set.hasErrorState,
        });

      expect(call('change')).toBe(
        opens(ERROR_GATES[mode], set) && set.hasErrorState
      );
      expect(call('blur')).toBe(
        opens(ERROR_GATES[mode], set) && set.hasErrorState
      );
      // updateOn 'submit' overrides every mode: only a submit opens it.
      expect(call('submit')).toBe(set.submitted && set.hasErrorState);
    });
  });

  it('serves the default mode for an unknown string', () => {
    const unknown = 'no-such-mode' as NgxErrorDisplayMode;
    const state = {
      mode: unknown,
      updateOn: 'change' as const,
      isDirty: true,
      hasErrorState: true,
    };

    expect(
      errorGateOpen({ ...state, isTouched: false, formSubmitted: false })
    ).toBe(false);
    expect(
      errorGateOpen({ ...state, isTouched: true, formSubmitted: false })
    ).toBe(true);
    expect(
      errorGateOpen({ ...state, isTouched: false, formSubmitted: true })
    ).toBe(true);
  });
});

describe('warningGateOpen', () => {
  const modes = Object.keys(WARNING_GATES) as NgxWarningDisplayMode[];

  describe.each(modes)('mode %s', (mode) => {
    it.each(combinations(WARNING_FLAGS))('matches the table for %o', (set) => {
      expect(
        warningGateOpen({
          mode,
          isTouched: set.touched,
          isDirty: set.dirty,
          hasBeenValidated: set.validated,
          formSubmitted: set.submitted,
          hasWarnings: set.hasWarnings,
        })
      ).toBe(opens(WARNING_GATES[mode], set) && set.hasWarnings);
    });
  });

  it('serves the default mode for an unknown string', () => {
    const unknown = 'no-such-mode' as NgxWarningDisplayMode;
    const state = {
      mode: unknown,
      isTouched: false,
      isDirty: true,
      formSubmitted: false,
      hasWarnings: true,
    };

    expect(warningGateOpen({ ...state, hasBeenValidated: false })).toBe(false);
    expect(warningGateOpen({ ...state, hasBeenValidated: true })).toBe(true);
  });
});

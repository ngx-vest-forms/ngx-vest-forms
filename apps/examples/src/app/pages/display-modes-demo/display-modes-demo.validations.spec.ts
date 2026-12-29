import { beforeEach, describe, expect, it } from 'vitest';
import { displayModesDemoSuite } from './display-modes-demo.validations';

const REQUIRED = 'Username is required';
const TOO_SHORT = 'Username should be at least 5 characters';

describe('Display Modes Demo Validations', () => {
  beforeEach(() => {
    displayModesDemoSuite.reset();
  });

  it('gives an empty username both the error and the warning', () => {
    const result = displayModesDemoSuite.only('username').run({});

    expect(result.getErrors('username')).toEqual([REQUIRED]);
    expect(result.getWarnings('username')).toEqual([TOO_SHORT]);
    expect(result.isValid()).toBe(false);
  });

  it('only warns about a username under 5 characters', () => {
    const result = displayModesDemoSuite.run({ username: 'abcd' });

    expect(result.getWarnings('username')).toEqual([TOO_SHORT]);
    expect(result.isValid()).toBe(true);
  });

  it('accepts a username of 5 characters', () => {
    const result = displayModesDemoSuite.run({ username: 'abcde' });

    expect(result.hasWarnings('username')).toBe(false);
    expect(result.isValid()).toBe(true);
  });
});

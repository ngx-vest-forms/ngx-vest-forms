import type { NgxVestSuite } from 'ngx-vest-forms';
import { create, enforce, test, warn } from 'vest';
import type { DisplayModesDemoModel } from './display-modes-demo.model';

export const displayModesDemoSuite: NgxVestSuite<DisplayModesDemoModel> =
  create((model: DisplayModesDemoModel) => {
    // The warning comes first: Vest skips the later tests of a field that has
    // an error, and an empty field must warn too. Otherwise no warning mode
    // could show anything before the user types.
    test('username', 'Username should be at least 5 characters', () => {
      warn();
      enforce(model.username).longerThanOrEquals(5);
    });

    test('username', 'Username is required', () => {
      enforce(model.username).isNotBlank();
    });
  });

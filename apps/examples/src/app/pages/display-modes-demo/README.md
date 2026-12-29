# Display Modes Demo

One field, with a picker for each display mode, to see when its error and its
warning show.

## Why this demo exists

When validation feedback appears is a UX decision as important as the rules
themselves. An error on every empty field at load is hostile. An error that
waits for submit can come too late. `ngx-vest-forms` lets you choose the timing
for errors and warnings independently.

## What it does

- One required Username field, with a warning under 5 characters.
- Two native selects set `errorDisplayMode` and `warningDisplayMode` on the
  field's `ngx-control-wrapper`. They are not part of the form value.
- Changing a mode resets the form, so you can watch the new timing on an
  untouched field. Reset does the same and keeps the chosen modes.
- "Programmatically submit demo form" sits outside the form and calls
  `requestSubmit()` on it.

| Error mode                    | The error shows                              |
| ----------------------------- | -------------------------------------------- |
| `on-blur-or-submit` (default) | after blur or submit                         |
| `on-submit`                   | after submit                                 |
| `on-dirty`                    | when the value changes, after blur or submit |
| `always`                      | at once, before any input                    |

| Warning mode                      | The warning shows                            |
| --------------------------------- | -------------------------------------------- |
| `on-validated-or-touch` (default) | after a validation run, after blur or submit |
| `on-touch`                        | after blur or submit                         |
| `on-dirty`                        | when the value changes, after blur or submit |
| `always`                          | at once, before any input                    |

## Defaults for a page or app

This page sets the mode on the wrapper. To change the default for every wrapper
below a component, a route or the whole app, provide a token. The input on a
wrapper overrides it.

<!-- snippet-check: fragment providers entry of a component, a route or the app config -->
```ts
providers: [
  { provide: NGX_ERROR_DISPLAY_MODE_TOKEN, useValue: 'on-submit' },
  { provide: NGX_WARNING_DISPLAY_MODE_TOKEN, useValue: 'on-touch' },
];
```

## ngx-vest-forms APIs used

- `ngx-control-wrapper` with `[errorDisplayMode]` and `[warningDisplayMode]`.
- `FormDirective.resetForm()` when a mode changes.
- `(submitSettled)` for the outcome message.
- `createFormFeedbackSignals()` for the Form State card.
- Vest `warn()` for the warning, next to an `enforce()` error.

## Key files

- `display-modes-demo.page.ts` / `.page.html`: the mode pickers, the model
  signal and the reset.
- `display-modes-demo.form.ts` / `.form.html`: the form, its wrapper and the
  programmatic submit.
- `display-modes-demo.validations.ts`: the Vest suite.
- `display-modes-demo.content.ts`: the explanation cards on the page.

## Behavior notes

- `on-validated-or-touch` shows the warning when any of these is true: a
  validation of the field has finished, the user has left the field, or the form
  was submitted. The first check starts when the field is created, and its
  result counts. That is why this mode shows the warning at load here, at the
  same moment as `always`.
- The two modes can differ when the first check has finished before the wrapper
  starts to watch the field. `always` then shows the warning at once, and
  `on-validated-or-touch` waits for the next finished check, a blur or a submit.
- The warning test comes before the error test. Vest skips the later tests of a
  field that has an error, so in the other order an empty field would never
  show its warning.
- A submit marks the field as touched, so every mode shows its message after a
  submit.

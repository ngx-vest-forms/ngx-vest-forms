# A Suite that throws during Root Form validation fails closed

## Status

Accepted

## Date

2026-12-09

## Context

A Suite can throw while it runs, for example when a rule reads `model.address.street` while `address` is undefined. The library caught that error in two places and handled it in two different ways.

- The field validator (`directives/field-validator.ts`) fails closed. It reports the error to Angular's `ErrorHandler` and returns `{ vestInternalError: 'Validation failed' }`, so the field is invalid and the form cannot submit.
- `ValidateRootFormDirective` failed open. It reported the error to `ErrorHandler`, logged the `NGX-102` dev diagnostic and returned `null`, so the Root Form stayed valid. When every field passed, the form submitted data whose Root-Form Rules never ran.

A Root-Form Rule guards a condition that no single field can check, such as "passwords match" or "at least one contact method". When it throws, the library does not know whether the data meets that condition.

## Decision

The Root Form fails closed, for the same reason as a field: data that was not validated must not submit.

When the Suite throws during the `ROOT_FORM` run, `ValidateRootFormDirective`:

- reports the error to `ErrorHandler` and logs `NGX-102` in dev mode, as before;
- returns `{ vestInternalError: 'Validation failed', errors: ['Validation failed'] }` as the Root Form errors.

`vestInternalError` is the key the field validator sets in the same case. The `errors` array is the key `getAllFormErrors` reads for the `ROOT_FORM` entry, so the message appears under `ROOT_FORM` in `formState().errors` and `(errorsChange)`. A template that shows Root Form errors shows the message with no change, and the user sees why the submit was blocked.

## Consequences

- Behavior change against v2 and earlier v3 prereleases: a Root-Form Rule that throws now blocks submit. The release that ships this needs a `BREAKING CHANGE:` footer.
- The form does not stay stuck. The error is the result of one run; the next run replaces it. In `'live'` mode the next value change runs the Suite again. In `'submit'` mode a value change after the submit, or the next submit, runs it again. When the Suite no longer throws, the Root Form becomes valid.
- A bug in a Root-Form Rule now shows up as a blocked form with a generic message instead of passing without notice. The `ErrorHandler` report keeps the stack trace for the developer.
- At first, a field that failed closed had no entry in `getAllFormErrors`, because the field validator set no `errors` array. Since 2026-12-28 the field validator returns the same two keys as the Root Form, so `formState().errors` lists the field too.

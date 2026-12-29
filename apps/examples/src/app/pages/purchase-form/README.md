# Purchase Form

A near-complete checkout flow that exercises most of the ngx-vest-forms surface
in one place: conditional fields, cross-field rules, async uniqueness, a
form-level rule, imperative helpers, and a resilient remote data load.

## Why it exists

Most demos isolate a single concept. This page is the opposite: a realistic,
busy form where many features have to coexist without fighting each other. It is
the reference for "how do all of these pieces fit together in a real form".

## What it does

- Collects identity, an age-gated emergency contact, gender (with an "other"
  free-text branch), a product and quantity, billing and optional shipping
  addresses, a password pair, and a dynamic list of phone numbers.
- Validates a **User ID** asynchronously against a mock SWAPI-style service. The
  test cancels the in-flight request when the validation `signal` aborts.
- Enforces **cross-field** rules: the two passwords have to be equal, and the billing and
  shipping addresses must not be identical when shipping differs.
- Waits for data before it applies a dependent rule: a missing age asks for no
  emergency contact, and two blank addresses are not "the same".
- Confirms a valid submit in a `role="status"` region.
- Enforces a **ROOT_FORM** rule ("Brecht is not 30 anymore") that spans
  `firstName`, `lastName`, and `age`.
- Emits **non-blocking warnings** (`warn()`) for weak passwords alongside the
  blocking "password is required" error.
- "Fetch Luke" loads demo data through Angular `httpResource`. The controls
  above the form let you choose a success response or a simulated failure
  (random, 404, 401, 500, network). On error the fetched fields are cleared via `clearFields()`.
- "Clear Sensitive Data" wipes passwords and identity fields; "Prefill Billing
  Address" writes deep paths with `setValueAtPath()`.

## ngx-vest-forms APIs showcased

- `NgxVestForms`, `FormDirective`, `provideFormContract`
- `createValidationConfig()` with `.bidirectional()` and `.whenChanged()`,
  rebuilt reactively from the current form value
- `createFormFeedbackSignals()` for packaged `formState`, `warnings`,
  `validatedFields`, and `pending`
- `clearFields()`, `setValueAtPath()`
- `FormDirective.resetForm()` and automatic `focusFirstInvalidOnSubmit`
- `ROOT_FORM` token for form-level errors
- `NGX_VALIDATION_DEBOUNCE_PRESETS` (`typing` and `async`)
- `NgxVestSuite` / Vest `create`, `test`, `enforce`, `omitWhen`, `warn`

## Key files

- `purchase.page.ts` / `.html` — page shell, controls above the form, and Form
  State card
- `purchase.form.ts` / `.html` — the form component, fetch logic, helpers
- `purchase.validations.ts` — the Vest suite and error/warning rule maps
- `purchase.validations.spec.ts` — suite unit tests
- `swapi.service.ts`, `product.service.ts` — mock data sources
- `purchase-form.model.ts` — model, contract, initial value

## Behaviour notes

- The gender `<fieldset>` is both the control wrapper and the `radiogroup`. The
  wrapper then puts `aria-invalid` and the message on the group, because a
  single radio does not accept `aria-invalid` (ADR-0010).
- Typing "Luke" as the first name auto-triggers the data fetch; a manual fetch
  temporarily overrides that.
- Typing "Brecht Billiet" auto-fills some fields to make the ROOT_FORM rule and
  password mismatch easy to observe.
- `validationConfig` is a `computed`. It adds gender → genderOther and
  quantity → justification only while those fields are rendered.
  quantity → justification is one-way, because quantity's rules never read
  justification.

# Multi-Form Wizard

Run three coordinated forms with per-step validation and one final submission
flow.

## Why this demo exists

Multi-step registration and checkout flows are a common requirement, and they
raise two hard questions: how do you validate each step independently while
still treating the whole thing as one submission, and how do you keep entered
data and validity intact as the user moves back and forth? This demo answers
both with `ngx-vest-forms`, using one Vest suite and one model per step plus a
parent page that orchestrates navigation, validity, and the final submit.

## What it does

- Three steps — **Account**, **Profile**, **Review** — each rendered by its own
  form component (`wizard-step1/2/3.form.ts`) with its own suite and model.
- `Next` validates only the current step. If valid it advances; if not, focus
  moves to the step's first invalid control.
- The final submit calls `submitAll()`, which checks the validity of all three
  steps. It reads the rendered step's form and the stored validity of the other
  two; it does not run their suites again. On failure it opens the first invalid
  step and focuses its first invalid control. On success, focus moves
  to the heading of the success card, so a screen reader announces the result.
- Step 1 demonstrates bidirectional confirmation validation (email and
  password). Step 2 demonstrates conditional validation (newsletter frequency
  required only when subscribed), with the validation config rebuilt inside a
  `computed()`. Step 3 demonstrates an `optional()` comments field.
- Step data and per-step validity live in page-level signals, bound two-way
  through `model()` inputs (`[(step1Data)]`, `[(step1Valid)]`), so navigating
  back never discards what the user entered.
- While the final submit runs, Previous, Edit and Reset are disabled, so a late
  result cannot overwrite another step or a cleared wizard.
- Reset, on every step, clears all three steps. From step 2 or 3 it returns to
  step 1 and moves focus to its heading.
- The Wizard State card shows per-step validity and overall readiness. The
  form state card shows the rendered step's errors and pending state.

## ngx-vest-forms APIs showcased

- `createValidationConfig<T>()` with `.bidirectional()` (Step 1) and
  `.whenChanged()` rebuilt reactively (Step 2).
- Each step exposes its `FormDirective` as `vestForm`. The page calls the
  directive's own `valid()`, `markAllAsTouched()` and
  `focusFirstInvalidControl()` on the rendered step, and
  `createFormFeedbackSignals()` turns it into errors, pending state and
  validated fields for the Form State card.
- `NgxFirstInvalidOptions` to customize scroll/focus on Step 2's invalid
  submit.
- Vest `optional()` so a blank `comments` field does not block validity but
  is still validated when filled.

## Key files

- `wizard-form.page.ts` — step state, validity signals, navigation, final
  submit, focus orchestration.
- `wizard.form.ts` / `wizard.form.html` — body that switches the active step
  component and exposes its form (`currentForm`, `feedback`) to the page.
- `wizard-step1.form.ts`, `wizard-step2.form.ts`, `wizard-step3.form.ts` —
  individual step forms.
- `wizard.validations.ts` — the three Vest suites (bidirectional, conditional,
  optional).
- `wizard-form.content.ts` — in-app "What this demonstrates / learn" cards.

## Behavior notes

- Advancing requires the current step to be valid; the final submit checks
  the validity of all steps regardless of how the user navigated.
- Validity and entered data persist across step navigation by design.
- Focus management deliberately differs on Step 2 to show
  `NgxFirstInvalidOptions` in use.
- The wizard keeps three forms on purpose. A single `ngxVestForm` that
  renders only the current step with `@switch` loses the other steps'
  values. Their controls unregister, so those values leave
  `formValueChange`, and the final `(submitSettled)` sees only the last
  step. Rendering every step and hiding the inactive ones with `[hidden]`
  keeps every value, but "Next" then has no step-scoped submit to call.
  Issue #336 has the details.

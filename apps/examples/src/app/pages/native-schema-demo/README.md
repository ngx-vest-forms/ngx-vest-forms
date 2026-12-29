# Native Vest Schema Demo

Route: `native-schema-demo` · Title: "Native Vest Schema Demo"

## What & why

This page shows how to give a Vest suite a **native structural schema** without
reaching for an external schema library. The schema is built with Vest's own
`n4s/enforce` primitives (`enforce.shape`, `enforce.optional`, `enforce.isString`,
`enforce.isNumber`) and passed directly as the second argument to `create()`:

<!-- snippet-check: fragment placeholder body; the page's suite holds the rules -->
```ts
create((model) => {
  /* test() rules */
}, nativeVestSchema);
```

The schema keeps the model structurally safe and typed, while field-level
`test()` callbacks carry the user-facing business rules and messages. This is
the recommended approach in Vest 6.3.x for schema-aware suites — contrast it
with the sibling **Zod Schema Demo**, which keeps an external schema separate
from the suite.

## ngx-vest-forms public APIs showcased

- `[formContract]` — binds a hand-written Standard Schema as the Form Contract on the form.
- `NgxVestForms` — template directives (`ngxVestForm`, `[ngModel]`, control
  wrappers) used by the form HTML.
- `FormDirective<NativeSchemaDemoModel>` — accessed via `viewChild` to read
  `formState()`.
- `createFormFeedbackSignals` — derives `formState`,
  `warnings`, `validatedFields`, and `pending` for the sidebar state card.
- `NgxVestSuite<T>` — the suite contract of the `[suite]` input. The suite is
  checked against it with `satisfies` rather than annotated, so it keeps the
  field-name types Vest infers from the schema (`only('emial')` does not
  compile). See `native-schema-demo.validations.spec.ts`.

## Key files

- `native-schema-demo.validations.ts` — the `enforce.shape(...)` schema plus the
  Vest suite (`nativeSchemaDemoSuite`).
- `native-schema-demo.form.ts` / `.form.html` — the form body component bound to
  the suite and contract.
- `native-schema-demo.page.ts` / `.page.html` — page shell, title, sidebar
  explanation, and form state card.
- `native-schema-demo.content.ts` — typed `ExampleContent` rendered by
  `<ngx-example-cards>`.

## Behavior

`ngx-vest-forms` validates one field at a time via
`suite.only(field).run(model)`. Because the model is partial during typing, the
schema marks every property `enforce.optional(...)`, so a focused run never
fails purely because sibling fields are absent. The nested `address` object is
described once inside the schema instead of being duplicated in an external
contract, and business rules (required fields, email pattern, age 18–120, a postal
code of 4 to 6 digits) live in `test()` callbacks close to the form UI.

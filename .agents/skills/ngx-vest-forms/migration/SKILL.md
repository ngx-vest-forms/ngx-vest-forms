---
name: migration
description: Step-by-step upgrade of an app from ngx-vest-forms v2 to v3, including Vest 5 to 6. Read it when the user asks to upgrade, or when v2 code (`sc-` selectors, `[formShape]`, `staticSuite`, `only(field)` in suites, removed exports) meets a v3 install.
---

# Migrate ngx-vest-forms v2 → v3

The upgrade has a mechanical part and a judgement part. The package ships an `ng update` migration that does the mechanical part and prints a **worklist**: every site it left, with file and line. Your work is the worklist, then the compiler's errors, then the behavior changes that compile unchanged.

Work through the steps in order, in the user's project. Each step names when it is done. The human-oriented source is [`MIGRATION-v2.x-to-v3.0.0.md`](https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/docs/migration/MIGRATION-v2.x-to-v3.0.0.md); its "Known limits" and "Troubleshooting" tables cover what the migration skips and how a run fails.

When the user gives one file or a snippet and no project to run commands in, skip to [the v2 → v3 map](#the-v2--v3-map), apply every row that matches, and give them the inventory command of step 5 for the rest of the app.

## 1. Record the baseline

Read `package.json` for the installed `ngx-vest-forms`, `vest` and `@angular/core` versions, the package manager, and whether the workspace is Nx (`nx.json`). Check that the working tree is clean; `ng update` stops on uncommitted changes, so ask the user to commit or stash theirs. Run the project's build and tests on v2 and note every failure.

Done when you know the three versions and the tool (`ng` or `nx`), the tree is clean, and you have the list of failures that exist before the upgrade. A failure on that list is the user's, and stays out of your report as a migration result.

## 2. Reach Angular 22 on v2

v3 requires Angular `>=22 <23` (core and forms), Vest `>=6.3.4 <7`, TypeScript `~6.0` and Node `^22.23.4 || ^24.22.1 || ^26.12.1`. ngx-vest-forms v2 accepts Angular 22, so an app on an older Angular upgrades Angular first, as its own migration:

```bash
ng update @angular/core@22 @angular/cli@22
```

Done when the app builds on Angular 22 with ngx-vest-forms still on v2 and its tests fail only where the step 1 baseline did. When the user has not asked for the Angular upgrade, stop here and ask.

## 3. Run the migration

| Workspace                | Commands                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Angular CLI              | `ng update ngx-vest-forms@beta` (use `ngx-vest-forms@3` once 3.0.0 is stable). It raises `vest` to 6 and runs the migration.                                  |
| Nx                       | `nx migrate ngx-vest-forms@beta`, then install with `vest@^6.3.4` added (`nx migrate` leaves a peer dependency as it is), then `nx migrate --run-migrations`. |
| v3 was installed by hand | Install `vest@^6.3.4` when `package.json` still has vest 5, commit the install, then `ng update ngx-vest-forms --migrate-only --from=2.7.0 --to=3.0.0`.      |

The migration reads `.ts`, `.html`, `.css` and `.scss` files in the whole workspace. It changes text and runs no type-check. A second run changes nothing and prints the worklist again, so re-run the `--migrate-only` command whenever you need the list.

Every `ng update` run wants a clean tree, the first one after step 2 and each re-run. Before the first run, have the step 2 changes committed: commit them when the user wants commits, and ask otherwise. For a re-run over your own uncommitted changes, add `--allow-dirty`.

`@standard-schema/spec` installs with ngx-vest-forms as a regular dependency; leave it out of the app's `package.json`. `@angular/common` is no longer a peer.

Done when `package.json` has ngx-vest-forms 3 and vest 6, and you hold the worklist. When the user wants commits, make two: the migration's rewrite on its own here, and your manual changes after step 8, so that each reads as a separate diff.

## 4. Clear the worklist

Take each entry of the worklist and make the change it names. The entry gives the file, the line and the fix; the map below gives the v3 form.

| Worklist entry                                                     | Where the fix is                                                                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `Remove only(field) and the field parameter by hand`               | [Suites](#suites). The callback still reads `field`: move that logic to the call site with `suite.only(field)`.  |
| `test.memo() is removed`, `promisify() is removed`, `staticSuite`  | [Suites](#suites)                                                                                                |
| `validateShape()`, `FormCompatibleDeepRequired`, `[formShape]`     | [Exports](#exports), [`[formShape]`](#formshape)                                                                 |
| `getAllFormErrors() returns { errors, warnings }`, bracket indices | [Error reads and array keys](#error-reads-and-array-keys)                                                        |
| `ngxModel and ngxModelGroup are removed`                           | [Selectors](#selectors)                                                                                          |
| `The sc- selectors …`, `The sc names …`                            | [Selectors](#selectors). These sit in strings the migration leaves alone: inline `styles`, a selector in a test. |

A `validateShape()` call on the value of a form that already binds the shape to `[formContract]` has no v3 form: delete the call. A call on another value, such as imported data, becomes a check with `toFormContract(shape)`. Delete a comment that describes the removed `only(field)` call as well.

Done when a fresh `--migrate-only` run prints no worklist, or every entry it still prints is one you can justify to the user. The `getAllFormErrors()` entry stays after the fix, because the migration lists every call.

## 5. Take the inventory

The migration skips some spellings: a template kept in a variable, `export { … } from 'ngx-vest-forms'`, `import * as`, a bound attribute outside a `<form>` such as `[formControlState]="x"`. Run this from the project root; every hit is a site to change with the map, or a hit to justify.

```bash
grep -rnE --include='*.ts' --include='*.html' --include='*.css' --include='*.scss' --exclude-dir=node_modules --exclude-dir=dist \
  -e '\bsc-(control|form-group)-wrapper\b|\bsc(VestForm|ControlWrapper|FormGroupWrapper)\b|\sngx-control-wrapper[\s=>]' \
  -e '\bvalidateRootForm(Mode)?\b|\bform(ControlState|ErrorDisplay|ErrorControl)\b|\bngxModel(Group)?\b' \
  -e '\b(vestForms|ROOT_FORM_CONSTANT|DeepPartial|DeepRequired|NgxTypedVestSuite|(Ngx)?FormCompatibleDeepRequired|cloneDeep|validateShape|SC_ERROR_DISPLAY_MODE_TOKEN|ScErrorDisplayMode)\b' \
  -e '\b(fastDeepEqual|shallowEqual|parseFieldPath|getFormControlField|getFormGroupField|mergeValuesAndRawValues)\b' \
  -e "['\"]on-blur['\"]|\bidle\\$|\bcreateAsyncValidator\b|\bfieldWarnings\.(set|update)\b" \
  -e '\bformShape\b|\bstaticSuite\b|\bpromisify\b|\btest\.memo\b|(^|[^.[:alnum:]_])only\(|\bvest\.only\(' \
  -e "['\"]([A-Za-z0-9_.\[\]]+, *)*[A-Za-z0-9_.]*\[[0-9]+\]"
```

Expected hits after the migration: the six internal helpers imported from `'ngx-vest-forms/internal'`, an import that kept its v2 name through an alias (`ROOT_FORM as ROOT_FORM_CONSTANT`, `setValueAtPath as set`), a v2 name in a comment or a test title, and the app's own `only(` outside a suite. Also list every call to `getAllFormErrors`, which the regex cannot tell from v3 code.

Done when every hit is changed or is one of the expected hits.

## 6. Build until it compiles

Compile the app and its tests, and fix each error. The app build skips spec files and components that no route loads, and `tsc` alone skips templates, so run the build and then the test target (`ng test`, or the project's script) until both compile. The compiler finds what the migration and the inventory cannot see:

| Error                                                 | Cause                                                      | Fix                                                                                                              |
| ----------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| TS2349 "This expression is not callable"              | a direct call `suite(model, field)`, in app code or a spec | `suite.only(field).run(model)`, or `suite.run(model)`                                                            |
| TS1320 on `await suite.run(model)`, or no `runStatic` | the suite is annotated `: NgxVestSuite<Model>`             | declare it `create((model: Model) => { … }) satisfies NgxVestSuite<Model>`; drop that return type from a factory |
| TS2722 and TS4111 on `enforce(x).isNotBlank()`        | `x` is a number; Vest 6 types `enforce` by its value       | `enforce(String(model.age ?? '')).isNotBlank()`                                                                  |
| a path is not assignable in `[validationConfig]`      | the config is checked against the model                    | [`validationConfig`](#validationconfig)                                                                          |
| TS2349 on `promisify(suite)`, or no `.done`           | removed in Vest 6                                          | `const result = await suite.run(model)`                                                                          |
| an unused import (linter, or `noUnusedLocals`)        | the migration removed the last use                         | delete it; when the project reports neither, read the import lines of the migration's diff                       |

Done when the app and the tests compile.

## 7. Review the behavior changes

These compile unchanged. Search for each site the app has. Remove a workaround that v3 makes dead, and tell the user about every other site: a change to when a handler runs or what it decides is theirs to make.

- **Model writes emit form events.** `ngForm.form.valueChanges`, `statusChanges` and `events` now fire when `[formValue]` changes, as well as on user input. A subscriber that writes back to the model or starts a request needs a guard, such as a comparison against the last value it handled. Grep for `valueChanges`, `statusChanges` and `.events` on the form.
- **Submit-mode root validation runs before `(ngSubmit)`.** Handlers that worked around a late `ROOT_FORM` error can drop the workaround. With async tests the submit decision belongs in `(submitSettled)`; a handler that decides in `(ngSubmit)` while a check is pending is a site to report.
- **A Suite that throws for `ROOT_FORM` blocks submit.** The Root Form becomes invalid with `'Validation failed'` under `ROOT_FORM`, as a field already did; v2 kept it valid. Fix the rule that throws, usually a nested read such as `model.address.street`.
- **A `create()` suite keeps its result between runs.** `staticSuite` did not. A suite shared by several tests needs `beforeEach(() => suite.reset())`; see [`../core/references/testing-vest-6.md`](../core/references/testing-vest-6.md).
- **ARIA on custom widgets.** Wrappers in `all-controls` mode now stamp `aria-invalid`/`aria-describedby` on elements with a form-widget role (`combobox`, `radiogroup`, `slider`, `switch`, …). Remove manual `aria-invalid` workarounds on such widgets.
- **Wrapper message ids** include a non-default `APP_ID` (`ngx-control-wrapper-<APP_ID>-0-error`). Update CSS selectors and tests that match the old ids; in tests, prefer matching by role or text.

- **Messages stay while an async check is pending.** `errors()`, `warnings()` and the wrappers keep the last settled result until the re-check settles. A test that expects an error to vanish on the next keystroke waits for the check instead.
- **`objectToArray(obj, keys)` converts only the listed keys.** An object inside a converted key, or around one, still converts. Compare the output with v2 first, and add a key only where an array is missing.

Done when each of the eight has a search result and a decision.

## 8. Verify and report

Run the project's tests. Fix a test that fails because it calls v2 API. When a test fails on an expectation, a changed validation result or a changed order of events, show the user the test and the behavior change from step 7 that explains it, and let them choose between the test and the code.

The migration is done when the build passes, the tests pass apart from the step 1 baseline, and the inventory holds only expected hits. Report to the user:

1. what the migration rewrote (file count) and the worklist it printed;
2. each manual change, grouped by the step that caused it;
3. each behavior change from step 7 that touches their app, with the site;
4. every hit, worklist entry or failing test you left, with the reason.

## The v2 → v3 map

Reference for steps 4 to 6. The migration applies the rows marked ✓ itself; apply them by hand only where the inventory still has a hit.

### Selectors

| v2                                                                                                    | v3                                                      |     |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | --- |
| `scVestForm`, `#f="scVestForm"`                                                                       | `ngxVestForm`, `#f="ngxVestForm"`                       | ✓   |
| `validateRootForm`, `[validateRootFormMode]`                                                          | `ngxValidateRootForm`, `[ngxValidateRootFormMode]`      | ✓   |
| `formControlState`, `formErrorDisplay`, `formErrorControl` (attribute and `exportAs`)                 | `ngxControlState`, `ngxErrorDisplay`, `ngxErrorControl` | ✓   |
| `<sc-control-wrapper>`, `[scControlWrapper]`, `sc-control-wrapper` / `ngx-control-wrapper` attributes | `<ngx-control-wrapper>`, `ngxControlWrapper`            | ✓   |
| `<sc-form-group-wrapper>`, `[scFormGroupWrapper]`                                                     | `<ngx-form-group-wrapper>`, `ngxFormGroupWrapper`       | ✓   |
| a bare `ngxModel` or `ngxModelGroup` attribute                                                        | deleted                                                 | ✓   |
| `[ngxModel]="x"`, `[ngxModelGroup]="x"`                                                               | `[ngModel]="x"`, `[ngModelGroup]="x"`                   |     |
| `errorDisplayMode="on-blur"`, `[errorDisplayMode]="'on-blur'"`                                        | `'on-blur-or-submit'`, the same behavior                | ✓   |

The migration rewrites `.html` files, the `template:` of a component, a template string written in a call of `TestBed.overrideTemplate()` or of Angular Testing Library's `render()`, and selectors in `.css`/`.scss` files. `ngxModel` and `ngxModelGroup` were aliases of the directives behind `ngModel` and `ngModelGroup`; the `ngModel` next to a bare one carries the validation unchanged. Update CSS that targets removed `sc-` host classes.

### Exports

| v2                                                                                                                       | v3                                                                                                                      |     |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | --- |
| `vestForms`                                                                                                              | `NgxVestForms`                                                                                                          | ✓   |
| `ROOT_FORM_CONSTANT`                                                                                                     | `ROOT_FORM`                                                                                                             | ✓   |
| `DeepPartial<T>`, `DeepRequired<T>`                                                                                      | `NgxDeepPartial<T>`, `NgxDeepRequired<T>`                                                                               | ✓   |
| `NgxTypedVestSuite<T>`                                                                                                   | `NgxVestSuite<T>`                                                                                                       | ✓   |
| `SC_ERROR_DISPLAY_MODE_TOKEN`, `ScErrorDisplayMode`                                                                      | `NGX_ERROR_DISPLAY_MODE_TOKEN`, `NgxErrorDisplayMode`                                                                   | ✓   |
| `cloneDeep(v)`                                                                                                           | `structuredClone(v)` (global, no import)                                                                                | ✓   |
| `set(obj, path, v)`                                                                                                      | `setValueAtPath(obj, path, v)`; the migration imports it as `setValueAtPath as set`                                     | ✓   |
| `fastDeepEqual`, `shallowEqual`, `parseFieldPath`, `getFormControlField`, `getFormGroupField`, `mergeValuesAndRawValues` | the same names from `'ngx-vest-forms/internal'` (no semver guarantees), or app code                                     | ✓   |
| `FormCompatibleDeepRequired<T>`, `NgxFormCompatibleDeepRequired<T>`                                                      | express the date coercion in a schema (`z.union([z.date(), z.literal('')])`), or copy the type from the migration guide |     |
| `validateShape(...)`                                                                                                     | `toFormContract(shape)`, or let `[formContract]` take the shape directly                                                |     |

Changed by hand:

- `'on-blur'` in TypeScript, such as an `NGX_ERROR_DISPLAY_MODE_TOKEN` provider → `'on-blur-or-submit'`. The compiler does not check a `useValue`.
- `FormDirective.idle$` → the `status` and `pending` signals, or `ngForm.form.statusChanges.pipe(filter((status) => status !== 'PENDING'), distinctUntilChanged())`. Keep both operators: `statusChanges` alone also emits `PENDING`, so a `take(1)` would run before validation settles.
- `createAsyncValidator()` on `FormDirective` or `ValidateRootFormDirective` → removed without a replacement. `triggerFormValidation(path)` validates from code.
- `fieldWarnings.set(...)` or `.update(...)` → the signal is read-only. Produce the warning with a `warn()` test in the suite.

A renamed import keeps its v2 name through an alias (`ROOT_FORM as ROOT_FORM_CONSTANT`) when the file has a class member or object key of that name. Leave the alias, or rename the member and its readers together.

### Suites

A suite is done when its callback takes only the model and contains no `only()`:

```ts
// v2 (Vest 5)
const suite: NgxVestSuite<Model> = staticSuite((model, field?) => {
  only(field);
  test('email', 'Email is required', () => {
    enforce(model.email).isNotBlank();
  });
});

// v3 (Vest 6)
const suite: NgxVestSuite<Model> = create((model) => {
  test('email', 'Email is required', () => {
    enforce(model.email).isNotBlank();
  });
});
```

- ✓ `staticSuite(...)` → `create(...)`. Outside the form (server code, scripts) run it with `suite.runStatic(model)`, which is on the suite's inferred type: declare that suite `create((model: NgxDeepPartial<Model>) => { … }) satisfies NgxVestSuite<Model>`.
- ✓ Drop the `field` parameter and the `only(field)` call. The migration does both when `only` comes from `'vest'`, the callback is passed straight to `staticSuite(...)` or `create(...)`, and nothing else reads `field`.
- `suite(model, 'email')` → `suite.only('email').run(model)`, and `suite(model)` → `suite.run(model)`.
- `suite(model).done(cb)` and `promisify(suite)(model)` → `const result = await suite.run(model)`.
- `test.memo(name, msg, fn, deps)` → a plain `test(name, msg, fn)`. Keep `memo()` from `'vest/memo'` out of a suite the form runs: a run of another field skips the test, `memo()` caches that skip for the dependency values, and the check then does not run for that value while the entry is cached. Tell the user that the check now runs each time its field is validated, with a changed value or not; a cache belongs in the service that makes the request.
- Async tests: pass the `signal` from the test context into `fetch` (or `takeUntil(fromEvent(signal, 'abort'))` for RxJS) so stale requests are cancelled.

For Vest changes beyond these (enforce rules, `group`, `each`, result access), use the `vestjs` skill.

### `[formShape]`

✓ `[formShape]="shape"` → `[formContract]="shape"` on a `<form>`; the `NgxDeepRequired<T>` shape is still accepted. When the app already has a Zod/Valibot/ArkType schema for the model, pass that instead. When the contract is fixed per component, move it to `providers: [provideFormContract(shape)]` and drop the binding.

### Error reads and array keys

- `getAllFormErrors(form)` returns `{ errors, warnings }`: `all['user.name']` → `all.errors['user.name']`, and the old non-enumerable `.warnings` on an errors array → `all.warnings['user.name']`. `(errorsChange)` still emits the plain errors record.
- Array indices are dot segments everywhere the library reports a path: `errors['users[0].name']` → `errors['users.0.name']`, and touched/validated paths `contacts[0]` → `contacts.0`.

### `validationConfig`

The `[validationConfig]` binding is checked against the model, so a typo'd path is now a compile error. Annotate the object as `NgxValidationConfig<Model>` or build it with `createValidationConfig<Model>()`. Array paths need an index per array level (`'addresses.0.street'`, or `` `addresses.${i}.street` `` inline or `as const`); rewrite v2's index-free `'addresses.street'`, which never matched a control. Only paths `FieldPath<T>` cannot express at all, such as strings from a server, need a cast: `config as NgxValidationConfig<Model>`.

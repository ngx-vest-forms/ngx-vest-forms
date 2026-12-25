# Migration guide: v2.x to v3.0.0

## Peer dependency updates (required)

v3 raises the peer dependencies of `ngx-vest-forms`:

| Package | v2.x | v3.0.0 |
| --- | --- | --- |
| `@angular/core`, `@angular/forms` | `>=19.0.0` | `>=22.0.0 <23.0.0` |
| `vest` | `>=5.4.6` | `>=6.3.4 <7.0.0` |
| `rxjs` | `>=7.8.0` | `>=7.8.0` |

TypeScript ~6.0 is expected alongside Angular 22. `@standard-schema/spec` (`^1.0.0`) is installed automatically as a regular dependency.

## Upgrade steps

1. Move the application to Angular 22 first, with ngx-vest-forms still on v2. v2 accepts Angular 22, so the application builds and its tests run between the two upgrades.

   ```bash
   ng update @angular/core@22 @angular/cli@22
   ```

2. Update ngx-vest-forms. The command also raises `vest` to 6 and runs the v3 migration.

   ```bash
   ng update ngx-vest-forms@beta   # ngx-vest-forms@3 once 3.0.0 is stable
   ```

   In an Nx workspace, raise `vest` yourself: `nx migrate` does not update a peer dependency.

   ```bash
   nx migrate ngx-vest-forms@beta
   npm install vest@^6.3.4         # or pnpm add, yarn add; installs the rest too
   nx migrate --run-migrations
   ```

3. Work through the list that the migration prints. Each entry names a file, a line and the change; the sections below explain them.
4. Build, run the tests, and read [section 7](#7-other-breaking-behavioral-changes) for the changes that compile unchanged.

If v3 is already installed, install `vest@^6.3.4` when the project still has vest 5, commit, and run the migration on its own:

```bash
ng update ngx-vest-forms --migrate-only --from=2.7.0 --to=3.0.0
```

### Migrate with an AI coding agent

The `ngx-vest-forms` agent skill has a migration workflow for a coding agent such as Claude Code, Codex, Cursor or GitHub Copilot. The agent runs the same `ng update` migration, works through the list that it prints, fixes the compile errors, and checks the changes in [section 7](#7-other-breaking-behavioral-changes) against your code.

1. Commit your work, so that the upgrade is one diff that you can review and revert.
2. Install the skills in the project:

   ```bash
   npx skills add ngx-vest-forms/ngx-vest-forms --skill ngx-vest-forms
   npx skills add ngx-vest-forms/ngx-vest-forms --skill vestjs
   ```

3. Give the agent this prompt:

   ```text
   Upgrade this project from ngx-vest-forms v2 to v3.

   Load the ngx-vest-forms skill and follow its migration workflow
   (migration/SKILL.md) from the first step to the last. If the skill is not
   installed, read it at
   https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/.agents/skills/ngx-vest-forms/migration/SKILL.md

   - Run the ng update migration that the workflow names. Leave to it what it
     rewrites, and change by hand only what it lists, what the inventory
     command of the workflow finds, what the compiler reports, and an import
     or a comment that the migration left without a use.
   - Use the migration guide for the reasons behind a change:
     https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/docs/migration/MIGRATION-v2.x-to-v3.0.0.md
   - Ask me before you upgrade Angular, change what a validation rule does, or
     change what a test expects.
   - You are done when the project builds, the tests that passed on v2 pass
     again, and the inventory command of the workflow finds only expected hits.

   Report what the migration rewrote, each change you made by hand and why,
   each v3 behavior change that touches this app, and everything you left open.
   ```

Review the diff as you would review a colleague's upgrade. The agent's report names what it left open.

### What the migration rewrites

| v2 | v3 |
| --- | --- |
| `sc-` elements and attributes, `scVestForm`, `validateRootForm`, `formControlState`, `formErrorDisplay`, `formErrorControl`, in `.html` files, inline templates and test templates | the `ngx` names from [SELECTOR-PREFIX-MIGRATION.md](../SELECTOR-PREFIX-MIGRATION.md) |
| `sc-control-wrapper` and `sc-form-group-wrapper` selectors in `.css` and `.scss` files | the `ngx-` selectors |
| a bare `ngxModel` or `ngxModelGroup` attribute | removed |
| `[formShape]` | `[formContract]` |
| `'on-blur'` in an `errorDisplayMode` attribute or binding | `'on-blur-or-submit'` |
| `vestForms`, `ROOT_FORM_CONSTANT`, `DeepPartial`, `DeepRequired`, `NgxTypedVestSuite`, `SC_ERROR_DISPLAY_MODE_TOKEN`, `ScErrorDisplayMode` | the names in [section 2](#2-removed-deprecated-exports-and-aliases) |
| `set` | imported as `setValueAtPath as set`, so the calls stay as they are |
| `cloneDeep(value)` | `structuredClone(value)` |
| the six helpers in [section 4](#4-internal-helpers-moved-to-ngx-vest-formsinternal) | imported from `'ngx-vest-forms/internal'` |
| `staticSuite(...)` | `create(...)` |
| `only(field);` and the `field` parameter of the suite callback | removed |

The migration leaves these to you and lists each site: `test.memo`, `promisify`, `validateShape`, `getAllFormErrors`, `FormCompatibleDeepRequired`, a bound `[ngxModel]`, a path with a bracket index such as `'users[0].name'`, and an `only(field)` call that it cannot remove because the callback still reads `field`. It does not list a direct suite call (`suite(model, field)`), a numeric `isNotBlank` or an untyped `validationConfig`; the compiler reports those. Run your formatter and linter afterwards: the migration can leave an import that is no longer used.

### Before you run it

- Commit your work first. `ng update` stops when the repository has uncommitted changes, and a clean tree lets you read the migration as one diff and revert it with `git restore .`.
- The migration reads `.ts`, `.html`, `.css` and `.scss` files in the whole workspace, every project included. It skips `node_modules`, folders whose name starts with a dot, and `dist`, `coverage` and `tmp` at the workspace root.
- It changes text and does not type-check. The build after the migration is the check.
- You can run it again. A second run changes nothing and prints the list of manual sites again. `ng update` wants a clean repository for every run, so commit your changes first or add `--allow-dirty`.
- It adds no dependency to your project.

### What to check in the diff

- An import can keep its v2 name through an alias. `set` is always imported as `setValueAtPath as set`. A renamed export such as `ROOT_FORM_CONSTANT` becomes `ROOT_FORM as ROOT_FORM_CONSTANT` when the file also has a class member, an object key or a property with that name, because renaming those would change your own code. Rename by hand when you want the v3 name everywhere.
- In a template, `scVestForm`, `[formShape]`, `validateRootForm` and `validateRootFormMode` are renamed on a `<form>` element only. The other attributes are renamed on any element, but only in their plain form: `formControlState` yes, `[formControlState]="x"` no, because the bound form can be an input of your own component.
- `only(field)` is removed only when `only` comes from `'vest'` and the callback is passed straight to `staticSuite(...)` or `create(...)`. A callback that is declared elsewhere and passed by name stays as it is and is listed.
- In a `.ts` file, the migration rewrites three kinds of template string: the one after `template:`, the one passed to `TestBed.overrideTemplate()`, and the one passed to `render()` in a file that imports `render` from `@testing-library/angular`. The string must be written in the call itself. A v2 name in any other string is not rewritten, such as an inline `styles` entry, a template kept in a variable or a selector in `By.css('[scVestForm]')`. The migration lists the `sc` names and `[formShape]` in those strings.

### Known limits

The migration does not rewrite these. Find them with the build, or with the inventory command in the [`migration` skill](../../.agents/skills/ngx-vest-forms/migration/SKILL.md).

| Not migrated | Do this |
| --- | --- |
| An `sc` name or `[formShape]` in a string that is not one of the three template strings above: inline `styles`, a template in a variable, a selector in a test | Listed. Rename by hand |
| `validateRootForm`, `formControlState`, `formErrorDisplay` or `formErrorControl` in such a string | Not listed. Rename by hand |
| `export { vestForms } from 'ngx-vest-forms'` and `import * as vf from 'ngx-vest-forms'` | Rename the export, or the `vf.` member, by hand |
| `'on-blur'` that `[errorDisplayMode]` does not return directly: a call argument, a comparison, a value in parentheses, or an expression with a pipe | Not listed. Check by hand; strict templates report a wrong mode |
| `bind-formShape="..."`, an unquoted `#f=scVestForm`, and `class="sc-control-wrapper"` in your own markup | Rename by hand |
| A shorthand property `{ ROOT_FORM_CONSTANT }` | The migration renames it to `{ ROOT_FORM }`, key included. Write `{ ROOT_FORM_CONSTANT: ROOT_FORM }` when the key must stay |
| A local variable named `only` or `create` in a file that also imports that name from `'vest'` | The migration treats it as Vest's. Check that file in the diff |
| `test.memo` or `promisify` imported under another name | Not listed. The compiler reports it |

### Troubleshooting

| Symptom | Cause and remedy |
| --- | --- |
| `ng update` reports that the repository is not clean | Commit or stash your changes, then run it again. This also applies between the Angular update and the ngx-vest-forms update |
| `ng update ngx-vest-forms` updates nothing and prints no migration output | v3 is already installed, so there is no version step to migrate. Run the `--migrate-only` command above |
| `ng update` stops on an incompatible peer dependency | The application is not on Angular 22 yet. Finish step 1 first |
| After `nx migrate`, `package.json` still has `vest` 5 | `nx migrate` does not update a peer dependency. Install `vest@^6.3.4` |
| The list of manual sites scrolled out of the terminal | Run the `--migrate-only` command again, with `--allow-dirty` when you have uncommitted changes. It changes nothing more and prints the list |
| A file is reported as "not UTF-8 text: skipped" | Convert the file to UTF-8, or migrate it by hand |
| The build fails with TS2349, TS1320, TS2722 or TS4111 | The compiler reports these, the migration does not. See [section 1](#1-rewrite-vest-5-suites-to-vest-6-model-only-callbacks) |
| The migration changed a file that it should have left alone | Revert that file with `git restore <file>` and [open an issue](https://github.com/ngx-vest-forms/ngx-vest-forms/issues) with the input |

## 1. Rewrite Vest 5 suites to Vest 6 model-only callbacks

In v2, the directive called `suite(model, field)` and the suite callback had to call `only(field)` unconditionally. In v3, the directive focuses the field at the call site via `suite.only(field).run(model)`, so the callback takes only `model` and must not call `only()`.

```ts
// Before (v2 / Vest 5)
import { enforce, only, staticSuite, test } from 'vest';

const suite: NgxVestSuite<MyFormModel> = staticSuite((model, field?) => {
  only(field);
  test('email', 'Email is required', () => {
    enforce(model.email).isNotBlank();
  });
});

// After (v3 / Vest 6)
import { create, enforce, test } from 'vest';

const suite: NgxVestSuite<MyFormModel> = create((model) => {
  test('email', 'Email is required', () => {
    enforce(model.email).isNotBlank();
  });
});
```

- Switch `staticSuite(...)` (removed in Vest 6) to `create(...)`. For stateless server-side or script runs outside the directive, call `suite.runStatic(model)`.
- Replace a Vest 5 `test.memo(name, message, fn, deps)` call with a plain `test(name, message, fn)`. Vest 6 has `memo()` in `'vest/memo'`, but it does not fit a suite that the form runs: the form validates one field per run, a run of another field skips the test, and `memo()` caches that skip for the dependency values. The check then does not run for that value while `memo()` holds the entry. See [Remote checks and `memo()`](../COMPOSABLE-VALIDATIONS.md#remote-checks-and-memo).
- In async tests, pass Vest 6's `({ signal })` `AbortSignal` into `fetch` or RxJS `takeUntil(fromEvent(signal, 'abort'))` so stale in-flight requests cancel automatically.
- `enforce` is typed by its value in Vest 6. `isNotBlank()` exists for a string only, so `enforce(model.age).isNotBlank()` on a `number` field fails with TS2722 and TS4111. Convert the value first: `enforce(String(model.age ?? '')).isNotBlank()`.

### Code and tests that call a suite

A Vest 6 suite is an object, so a direct call fails to compile (TS2349: "This expression is not callable"). `.done()` and `promisify()` are removed.

| v2 | v3 |
| --- | --- |
| `suite(model, 'email')` | `suite.only('email').run(model)` |
| `suite(model)` | `suite.run(model)`, or `suite.runStatic(model)` for a run that keeps no state |
| `suite(model).done((result) => { ... })` | `const result = await suite.run(model);` |
| `await promisify(suite)(model)` | `await suite.run(model)` |

```ts
// Before (v2)
it('rejects a taken email', async () => {
  const result = await promisify(suite)({ email: 'taken@example.org' });
  expect(result.hasErrors('email')).toBe(true);
});

// After (v3)
beforeEach(() => suite.reset());

it('rejects a taken email', async () => {
  const result = await suite.only('email').run({ email: 'taken@example.org' });
  expect(result.hasErrors('email')).toBe(true);
});
```

- A suite that you `await` or call with `runStatic` needs the type that `create()` infers. With the annotation `const suite: NgxVestSuite<Model> = create(...)`, `await suite.run(model)` fails with TS1320 and `runStatic` does not exist. Declare such a suite with `satisfies`, which still checks it against the library: `export const suite = create((model: Model) => { ... }) satisfies NgxVestSuite<Model>;`. A factory drops its `NgxVestSuite<Model>` return type the same way.
- `create()` returns a suite that keeps its result between runs. `staticSuite` did not. Reset a suite that several tests share: `beforeEach(() => suite.reset())`.

## 2. Removed deprecated exports and aliases

v3 removes every `@deprecated` helper, constant, type alias, and `sc-` selector from v2.x, and closes a few members that v2 left public:

| Removed | Replacement | Notes |
| --- | --- | --- |
| `cloneDeep(value)` | `structuredClone(value)` | Native browser/Node API |
| `set(obj, path, value)` | `setValueAtPath(obj, path, value)` | Identical signature |
| `vestForms` | `NgxVestForms` | Same directive/component array |
| `ROOT_FORM_CONSTANT` | `ROOT_FORM` | Canonical constant |
| `DeepPartial<T>` | `NgxDeepPartial<T>` | Structurally identical |
| `DeepRequired<T>` | `NgxDeepRequired<T>` | Structurally identical |
| `NgxTypedVestSuite<T>` | `NgxVestSuite<T>` | Structurally identical |
| `FormCompatibleDeepRequired<T>`, `NgxFormCompatibleDeepRequired<T>` | Express `Date` coercion in a Standard Schema | Copy-paste fallback below |
| `[formShape]` input, `validateShape()` | `[formContract]`, `provideFormContract()`, `toFormContract()` | Accepts Standard Schema v1 or `NgxDeepRequired<T>` |
| `sc-` selectors, `SC_ERROR_DISPLAY_MODE_TOKEN`, `ScErrorDisplayMode`, `[ngxModel]`, `[ngxModelGroup]` | `ngx-` equivalents | Map in [SELECTOR-PREFIX-MIGRATION.md](../SELECTOR-PREFIX-MIGRATION.md) |
| `'on-blur'` error display mode | `'on-blur-or-submit'` | Same behavior. `ng update` renames it in `errorDisplayMode` template attributes; TypeScript reports a typed value |
| `FormDirective.idle$` | `status` / `pending` signals, or `ngForm.form.statusChanges.pipe(filter((status) => status !== 'PENDING'), distinctUntilChanged())` | `statusChanges` alone also emits `PENDING` and repeated statuses |
| `FormDirective.createAsyncValidator()`, `ValidateRootFormDirective.createAsyncValidator()` | None | Library plumbing. Use `triggerFormValidation(path)` to validate from code |
| Writes to `FormDirective.fieldWarnings` | A `warn()` test in the suite | The signal is read-only: `Signal<ReadonlyMap<string, readonly string[]>>` |

### `[formShape]` to `[formContract]`

`[formContract]` and `provideFormContract(...)` accept any [Standard Schema v1](https://standardschema.dev) schema (Zod v4, Valibot, etc.) or an `NgxDeepRequired<T>` object contract. Both are supported; the object contract needs no schema library:

```html
<!-- v2 -->
<form ngxVestForm [suite]="suite" [formShape]="myContract"></form>

<!-- v3: the same object, now an object contract -->
<form ngxVestForm [suite]="suite" [formContract]="myContract"></form>

<!-- v3: a Standard Schema the app already has (or via provideFormContract(zodSchema)) -->
<form ngxVestForm [suite]="suite" [formContract]="zodSchema"></form>
```

Dev-mode contract diagnostics consume synchronous schema results only; unknown-key warnings follow your schema's strictness (object contracts keep extra-key warnings).

### Fallback snippet for `NgxFormCompatibleDeepRequired`

If you do not move `Date` coercion into a Standard Schema (for example `z.union([z.date(), z.literal('')])`) and need the old type verbatim:

```ts
// Adapted from ts-essentials DeepRequired (MIT License).
type _Primitive = string | number | boolean | bigint | symbol | undefined | null;
type _Builtin = _Primitive | Function | Date | Error | RegExp;
type _IsNever<T> = [T] extends [never] ? true : false;
type _IsTuple<T extends ReadonlyArray<any>> = number extends T['length'] ? false : true;

export type FormCompatibleDeepRequired<T> = T extends Date
  ? Date | string
  : T extends Error
    ? Required<T>
    : T extends _Builtin
      ? T
      : T extends Map<infer K, infer V>
        ? Map<FormCompatibleDeepRequired<K>, FormCompatibleDeepRequired<V>>
        : T extends ReadonlyMap<infer K, infer V>
          ? ReadonlyMap<FormCompatibleDeepRequired<K>, FormCompatibleDeepRequired<V>>
          : T extends WeakMap<infer K, infer V>
            ? WeakMap<FormCompatibleDeepRequired<K> & object, FormCompatibleDeepRequired<V>>
            : T extends Set<infer U>
              ? Set<FormCompatibleDeepRequired<U>>
              : T extends ReadonlySet<infer U>
                ? ReadonlySet<FormCompatibleDeepRequired<U>>
                : T extends WeakSet<infer U>
                  ? WeakSet<FormCompatibleDeepRequired<U> & object>
                  : T extends Promise<infer U>
                    ? Promise<FormCompatibleDeepRequired<U>>
                    : T extends ReadonlyArray<infer U>
                      ? _IsNever<_IsTuple<T>> extends false
                        ? { [K in keyof T]-?: FormCompatibleDeepRequired<T[K]> }
                        : T extends Array<U>
                          ? Array<Exclude<FormCompatibleDeepRequired<U>, undefined>>
                          : ReadonlyArray<Exclude<FormCompatibleDeepRequired<U>, undefined>>
                      : T extends {}
                        ? { [K in keyof T]-?: FormCompatibleDeepRequired<T[K]> }
                        : Required<T>;
```

## 3. `getAllFormErrors` returns `{ errors, warnings }` and uses dotted array keys

v2 returned `Record<string, string[]>` with a non-enumerable `warnings` property attached to each array. v3 returns `{ errors, warnings }` (`NgxFormErrorsByPath`):

```ts
// Before (v2)
const all = getAllFormErrors(form);
const fieldErrors = all['user.name'];

// After (v3)
const { errors, warnings } = getAllFormErrors(form);
const fieldErrors = errors['user.name'];
const fieldWarnings = warnings['user.name'];
```

`(errorsChange)` still emits `Record<string, string[]>` (the `errors` record).

In addition, array indices in `getAllFormErrors`, `formState().errors`, `errorsChange`, and `touchedFieldPaths` / `validatedFields` now use dot notation everywhere (`users.0.name` instead of `users[0].name`).

## 4. Internal helpers moved to `ngx-vest-forms/internal`

Six `@internal` helpers moved from `'ngx-vest-forms'` to `'ngx-vest-forms/internal'` (which carries no semver guarantees):

- `fastDeepEqual`
- `shallowEqual`
- `parseFieldPath`
- `getFormControlField`
- `getFormGroupField`
- `mergeValuesAndRawValues`

`getAllFormErrors` and `NgxFormErrorsByPath` stay on `'ngx-vest-forms'`.

## 5. Strictly typed `validationConfig` and indexed array `FieldPath<T>`

- `NgxValidationConfig<T>` drops its untyped `Record<string, string[]>` branch. Invalid field paths in `[validationConfig]` now fail at compile time. Use `createValidationConfig<MyModel>()` or annotate `ValidationConfigMap<MyModel>`. For runtime-driven server paths, cast explicitly to `NgxValidationConfig<MyModel>`.
- `FieldPath<T>` and `LeafFieldPath<T>` now address array elements by index (`` `addresses.${number}.street` `` instead of `'addresses.street'`). Replace index-free array paths with indexed paths, and add `as const` when storing template-literal paths in variables.
- Internal type parameters were removed from `FieldPath<T>`, `LeafFieldPath<T>`, `ValidationConfigBuilder` methods, and `objectToArray`. Drop any explicit extra type arguments.

## 6. Wrapper ARIA, IDs, pending label, and held messages

- **ARIA form-widget roles:** `<ngx-control-wrapper>` and `ngxErrorControl` now stamp `aria-invalid` and `aria-describedby` onto elements with ARIA form-widget roles (`checkbox`, `combobox`, `listbox`, `radiogroup`, `searchbox`, `slider`, `spinbutton`, `switch`, `textbox`) and skip native inputs nested inside them. See [ADR-0010](../adr/0010-aria-association-targets-aria-form-widgets.md).
- **Per-app IDs:** If your app sets a non-default `APP_ID`, generated region IDs become `ngx-control-wrapper-<APP_ID>-0-error`. Read IDs from `FormErrorControlDirective` rather than hard-coding them.
- **Held messages while pending:** `errors()`, `warnings()`, `shouldShowErrors()`, and `shouldShowWarnings()` keep the last settled result while an async re-check is pending so live regions do not flicker or re-announce. Tests that expect an error to disappear immediately on keystroke must wait for the async check to settle.

## 7. Other breaking behavioral changes

- **Model writes emit Angular form events:** `[formValue]` sync now calls `patchValue(value)` without `{ emitEvent: false }`. Subscribers to `ngForm.form.valueChanges` / `statusChanges` fire on programmatic model writes (`(formValueChange)` still does not echo back). Model updates made inside `(formValueChange)` now win cleanly without logging `NGX-100`.
- **`objectToArray(obj, keys)` converts only listed keys:** Unlisted numeric-keyed objects stay objects unless they sit inside or contain a converted key. Add any missing keys to `keys`.
- **`NgxDeepPartial<T>` allows explicit `undefined`:** Properties are typed `prop?: X | undefined`, which aligns with `exactOptionalPropertyTypes`. Type helpers that accept partial slices as `NgxDeepPartial<X>` instead of `Partial<X>`.
- **`NgxVestSuite<T>` removes `any`:** `subscribe` returns `() => void`, `dump()` returns `unknown`, and `resume()` accepts `unknown`.
- **A Suite that throws during Root Form validation blocks submit:** v2 kept the Root Form valid when the Suite threw for `ROOT_FORM`. v3 makes the Root Form invalid with `'Validation failed'` under `ROOT_FORM` in `formState().errors`, as a field already did, and still reports the error to `ErrorHandler`. Fix the rule that throws, usually a nested read such as `model.address.street`; see [ADR 0014](../adr/0014-root-form-rule-errors-fail-closed.md).
- **A failed rule without a message blocks submit:** v2 treated a field as valid when its failed `test()` or schema rule had no message. v3 makes the field, or the Root Form, invalid with `'Validation failed'`. Give each rule its own message.
- **Root-Form Rules get the live control values:** the rules run against the `[formValue]` model with the current value of every control on top. v2 used only the `[formValue]` input, so a form without that binding ran its Root-Form Rules against an empty object.
- **`fieldBlur` reports the control's value:** `value` and `formValue` no longer hold the raw DOM string of a range input or a custom control. With `updateOn: 'submit'` the event still reads native inputs.

## 8. Key v3 additions

**Notable additions in v3:**

- `(submitSettled)` output on `<form ngxVestForm>` for async-safe submit handling (`NgxSubmitSettledEvent<T>`), plus automatic dependent revalidation before submit settles.
- `[focusFirstInvalidOnSubmit]` input (default `true`).
- `FormDirective.resetField(field)` and `FormDirective.removeField(field)` for per-field Vest 6 state management.
- `provideFormContract()` / `provideFormContractFactory()` DI helpers, `NGX_PENDING_LABEL`, and `NGX_EQUALITY_FN` tokens (see [API-TOKENS.md](../API-TOKENS.md)).
- Automatic validator attachment for Angular Signal Forms custom controls (`FormValueControl` / `FormCheckboxControl`) bound with `[ngModel]`.

## Known limitations

- **Trigger control recreation under `validationConfig`:** Destroying and recreating a trigger control with `@if` while `validationConfig` stays unchanged is not re-subscribed automatically. See [ADR-0004](../adr/0004-validation-config-trigger-control-recreation-unsupported.md).
- **Rapid trigger edits during cooldown:** Rapid trigger edits inside the 500 ms re-entry guard are deferred and replayed automatically once the cooldown ends (latest value wins). See [ADR-0003](../adr/0003-validation-config-cooldown-can-drop-rapid-input.md).

## Selector map

For the full list of removed `sc-` selectors and their replacements, see [SELECTOR-PREFIX-MIGRATION.md](../SELECTOR-PREFIX-MIGRATION.md).

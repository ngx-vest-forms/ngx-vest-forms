# Selector prefix migration: `sc-` to `ngx-`

v3.0.0 removes the legacy `sc-` selector family, unprefixed directive aliases, `[ngxModel]`/`[ngxModelGroup]` aliases, `SC_ERROR_DISPLAY_MODE_TOKEN`, and `ScErrorDisplayMode`.

`ng update ngx-vest-forms@beta` applies this map as part of the v3 migration. See the [upgrade steps](./migration/MIGRATION-v2.x-to-v3.0.0.md#upgrade-steps).

## Replacement map

| Removed (v2.x) | Replacement (v3.x) |
| --- | --- |
| `<sc-control-wrapper>` | `<ngx-control-wrapper>` |
| `[scControlWrapper]`, `[sc-control-wrapper]`, `[ngx-control-wrapper]` | `[ngxControlWrapper]` |
| `<sc-form-group-wrapper>` | `<ngx-form-group-wrapper>` |
| `[scFormGroupWrapper]` | `[ngxFormGroupWrapper]` |
| `scVestForm`, `#form="scVestForm"` | `ngxVestForm`, `#form="ngxVestForm"` |
| `validateRootForm` | `ngxValidateRootForm` |
| `validateRootFormMode` | `ngxValidateRootFormMode` |
| `formControlState`, `#s="formControlState"` | `ngxControlState`, `#s="ngxControlState"` |
| `formErrorDisplay`, `#d="formErrorDisplay"` | `ngxErrorDisplay`, `#d="ngxErrorDisplay"` |
| `formErrorControl`, `#ec="formErrorControl"` | `ngxErrorControl`, `#ec="ngxErrorControl"` |
| `ngxModel`, `ngxModelGroup` | Remove attribute (keep Angular's `ngModel` / `ngModelGroup`) |
| `SC_ERROR_DISPLAY_MODE_TOKEN` | `NGX_ERROR_DISPLAY_MODE_TOKEN` |
| `ScErrorDisplayMode` | `NgxErrorDisplayMode` |

## What the migration does

The migration reads tags and attribute names in `.html` files, in the inline `template` of a component and in a template string written in a call of `TestBed.overrideTemplate()` or of Angular Testing Library's `render()`. A template kept in a variable, or passed to `render` under another name or through a namespace such as `testingLibrary.render()`, is yours to change; see the [known limits](./migration/MIGRATION-v2.x-to-v3.0.0.md#known-limits). It reads selectors in `.css` and `.scss` files. It leaves these alone:

- an attribute value, such as `class="ngx-control-wrapper"`;
- a property of your component with one of the old names, such as `formControlState`;
- text and comments.

It removes a bare `ngxModel` or `ngxModelGroup` attribute. It lists a bound `[ngxModel]="..."` for you to replace with `[ngModel]`.

To run it again on its own:

```bash
ng update ngx-vest-forms --migrate-only --from=2.7.0 --to=3.0.0
```

## Manual follow-up

1. Replace each `[ngxModel]` or `[ngxModelGroup]` binding that the migration lists.
2. Rename the old selectors in places the migration does not read: the inline `styles` of a component, and selector strings in tests such as `querySelector('sc-control-wrapper')`. The migration lists each line of a `.ts` file that still has an `sc-` selector, `scVestForm`, `scControlWrapper` or `scFormGroupWrapper`.
3. Rebuild and run your test suite.

See [MIGRATION-v2.x-to-v3.0.0.md](./migration/MIGRATION-v2.x-to-v3.0.0.md) for the complete v3 upgrade checklist.

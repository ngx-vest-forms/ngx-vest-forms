---
name: run-examples
description: Launch the examples app and drive its forms in a browser to see ngx-vest-forms behave at runtime. Use when asked to run, screenshot or verify a change in apps/examples.
metadata:
  internal: true
---

# Run the examples app

## Launch

```bash
pnpm nx serve examples --port 4317 --host 127.0.0.1 --watch=false --output-style=stream
```

Run it in the background. Without `--watch=false` the dev server builds and then crashes with `EMFILE: too many open files, watch` inside the Claude Code sandbox. Ready line: `Local: http://127.0.0.1:4317/`. The people, username and account APIs are mocked in-app (`mockPeopleApiInterceptor`), so requests never show on the network.

## Drive

Drive the browser with `npx playwright cli` (the `playwright-cli` skill), which the pinned `playwright` package ships. Run it outside the sandbox, as for E2E.

```bash
npx playwright cli open http://127.0.0.1:4317/async-username
npx playwright cli snapshot      # element refs (e15) for click, fill, check
npx playwright cli console warning
npx playwright cli close-all
```

`.playwright/cli.config.json` selects Playwright's bundled Chromium, which the E2E tests also use, and allows requests only to `127.0.0.1:4317` and `localhost:4400`. A request to any other origin fails with `ERR_BLOCKED_BY_CLIENT`; the app mocks its APIs, so such a request is a defect. Snapshots and screenshots go to `.playwright-cli/`, which git ignores.

Routes come from `apps/examples/src/app/shared/routes.metadata.ts`.

Flows worth driving:

- Every route: load, collect `console` errors/warnings and `pageerror`, click the form's submit button empty, then check that each `[aria-invalid=true]` control has an `aria-describedby` pointing at non-empty text and that focus moved to the first invalid control.
- `validation-config-demo`: password/confirm and start/end date revalidate each other.
- `async-username`: `taken` shows "already taken" after the mock delay; switching names mid-check must not leave a stale error.
- `conditional-structure`, `purchase` (shipping toggle): hidden branches drop their keys from the Form Value panel.
- `complex-nested`, `business-hours`: add/remove rows; keys are stable and never reused (sparse keys are by design).
- `auto-save-demo`: blur saves a draft to sessionStorage and a reload restores it.
- `date-range-adapter`: toggle the approach twice, then edit one date; the other must revalidate.
- `submission-patterns`: the scenario picker covers 409/server/network errors.

The sidebar's "Form Value" panel (`h2` "Form Value" + next sibling) is the quickest way to read the model.

## Gotchas

- A Playwright `click()` adds enough delay to hide same-tick races. To probe submit timing, set values and call `button.click()` in one `page.evaluate`, as `fillAndSubmitInOneTick` in `apps/examples-e2e/helpers/form-helpers.ts` does.
- Custom controls (`custom-controls`) are only found through the wrapper's invalid class, which renders after the submit, so check focus on the _first_ submit, not a repeat.
- Stop the server and close the browser (`npx playwright cli close-all`) when done.

## E2E tests

```bash
pnpm nx run examples-e2e:e2e -- <spec> --project=chromium
```

A browser cannot start inside the Claude Code sandbox, so run this command, and `pnpm nx run ngx-vest-forms:test-browser`, outside it.

The run starts its own server, `examples:serve-static` (`vite preview` of a development build), on port 4400. Locally it reuses any server that already listens there, so a server left from an earlier run serves the old build. Before a run that must see new code, stop that server: `lsof -ti :4400` prints its process id.

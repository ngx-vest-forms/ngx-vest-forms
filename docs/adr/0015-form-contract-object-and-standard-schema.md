# The Form Contract has two supported forms: an object contract and a Standard Schema

## Status

Accepted

## Date

2026-12-09

## Context

`[formContract]` and `provideFormContract(...)` accept a Standard Schema (Zod, Valibot and others) or an `NgxDeepRequired<T>` object with a default value for every property. The `ngx-vest-forms` skill teaches both: reuse a Standard Schema the app already has, otherwise write an `NgxDeepRequired<Model>` object. About 25 files in the Examples App use the object form.

The source and the docs called the object form "legacy" or a "legacy shape". That word tells a reader the form is on its way out, which no plan says, and it conflicts with what the skill and the examples teach.

## Decision

- Both forms are supported. Neither is deprecated.
- The object form is called the "object contract" everywhere: JSDoc and docs. It is the zero-dependency option: it needs no schema library.
- A Standard Schema is the choice when the app already has one for the same model.
- `toFormContract()` stays. It wraps an object contract as a `StandardSchemaV1` value, and it still helps a migration from the removed `[formShape]` input.

## Consequences

- No runtime change and no API change.
- New docs use "object contract" and do not rank one form above the other, except to say "reuse a Standard Schema the app already has".
- A later proposal to deprecate the object contract needs its own ADR.

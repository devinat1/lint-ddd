# consistent-type-assertions

Rule id: `@typescript-eslint/consistent-type-assertions`

Group: strict-types

Applies to: `**/*.{ts,tsx}` when the strict-types group is on. Type-aware rules also need `tsconfig.eslint.json`.

`bad.ts` writes `value as string`. A type hint or `satisfies` replaces an assertion.

`good.ts` returns the value with its declared type, and keeps `as const`.

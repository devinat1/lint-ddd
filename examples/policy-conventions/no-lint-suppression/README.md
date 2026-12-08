# no-lint-suppression

Rule id: `policy/no-lint-suppression`

Group: policy-conventions

Applies to: comments in the linted project

`bad.ts` contains `eslint-disable-next-line`. `eslint-disable`, `eslint-enable`, `oxlint-disable`, and `biome-ignore` are the same comment. A reason in the comment does not allow it.

`good.ts` has no suppression comment. Turn the rule off in config when a human approves the exception. `@ts-ignore`, `@ts-expect-error`, and `@ts-nocheck` stay on `@typescript-eslint/ban-ts-comment`.

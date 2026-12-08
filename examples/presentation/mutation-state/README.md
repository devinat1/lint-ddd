# mutation-state

Rule id: `policy/mutation-state`

Group: presentation

Applies to: `src/presentation/**/*.{ts,tsx}`

`bad.tsx` stores `isSaving` with `useState`. A name that starts with `is`, then a capital letter, and ends with `ing` is the same flag (`isFooing`, `isSubmitting`). The message is: use a React Query mutation.

`good.tsx` stores `isOpen`. That name does not end with `ing`.

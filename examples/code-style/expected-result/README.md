# expected-result

Rule id: `policy/expected-result`

Group: code-style

Applies to: `src/{domain,ports,application,presentation}/**/*.{ts,tsx}`, except test files

`bad.ts` is `src/application/read_order.ts`. It uses `try`/`catch` for an expected failure. The message is: return a result for an expected failure.

`good.ts` returns a result. Adapters, composition, tooling, and tests may still `try`/`catch` when an external system throws. `throw` stays available for an unexpected failure, including inside a React Query mutation.

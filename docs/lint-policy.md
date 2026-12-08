# Lint policy

## Source and scope

These rules check a TypeScript codebase laid out as ports and adapters. Codely 4.5 is the baseline. Architecture uses `eslint-plugin-boundaries` 7. The dependency table below is the policy an adopting codebase is checked against.

The checked layers are:

| Caller | Allowed local dependencies |
| --- | --- |
| Domain | Domain |
| Ports | Domain, ports |
| Application | Domain, ports, application |
| Primary adapters | Domain, ports, application, composition; files within the same adapter |
| Secondary adapters | Domain, ports; files within the same adapter |
| Composition | Domain, ports, application, primary/secondary adapters, composition |
| Presentation | Domain, presentation, composition |
| Tests and tooling | All layers and required external modules |

Adapter directories belong under `src/adapters/primary/<adapter>/` or `src/adapters/secondary/<adapter>/`. Different adapters cannot import one another. Files in the same adapter may import one another. Source files outside the classified layers are errors. Dependencies on unclassified or ignored source are errors. Composition may select implementations; application cannot import them directly.

Product code cannot import a test or tooling file. A colocated `*.test.ts` inside a role folder is a test file, so a domain module cannot import it. Tests and tooling may still import production code.

External dependencies default to denied, except the configured role-specific lists: pure layers permit Zod; primary adapters permit Zod and Node HTTP; secondary adapters permit Zod and Node crypto; composition permits Zod; presentation permits explicitly listed React/Next entry points. An allowed package is not necessarily installed yet. We have installed lint dependencies only, not a web framework.

## Shared conventions

- `const`, no `var`/`let`, no `for`/`for-in`/`for-of`/`while`/`do…while`, no non-null assertions, literal dependency specifiers, explicit caught failures, async/await instead of promise chains. Domain, ports, application, and presentation return a result for an expected failure instead of `try`/`catch`. Adapters, composition, tooling, and tests may still `try`/`catch` an external system. `throw` stays available for an unexpected failure.
- Classify errors with an error class or code. Do not compare or search `error.message`, `err.message`, or `cause.message`.
- Product tests under `src` and `tests` are `*.test.ts` files. `*.spec.*`, `*.test.js`, and `*.test.tsx` are rejected. `tooling/tests/*.test.mjs` stays JavaScript because those tests exercise the ESLint config.
- Complexity at most 15, nesting at most 4, functions at most 60 nonblank/noncomment lines; import cycles, unused bindings and unsorted imports are errors.
- Strict type-aware safety includes unsafe assignments/calls/arguments/returns/assertions, strict boolean conditions, type-only imports/exports, and array syntax. A type assertion (`value as Type`) is rejected. `as const` stays allowed. Prefer a type hint.
- TypeScript booleans use `is`/`has`/`can`/`should` prefixes. Unused boolean parameters may add one leading underscore, such as `_isReady`; used parameters keep the normal prefix. Authored multiargument functions use a named parameter object, with the reference exceptions for externally dictated signatures.
- Ambient effects stay in the layer that owns them. Domain, ports, and application cannot use `Date`, `Math.random`, `crypto`, `fetch`, timers, `process`, `console` except `console.error`, `Buffer`, `__dirname`, `Intl`, dynamic `import()`, `require()`, or side-effect imports. `Date` is read only in a secondary adapter and passed inward as a number. Randomness and the network stay in secondary adapters. `setTimeout`, `setInterval`, and the other scheduler globals are unavailable in every layer, including adapters. In React, schedule with `useInterval` from `usehooks-ts`. Elsewhere, take a scheduler through a port. `Buffer` stays in adapters. `process` is read in composition. `console.log` and the other console methods stay in secondary adapters and composition. `console.error` may report an unexpected failure in any layer. Dynamic loads stay in adapters, composition, and presentation. `Intl` stays outside the core. `eval`, `Function`, and browser globals such as `document`, `window`, and `localStorage` are unavailable under `src/`. Presentation may import `usehooks-ts` and `@tanstack/react-query`.
- The domain is synchronous: no `async`, `await`, generators, or `Promise`. Ports may return `Promise`. Application may await them.
- A port file holds types, interfaces, and values such as a generated Zod schema. A function there is allowed only as a call argument, so a schema refinement can sit next to the contract.
- An application file exports at most one function, and that function takes one object parameter. Helpers stay unexported.
- Domain, ports, and application name their own exports. They do not use `export default`, `export *`, or `export { ... } from`.
- A class in domain or application extends `Error` or a name ending in `Error`. Ports declare no classes. The core does not construct built-in errors such as `Error` or `TypeError`. Enums and namespaces are string unions.
- Domain and port property signatures, index signatures, mapped types, class fields, parameter properties, arrays, and tuples are readonly.
- Explicit empty-array comparisons, immutable array transformations and no mutation of function parameters.
- Source messages/errors use named constants or constant message objects in the smallest scope that uses them. Function-local message objects are allowed; inline message objects in calls or returns are not. Source numeric values use explanatory constants. JSON input must pass through a concrete Zod schema; importing Zod is allowed but it has not been installed for this step. Hand-written Zod factories are rejected outside a `*.generated.ts` file. Payload types in `*.types.ts` are a convention this package does not check, because a linter cannot tell which types are external payloads.
- Annotated `@nullable` optional domain/port fields explicitly include null.
- JSX uses div/span for layout/prose, native accessible controls, ternaries, no inline styles, no margins, even Tailwind spacing and no provably redundant breakpoints. Tailwind is not installed yet. Presentation code does not call `useImperativeHandle`. `useRef` holds a DOM element. A `useState` flag named like `isSaving` or `isFooing` is a React Query mutation instead.
- TODOs use `TODO(cleanup):` with a reason; literal log messages end with periods. Comments that contain `eslint-disable`, `eslint-enable`, `oxlint-disable`, or `biome-ignore` are rejected. A reason in the comment does not allow the bypass. Turn the rule off in config when a human approves the exception. `@ts-ignore`, `@ts-expect-error`, and `@ts-nocheck` stay on `@typescript-eslint/ban-ts-comment`.
- TypeScript and JavaScript use single quotes and two-space indentation. A string that contains `'` may use double quotes. File stems are `snake_case`, including `.test.ts` and bracket route names. Folders may contain `_`.
- Google checks that this package adds stay on even where they are stricter than the Google TypeScript guide: `const` only, no `for`, no non-null assertions, and the other bans already listed.
- NASA Power of 10, as far as it can be checked in TypeScript: no labels or direct/same-file recursion. Functions stay within 60 lines, bindings use the smallest block, non-void calls including `await` are used, and a member read stops at one level (`a.b`, not `a.b.c`). When the const-only syntax policy is disabled, `while` and `do` loops must count toward a numeric literal or a constant initialized with one. Otherwise these loops are forbidden and the bounded-counter check is inactive. Array methods stay; their bound is the receiver's length. There is no assertion quota. Strict-types already rejects a type assertion, except `as const`.

Explicit rule entries in `off` override inherited presets for every authored JavaScript and TypeScript file type.

## Verification

`npm run check` runs policy regression tests, lint over all authored code, then TypeScript checking (including custom rules).

The policy tests create temporary typed fixtures in the real layer paths, invoke the actual root ESLint configuration, and remove their files afterward. The tests reject parser failures and check exact rule IDs so a parse error or unresolved import cannot masquerade as a successful boundary check. Tests cover domain/application/port separation, composition wiring, both adapter roles, independent adapter isolation, presentation dependencies, type-only and dynamic dependencies, core external imports, unknown files, general conventions, JSX rules, product test filenames, error-message classification, colocated test imports, ambient effects by layer, a synchronous domain, port contracts, use-case shape, direct core exports, domain error classes, readonly domain models, type assertions, expected-failure results, generated Zod schemas, timers, `console.error`, presentation hooks, and lint suppression comments.

## Limits and deliberate omissions

- Dependency checks are not a runtime sandbox. They do not prove that a function implements its port (TypeScript checks assignments) or that a module contains the right business logic.
- Ambient-effect checks do not see a clock, random source, or other effect captured in a callback that was created in an allowed layer and passed into the core.
- Next-specific lint rules and browser/server component boundaries are omitted. `policy/ambient-effects` rejects browser globals under `src/`. Presentation rejects `useImperativeHandle`, a `useRef` that is not a DOM element, and a `useState` flag whose name matches `isSaving` or `isFooing`.
- No Prisma, deployment, shared-contract package, blog/wiki ownership or repository-specific filesystem allowlist is copied. The ReadyMeet `insufficient_credits` selector is one of those shared-contract rules and is not copied. Unknown source files are checked by ESLint, but empty directories and symlinks are not policed by a separate folder checker.
- Next route-signature exceptions and `Response.json` / `NextResponse.json` carve-outs are not copied. Proxy Node built-in allowlists and package-captured element patterns are not copied. Tailwind checks stay enabled.
- Static Tailwind and JSON validation analysis retains the conservative proof limits of the reference implementations.

## Dependency security

At setup, `npm audit` reports six high-severity development dependency findings propagated from the braces/micromatch chain through Codely/check-file and boundaries. The braces advisory includes the currently installed latest 3.0.3. Suggested automated fixes downgrade the shared presets/plugins to incompatible older major versions; no force downgrade was applied. These are lint-tool dependencies. Passing lint does not mean the dependency graph is audit-clean.

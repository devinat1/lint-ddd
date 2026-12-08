# generated-schema

Rule id: `policy/generated-schema`

Group: validation

Applies to: `src/**/*.{ts,tsx}`, except `*.generated.ts` and test files

`bad.ts` calls `z.object` and `z.string`. A named factory import such as `import { object } from "zod"` is the same violation. `.parse`, `.safeParse`, `.refine`, `.superRefine`, and `.transform` on an existing schema stay legal.

`good.ts` is `order.generated.ts`. The factory calls live in that file. Define the payload type in a `*.types.ts` file. This package does not check that filename, because it cannot tell which types are external payloads. This package does not install Zod.

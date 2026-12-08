# dom-ref

Rule id: `policy/dom-ref`

Group: presentation

Applies to: `src/presentation/**/*.{ts,tsx}`

`bad.tsx` stores a number in `useRef`. `React.useRef` is the same call.

`good.tsx` types the ref as `HTMLDivElement` and passes it to `ref`. A binding passed to a JSX `ref` attribute is also allowed when the type argument is omitted. A union with `null` or `undefined` stays allowed.

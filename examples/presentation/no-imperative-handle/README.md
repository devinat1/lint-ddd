# no-imperative-handle

Rule id: `policy/no-imperative-handle`

Group: presentation

Applies to: `src/presentation/**/*.{ts,tsx}`

`bad.tsx` calls `useImperativeHandle`. `React.useImperativeHandle` is the same call. Refactor the component and use state.

`good.tsx` renders a `div`.

---
"@murky-web/oxlint-plugin-solid": minor
---

Add `solid/no-store-mutation-outside-setter` from eslint-plugin-solid 0.20.1: it
reports writes to a store's or projection's read proxy (`store.count++`,
`store.items.push(x)`), which Solid drops silently, and also covers
`createOptimisticStore`.

Add `solid/prefer-onSettled-for-side-effects` from eslint-plugin-solid 0.20.1:
it reports timers, `window`/`document` listeners and observers started directly
in a component body, which runs during setup and on the server, and points to
`onSettled`.

Add `solid/no-unused-signal` from eslint-plugin-solid 0.20.1: it reports signal,
store and optimistic tuples whose setter is never called (with a suggestion to
turn a literal signal into a constant accessor) or whose value is never read,
and also covers `createOptimisticStore`.

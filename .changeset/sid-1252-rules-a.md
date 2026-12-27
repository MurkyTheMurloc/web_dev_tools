---
"@murky-web/oxlint-plugin-solid": minor
---

Add `solid/no-store-mutation-outside-setter` from eslint-plugin-solid 0.20.1: it
reports writes to a store's or projection's read proxy (`store.count++`,
`store.items.push(x)`), which Solid drops silently, and also covers
`createOptimisticStore`.

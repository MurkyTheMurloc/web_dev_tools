---
"@murky-web/oxlint-plugin-solid": minor
---

Add `solid/no-boolean-enumerated-attribute` from eslint-plugin-solid 0.20.1: it
reports boolean values on enumerated attributes such as `draggable` and
`aria-expanded`, where `false` removes the attribute instead of writing
`"false"`.

Add `solid/prefer-structured-class` from eslint-plugin-solid 0.20.1: it reports
class strings built by hand on `class` and points to the array/object forms
Solid 2.0 accepts.

Add `solid/removed-api` from eslint-plugin-solid 0.20.1: it reports Solid 1.x
APIs that Solid 2.0 removed or renamed (`createResource`, `onMount`, `Suspense`,
`solid-js/web`, `solid-js/store`, `Context.Provider` and more) and names the 2.0
replacement, with a fix where the rename is safe.

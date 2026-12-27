---
"@murky-web/oxlint-plugin-solid": minor
---

Add `solid/no-boolean-enumerated-attribute` from eslint-plugin-solid 0.20.1: it
reports boolean values on enumerated attributes such as `draggable` and
`aria-expanded`, where `false` removes the attribute instead of writing
`"false"`.

---
"@murky-web/oxlint-plugin-solid": minor
---

New rule `solid/no-accessor-as-prop` (ported from eslint-plugin-solid 0.20.1):
reports an uncalled signal accessor or other function passed as a value
attribute of a DOM element, with a suggestion to call it.

New rule `solid/no-restated-default-options` (ported from eslint-plugin-solid
0.20.1): reports and removes a `keyed` prop on `<For>`, `<Show>` or `<Match>`
that only restates the default.

New rule `solid/action-yield-after-await` (ported from eslint-plugin-solid
0.20.1): reports an `await` in an `action` generator that is not followed by a
bare `yield;`, and inserts it where that is safe.

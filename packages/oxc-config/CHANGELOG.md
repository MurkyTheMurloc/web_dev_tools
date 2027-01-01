# @murky-web/oxc-config

## 0.6.0

### Minor Changes

- e4497c7: The Solid preset turns on the nine rules
  `@murky-web/oxlint-plugin-solid` ported from eslint-plugin-solid 0.20.1, all
  as errors: `action-yield-after-await`, `no-accessor-as-prop`,
  `no-boolean-enumerated-attribute`, `no-restated-default-options`,
  `no-store-mutation-outside-setter`, `no-unused-signal`,
  `prefer-onSettled-for-side-effects`, `prefer-structured-class` and
  `removed-api`.

### Patch Changes

- Updated dependencies [5bab8c0]
- Updated dependencies [64a3cb8]
- Updated dependencies [62fbdd7]
    - @murky-web/oxlint-plugin-solid@1.8.0

## 0.5.0

### Minor Changes

- baaa8a4: Enable `typebuddy/no-double-type-assertion` and
  `typebuddy/no-ignored-result` in the shared typebuddy lint preset and bump
  `@murky-web/typebuddy` to `^3.3.0`.

## 0.4.0

### Minor Changes

- 7780166: Add `@murky-web/oxlint-plugin-hono` (prefix `hono`) with Hono
  correctness rules and agent-ready diagnostics, and wire it into
  `@murky-web/oxc-config` via `linting/hono.jsonc` and `plugins/hono.mjs`.

    Rules included:
    - `hono/no-unused-context-response` (`error`)
    - `hono/no-multiple-next` (`error`)
    - `hono/no-duplicate-path-params` (`error`)
    - `hono/no-duplicate-routes` (`error`)
    - `hono/param-name-mismatch` (`error`)
    - `hono/global-middleware-placement` (`error`)
    - `hono/no-commented-out-route` (`warn`)
    - `hono/no-process-env` (`off`, opt-in for edge runtimes)
    - `hono/prefer-http-exception` (`off`, opt-in)

### Patch Changes

- Updated dependencies [7780166]
    - @murky-web/oxlint-plugin-hono@0.1.0

## 0.3.0

### Minor Changes

- 7142cb1: `linting/typebuddy.jsonc` turns on `typebuddy/prefer-guards` as an
  error: native checks that are exactly a typebuddy guard (`x === null`,
  `typeof x === "string"`, `x instanceof Error`, …) are reported and `--fix`
  rewrites them to the guard. It needs `@murky-web/typebuddy` with the rule,
  which the dependency range picks up with this release.

### Patch Changes

- Updated dependencies [df22753]
- Updated dependencies [e6880e7]
    - @murky-web/typebuddy@3.2.0

## 0.2.1

### Patch Changes

- 439f707: `.oxlintrc.jsonc` loads its four JS plugins through `plugins/*.mjs`
  instead of by package name. With an isolated install (bun workspaces, pnpm)
  the plugins are dependencies of oxc-config and are not in the project's
  `node_modules`, and oxlint resolved the names from there:
  `Failed to load JS plugin: @murky-web/oxlint-plugin`. The entry files
  re-export each plugin and are found by relative path; their imports resolve
  from oxc-config's real location.

## 0.2.0

### Minor Changes

- 04fc247: `.oxlintrc.jsonc` is the full stack now: besides the built-in plugins
  it extends `linting/murky.jsonc`, `linting/solid.jsonc`,
  `linting/typebuddy.jsonc` and `linting/simplelog.jsonc` and loads their
  plugins through `jsPlugins`. An app extends this one file and adds only its
  own rules. The four plugins (`@murky-web/oxlint-plugin`,
  `@murky-web/oxlint-plugin-solid`, `@murky-web/typebuddy`,
  `@murky-web/simplelog`) are dependencies of this package, because oxlint
  resolves `jsPlugins` from the config file.

    The built-in-only config moved to `.oxlintrc.base.jsonc`, for libraries the
    stack depends on; `.oxlintrc.typebuddy.jsonc` and
    `.oxlintrc.simplelog.jsonc` extend it.

    `oxlint-tsgolint` (>=7.0.2007, the range oxlint itself names) is a peer
    dependency now: the type-aware rules of the stack need it, and the package
    manager says so on install instead of the first lint run failing.

### Patch Changes

- 5b98ac6: `import/group-exports` and `import/exports-last` are off: exports
  stay at the declaration (`export function a() {}`), the common style, instead
  of one export list at the end of the file.
- 2ce6ef6: New rule set `linting/murky.jsonc` for `@murky-web/oxlint-plugin`: it
  turns on `murky/prefer-string-raw` and switches `unicorn/prefer-string-raw`
  off, so a plain literal with escaped backslashes at module load is no longer
  reported (`String.raw` there is a call a bundler cannot drop from client
  chunks). `unicorn.jsonc` keeps unicorn's rule for projects without the plugin.
- Updated dependencies [e49bae8]
    - @murky-web/oxlint-plugin@0.1.0

## 0.1.2

### Patch Changes

- 44e266b: `eslint/no-magic-numbers` ignores `-1`, `0`, `1` and `2`, default
  values, class field initial values, enum values, numeric literal types,
  readonly class properties and type indexes. Array indexes stay reported
  (`match[3]` should be a named capture group or a destructured name), and so do
  `1000`, `60` and `24`, which belong in named constants with their unit.
- 4ab6334: New rule `solid/no-magic-numbers`, a fork of eslint's
  `no-magic-numbers` with the same options. Its message names the number with
  its code and the constant to write (`const RETRY_DELAY_MS = 1000;` at module
  scope, used as `setTimeout(retry, RETRY_DELAY_MS)`), with a unit when the code
  shows one, and a named capture group for `match[3]`. The new option
  `allowHttpStatusCodes` allows 100-599 only where the number is an HTTP status:
  Hono's `c.json(body, 404)` and its siblings, `c.status(404)`,
  `new HTTPException(404)`, `{ status: 404 }` and `res.status === 404`.

    `oxc-config` switches `eslint/no-magic-numbers` off and turns
    `solid/no-magic-numbers` on in `linting/solid.jsonc` with the same options,
    without `allowHttpStatusCodes`.

## 0.1.1

### Patch Changes

- 6747c1e: Republish through CI with trusted publishing and provenance. The
  hand-published 0.1.0 has registry metadata but no downloadable tarball.

## 0.1.0

### Minor Changes

- 0190192: New package: the shared oxfmt and oxlint configuration, so projects
  extend it from node_modules instead of keeping a copy.
- b84462f: Every rule is named with its plugin prefix. Bare names made oxlint
  pick one plugin per name: `no-nested-ternary`, `no-lonely-if` and
  `typescript/prefer-string-starts-ends-with` were switched off by unicorn's
  "off", the typescript versions of `require-await`, `no-implied-eval`,
  `prefer-promise-reject-errors` and `no-namespace` and the unicorn versions of
  `prefer-includes` and `prefer-spread` never ran, and 14 vitest rules
  (`expect-expect`, `no-focused-tests`, `valid-expect`, ...) resolved to the
  unloaded jest plugin. All of them are on now. `bun run test` in the package
  fails on a bare rule name.

    `solid/no-proxy-apis` is off: it is meant for targets without Proxy and
    reported every `createStore`. jsx-a11y treats Solid's `for` like `htmlFor`.

    `prefer-destructuring` is off: destructuring props or a store copies the
    value once and drops reactivity.

    In `*.tsx`/`*.jsx`, `typescript/explicit-function-return-type` is off:
    Solid's docs write derived values as un-annotated accessors
    (`const total = () => props.price * props.qty`). Exports keep
    `explicit-module-boundary-types`.

    New rule `solid/typed-merge-defaults`, enabled in oxc-config: an object
    literal passed to `merge` needs `satisfies Partial<Props>` (or `as const`),
    because a plain literal widens `"primary"` to `string` and
    `as Partial<Props>` makes the defaults optional again.

    In `*.tsx`/`*.jsx`, `eslint/no-ternary` is off: Solid evaluates a ternary in
    an attribute or child reactively, and the compiler memoizes element
    branches. `no-nested-ternary` and `no-unneeded-ternary` stay on.

- 96942c3: Reads after an `await` are reported once, by `reactive-async`, and
  only for a source first read after the first `await` or `yield`, as Solid's
  runtime does; `reactivity` no longer reports them a second time. The hint now
  recommends reading before the first `await` or reading every input
  synchronously in a helper call, never `untrack()`. New rule
  `no-single-arg-create-effect` from eslint-plugin-solid 0.20.1 replaces the
  "should not be async" report on a single-function `createEffect`; an async
  compute in `createEffect(compute, apply)` stays allowed.
- 0f16479: New rule `solid/function-size`: eslint's `max-lines-per-function`
  count (blank and comment lines don't count, IIFEs count on their own) with a
  message that says what to extract and where. Components (a PascalCase function
  with JSX in a `.tsx`/`.jsx` file) get `maxComponent`, `createX`/`useX`
  primitives and other functions get `max`, each with its own message. Every
  message allows keeping a cohesive unit whole with a one-line comment above it
  and rules out `// oxlint-disable`.

    `oxc-config` warns instead of erroring on size and complexity:
    `solid/function-size` at `{ "max": 60, "maxComponent": 80 }` replaces
    `eslint/max-lines-per-function` (now off), `eslint/complexity` drops from 30
    to 20, and `eslint/max-lines` drops from 1000 to 400 code lines
    (`skipBlankLines`, `skipComments`). `**/*.generated.*` files are exempt from
    all three.

- 3a90ddb: Two rules from eslint-plugin-solid 0.20.1, enabled in oxc-config:
  `no-module-scope-reactive-primitive` (reactive state at module scope is shared
  by every SSR request) and `no-write-in-pure-computation` (setters in
  `createMemo`, the compute half of `createEffect`, or a component body).

### Patch Changes

- 8947b21: `unicorn/no-useless-undefined` is off and
  `typebuddy/no-useless-undefined` is on in `linting/typebuddy.jsonc`. The fork
  keeps `let x: Optional<T> = undefined`, which the unicorn rule reported
  although `eslint/init-declarations` wants every `let` initialized.
- a738651: `eslint/require-await` is off in favour of
  `typescript/require-await`, which lets an async function that returns a
  promise do without `await`: in `.ts`,
  `createMemo(async () => fetchUser(id()))` now passes both it and
  `typescript/promise-function-async`. `.tsx` keeps `promise-function-async`
  off, so the docs' `createMemo(() => fetchUser(id()))` stays allowed there.
  `reactive-async`'s `return await` fix keeps `async` in `.ts` and drops it in
  `.tsx`.

    In `*.tsx`/`*.jsx`, `eslint/no-void` allows `void` as a statement, so a
    handler can start an action, `onClick={() => { void save(); }}`, without
    tripping `no-floating-promises` or `no-misused-promises`.

    `typescript/prefer-readonly-parameter-types` is off: it demands deep
    readonly on every parameter and reports `Readonly<T>`, `ReadonlyMap` and
    service objects (loggers, the Hono app, caches) that cannot be readonly.

- 2ca2286: Effect rules built from the Solid 2.0 effect docs, documented in
  `docs/solid-2-effects.md`, which the effect rules now link to.

    - New rule `solid/no-cleanup-in-effect-apply`: `onCleanup` in an effect
      function (NO_OWNER_CLEANUP, the cleanup never runs) or in an `onSettled` /
      `createTrackedEffect` callback (CLEANUP_IN_FORBIDDEN_SCOPE). Suggests
      `return fn` in place of a trailing `onCleanup(fn)`. On in `oxc-config`.
    - `solid/no-react-deps` no longer autofixes an effect into
      `createEffect(fn, )`, which threw MISSING_EFFECT_FN. It also covers
      `createRenderEffect` and arrays in the third argument, suggests the
      two-phase split `createEffect(() => ({ a: a() }), ({ a }) => { … })` and
      `onSettled` for `[]`, and autofixes a memo only when its function reads
      every dependency.
    - `solid/no-setter-in-effect` also reports an effect function that writes a
      signal or store its compute function reads (EFFECT_WRITES_OWN_SOURCE), and
      its relay messages name the docs' fixes: a plain function or `createMemo`,
      a writable derivation, or an async memo under `<Loading>`.

- 13af934: New rule `solid/filename-matches-export` for `.tsx`/`.jsx` files: a
  file that exports a component is named after it in PascalCase (`Navigate.tsx`
  exports `Navigate`, a default export wins), and a file without a component
  stays snake_case (`solid_ssr_renderer.tsx`). `index.tsx` is always allowed;
  the `ignore` option (default `["**/pages/**", "**/routes/**"]`) skips route
  folders. No autofix. `oxc-config` turns it on for `*.tsx`/`*.jsx` and lets
  `unicorn/filename-case` accept snakeCase and pascalCase there; `.ts` files
  stay snakeCase.
- 978b39e: New rule `solid/no-unassigned-vars`, ported from eslint-plugin-solid
  0.20.1: eslint's `no-unassigned-vars`, except that `ref={el}` and `ref={el!}`
  count as an assignment. A bare `el` in a `ref={[…]}` array is left to
  `solid/prefer-ref-shorthand`. `oxc-config` turns it on for `*.tsx`/`*.jsx` in
  place of `eslint/no-unassigned-vars`, which stays on for everything else.
- dfa9f20: Two rules for Solid 2.0 refs.

    - New rule `solid/init-declarations`: eslint's `init-declarations`
      ("always"), except for a `let` that a `ref` assigns
      (`let el!: HTMLDivElement;` with `ref={el}`, or `el = node` in a ref
      callback). `oxc-config` turns it on for `*.tsx`/`*.jsx` in place of
      `eslint/init-declarations`, which stays on for everything else.
    - New rule `solid/prefer-ref-shorthand`: autofixes a ref callback that only
      stores the element, `ref={(node) => { el = node; }}`, to `ref={el}`, and
      reports a bare variable in a `ref={[…]}` array, which Solid never assigns,
      with the suggestion `(node) => { el = node; }`. On in `oxc-config`.

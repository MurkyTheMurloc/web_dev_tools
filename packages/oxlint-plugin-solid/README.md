# @murky-web/oxlint-plugin-solid

Workspace-Paket fuer den lokalen Oxlint-JS-Plugin-Port der Solid-Regeln.

Es enthaelt die Solid-Regeln lokal im Paket und erweitert den Upstream-Satz um
projektspezifische Regeln wie `solid/prefer-arrow-components`.

Die Regelmodule unter `src/rules/` sind aus dem Upstream-Quellstand abgeleitet
und laufen ohne `eslint-plugin-solid` als Zielprojekt-Dependency.

Das Paket zieht auch ESLint selbst nicht mehr nach. Die Regeln sind schlichte
Objekte, wie Oxlint sie erwartet -- der `createRule`-Wrapper aus
`@typescript-eslint/utils` war nur eine TypeScript-Typhilfe und ist entfallen.
Geblieben sind fuenf AST-Helfer, die jetzt direkt aus
`@eslint-community/eslint-utils` kommen, statt die komplette
TypeScript-ESLint-Toolchain in den Baum jedes Konsumenten zu ziehen.

Aktuell sind enthalten:

- die Regeln von `eslint-plugin-solid` 0.14.5; was Upstream bis 0.20.1
  dazugebaut hat, fehlt teils (`bun upstream/run.mjs` zeigt den Abgleich)
- die zusaetzlichen Projektregeln `solid/prefer-arrow-components`,
  `solid/no-setter-in-effect` (meldet Effects, die nur in ein Signal oder einen
  Store schreiben, statt den Wert abzuleiten -- und Effects, die etwas awaiten
  und das Ergebnis zurueckschreiben, statt es aus einer Derivation zu liefern)
  `solid/no-untracked-effect-read` (meldet reaktive Reads in der apply-Phase
  eines zweiphasigen `createEffect`, die dort nicht tracken),
  `solid/no-cleanup-in-effect-apply` (siehe unten) und
  `solid/no-owned-primitives-in-ref` (meldet `createEffect`/`onCleanup` und
  Verwandte in einem Ref-Callback -- der laeuft ohne Owner, nichts raeumt sie je
  wieder ab), `solid/reactive-async`, `solid/no-server-import-in-client` und
  `solid/strict-void-return` (siehe unten)
- `solid/prefer-destructuring`, ein Fork von eslints `prefer-destructuring`: er
  verlangt Destructuring wie das Original, nur nicht aus `props`, dem ersten
  Parameter einer Komponente und Ergebnissen von `createStore`,
  `createProjection`, `createOptimisticStore`, `merge` und `omit`. Dort kopiert
  Destructuring den Wert einmal und verliert die Reaktivitaet.
- `solid/typed-merge-defaults`: verlangt `satisfies Partial<Props>` (oder
  `as const`) an Objekt-Literalen in `merge`/`mergeProps`. Ohne werden Literale
  zu `string` aufgeweitet, und `as Partial<Props>` macht die Defaults wieder
  optional. `omit` behaelt seine Typen und braucht nichts.
- `solid/no-module-scope-reactive-primitive` aus eslint-plugin-solid 0.20.1
  (meldet `createSignal`, `createStore` und Verwandte auf Modul-Ebene: beim SSR
  teilen sich alle Requests diesen Zustand) und
  `solid/no-write-in-pure-computation` (meldet Setter in `createMemo`, in der
  Compute-Phase von `createEffect` und im Component-Body)
- aus eslint-plugin-solid 0.20.1 ausserdem
  `solid/no-store-mutation-outside-setter` (meldet Schreibzugriffe auf den
  Read-Proxy eines Stores oder einer Projection, `store.count++`,
  `store.items.push(x)`: Solid verwirft sie ohne Fehler; Aenderungen gehen nur
  ueber den Draft im Setter), `solid/no-unused-signal` (meldet Signal-, Store-
  und Optimistic-Tupel, deren Setter nie aufgerufen oder deren Wert nie gelesen
  wird) und `solid/prefer-onSettled-for-side-effects` (meldet
  `setInterval`/`setTimeout`, `window`-/`document.addEventListener` und Observer
  direkt im Component-Body, also in einer Funktion mit eigenem JSX, auch in
  verschachtelten Returns: sie laufen beim Setup, auch auf dem Server; sie
  gehoeren in `onSettled`. Ein PascalCase-Name ohne JSX ist keine Komponente,
  ein Handler oder ein `onSettled`-/Effect-Callback auch dann nicht, wenn er JSX
  erzeugt)
- `solid/no-accessor-as-prop` aus eslint-plugin-solid 0.20.1: meldet einen nicht
  aufgerufenen Accessor (`createSignal`, `createOptimistic`, `createMemo`,
  `createDeferred`, `children`) oder eine andere Funktion als Wert-Attribut
  eines DOM-Elements (`<div title={count} />` rendert den Quelltext der
  Funktion); Vorschlag `title={count()}`. Die Attribute `ref`, `children` und
  `on*` bleiben erlaubt, ebenso ein lokal ueberschattetes `createSignal`.
- `solid/no-restated-default-options` aus eslint-plugin-solid 0.20.1: meldet
  `keyed`, wenn es nur den Default wiederholt (`<For keyed>`,
  `<Show keyed={false}>`, `<Match keyed={false}>`), und entfernt es per `--fix`.
  Eine lokale Komponente gleichen Namens bleibt unberuehrt, ebenso `keyed` nach
  einem Spread (`<Show {...props} keyed={false}>` ueberschreibt `props.keyed`).
- `solid/action-yield-after-await` aus eslint-plugin-solid 0.20.1: in
  `action(async function* () { ... })` laeuft der Code nach einem `await`
  ausserhalb der Transaktion der Action, bis ein nacktes `yield;` sie wieder
  betritt. Gemeldet wird jedes `await` ohne direkt folgendes `yield;` (erlaubt
  ist auch `yield await x`); bei einer einfachen Anweisung
  (`const r = await api();`) fuegt `--fix` das `yield;` ein. Erkannt wird nur
  `action` aus `solid-js` oder `@solidjs/*`, nicht Upstreams
  `settings.solid.moduleSources`.
- aus eslint-plugin-solid 0.20.1: `solid/no-boolean-enumerated-attribute`
  (meldet `draggable={false}`, `aria-expanded={false}` und andere boolesche
  Werte an Attributen, die String-Tokens erwarten: Solid entfernt das Attribut
  bei `false`, statt `"false"` zu schreiben) und `solid/prefer-structured-class`
  (meldet von Hand gebaute Klassen-Strings wie `"btn " + (active() ? "on" : "")`
  an `class`; Solid 2.0 nimmt Arrays und Objekte und schaltet einzelne Klassen)
  und `solid/removed-api` (meldet Solid-1.x-APIs, die 2.0 entfernt oder
  umbenannt hat, etwa `createResource`, `onMount`, `Suspense`, `solid-js/web`,
  `solid-js/store` samt Typ- und Namespace-Importen und `<Ctx.Provider>`, mit
  der 2.0-Form im `Fix:`; `classList` meldet weiter `solid/prefer-class-object`)
- `solid/init-declarations`, `solid/no-unassigned-vars` und
  `solid/prefer-ref-shorthand` fuer Refs (siehe unten)
- `solid/filename-matches-export` fuer Dateinamen (siehe unten)
- `solid/function-size` fuer die Laenge von Funktionen (siehe unten)
- `solid/no-magic-numbers`, ein Fork von eslints `no-magic-numbers` (siehe
  unten)
- ein Test-Harness, der die exportierte Rule-Surface und echte Diagnostik gegen
  Temp-Projekte prueft

Das Paket wird als normale Dependency installiert und in der
Oxlint-Konfiguration als JS-Plugin geladen:

```jsonc
{
    "jsPlugins": ["@murky-web/oxlint-plugin-solid"],
    "rules": {
        "solid/reactivity": "error",
        "solid/prefer-arrow-components": "error"
    }
}
```

Die Regeln heissen `solid/<name>`. Welche Regeln dieses Repo selbst einschaltet,
steht in `packages/oxc-config/linting/solid.jsonc`.

## Regeln fuer das Solid-2.0-Modell

Die drei Regeln arbeiten ohne Typinformation, nur mit Syntax und Scope. Sie sind
in `packages/oxc-config/linting/solid.jsonc` aktiv und ersetzen dort fuer
`*.tsx`/`*.jsx` die Typ-Regeln `typescript/promise-function-async` und
`typescript/strict-void-return`.

### `solid/reactive-async`

In einer reaktiven Berechnung liest Solid ein zurueckgegebenes Promise wie einen
Wert. In `.tsx`/`.jsx` braucht `createMemo(() => getProduct(props.id))` deshalb
kein `async`; in `.ts` verlangt `typescript/promise-function-async` es, also
`createMemo(async () => getProduct(props.id))`, und `typescript/require-await`
laesst das ohne `await` zu. Geprueft werden die Callbacks von `createMemo`,
`createDeferred`, `createSignal(fn)`, `createStore(fn)`, `createProjection`,
`createOptimistic`, `createOptimisticStore`, `dynamic`, `dynamicComponent` und
die Compute-Phase des zweiphasigen `createEffect`/`createRenderEffect`. Die
empfohlene Form liest alle Inputs synchron und lagert das Async in einen Helfer
aus: `createMemo(() => load(id(), lang()))`.

Gemeldet wird

- eine Quelle (Aufruf eines Signals oder Memos, `props.x`, Property-Read eines
  Stores), die erst nach dem ersten `await` oder `yield` im selben Callback
  gelesen wird: Solid meldet das im Dev-Build als `UNTRACKED_READ_AFTER_AWAIT`,
  sie wird nie eine Dependency. Wie zur Laufzeit zaehlt nur der erste Read: eine
  Quelle, die schon vor dem `await` gelesen wurde, darf danach wieder gelesen
  werden. Lies den Wert vor dem `await` in eine lokale Variable, nicht mit
  `untrack()`. `solid/reactivity` meldet diese Reads nicht noch einmal.
- ein `async`-Callback, dessen einziges `await` ein `return await x` ist: das
  `await` weglassen und das Promise zurueckgeben, in `.tsx` auch das `async`, in
  `.ts` bleibt es stehen (siehe oben). Innerhalb von `try` bleibt `return await`
  erlaubt, weil es das `catch` erst moeglich macht.

Grenzen: Reads in verschachtelten Funktionen, Helfern und `.then`-Callbacks
sieht die Regel nicht (die Laufzeit-Diagnose schon). Ob ein Name ein Signal ist,
folgt nur aus `createSignal`/`createMemo`/den Store-Primitiven in derselben
Datei und aus dem Namen `props`.

### `solid/no-server-import-in-client`

Client-Dateien (`.tsx` und `.ts` ausserhalb von `src/server/`, ohne
Test-Dateien) duerfen ein Modul unter `src/server/` nur importieren, wenn es die
Direktive `"use server"` hat. Der Pfad wird vom importierenden File aus
aufgeloest (relativ oder `~/` = `<Projekt>/src/`) und die Zieldatei gelesen.
Projektwurzel ist das naechste Verzeichnis ueber der Datei, das `src/server`
enthaelt (nicht das naechste `package.json`: das kann in jedem Unterordner
liegen). Die Suche nach oben endet beim ersten Verzeichnis mit `.git` oder mit
einer `package.json` mit `workspaces`; ein `src/server` weiter oben (etwa im
Home-Verzeichnis) gehoert zu etwas anderem. Ohne ein solches Verzeichnis meldet
die Regel nichts. Das Ergebnis wird pro Verzeichnis fuer die Laufzeit des
Prozesses gemerkt: ein `src/server`, das ein laufender Language Server erst
spaeter sieht, wird nach einem Neustart gefunden. Fehlt das Ziel, wird nichts
gemeldet. `import type` wird ignoriert. Geprueft werden auch `export ... from`,
`import("...")` und `require("...")`, jeweils mit String- oder Template-Literal
ohne Platzhalter.

Die Direktive muss im Direktiven-Prolog stehen, also unter den
String-Anweisungen am Dateianfang (`"use strict"; "use server";` zaehlt).
Kommentare davor sind erlaubt, ein Ausdruck wie `"use server".length;` oder
`("use server");` und ein Escape wie `"use\x20server"` nicht. Ein Zeilenumbruch
ohne Semikolon beendet die Anweisung nur dort, wo auch JavaScript ein Semikolon
einfuegt (eine Folgezeile mit `.`, `(`, `[`, einem Operator oder einem
Template-Literal gehoert noch zum String).

Grenzen: andere Aliase als `~/` und Server-Code ausserhalb von `src/server/`
kennt die Regel nicht, ein `require`, das lokal neu definiert ist, wird trotzdem
geprueft, und `package.json`-`exports`/`paths` werden nicht gelesen.

### `solid/strict-void-return`

Ohne Typen meldet sie Funktionen, deren Rueckgabewert Solid verwirft:

- ein Arrow mit Expression-Body (nicht `void x`) in einem `on*`-Attribut,
  `on:event` oder in `ref` (auch in einem Ref-Array). Erlaubt sind Block-Body
  und ein direkt uebergebener Setter (`ref={setInput}`).
- ein `onCleanup`-Callback, der einen sicher nicht-void Wert zurueckgibt
  (Literal, Zuweisung, Objekt, ...). Ein Call wie `() => clearInterval(id)`
  bleibt erlaubt.
- ein `onSettled`-Callback, der etwas anderes als eine Cleanup-Funktion
  zurueckgibt (Literal, Zuweisung, ...).

Die Regel ist schwaecher als `typescript/strict-void-return`: sie sieht nur
Inline-Callbacks, keine Funktionen, die per Namen uebergeben werden, und bei
`onCleanup`/`onSettled` keine Calls, deren Rueckgabetyp sie nicht kennt.

### `solid/validate-jsx-nesting`

Meldet HTML-Verschachtelung, die der Browser umbaut, so dass das gerenderte DOM
nicht dem JSX entspricht: `<p><div /></p>`, ein Link im Link, ein Button im
Button, `<tr>` direkt in `<table>` (der Parser setzt ein `<tbody>` dazwischen),
`<td>` ausserhalb einer Zeile, ein `<div>` im `<svg>` und aehnliches. Der
Elternknoten wird durch Fragmente, Expression-Container, Arrays und `&&`/`?:`
hindurch gesucht; ein Kind, das erst durch einen Ausdruck (`{cond && <div />}`)
in den Elternknoten kommt, bekommt die Meldung fuer Hydration (der Client baut
es wie geschrieben, nur der vom Server gerenderte HTML-Text wird umgebaut).

Die Regel ist die aus `eslint-plugin-solid` 0.20 (MIT, Josh Wilson) und arbeitet
wie dort in zwei Schritten: `validate-html-nesting` (ISC) sagt, ob ein Paar nach
der HTML-Spezifikation gueltig ist, und parse5 -- der Parser, den auch Solids
Compiler fuer Templates nutzt -- entscheidet, ob er das Kind wirklich anders
einsortiert. Nur dann gibt es eine Meldung; Markup, das die Spezifikation
verbietet, der Parser aber so laesst (`<div><figcaption /></div>`,
`<h1><div /></h1>`), wird nicht gemeldet. Der Inhalt von `<svg>` und `<math>`
wird in dem Namensraum geprueft, den der Parser dort hat
(`<svg><a><a /></a></svg>` bleibt erlaubt, unter `<foreignObject>` oder `<p>`
gilt wieder HTML). Abweichung von Upstream: ein `<input type="hidden">` in einer
Tabelle wird nicht gemeldet, der Parser laesst es dort stehen. Grenzen: ein
Elternknoten, der kein DOM-Element ist (`<Show>`, eine Komponente, ein
`.map()`-Callback), wird nicht durchschaut.

### `solid/no-cleanup-in-effect-apply`

Meldet `onCleanup(...)`, dessen naechste umgebende Funktion die Effect-Funktion
von `createEffect`/`createRenderEffect` ist (zweites Argument, oder
`effect`/`error` eines Bundle-Objekts): sie laeuft ohne Owner, Solid warnt
NO_OWNER_CLEANUP, und der Cleanup laeuft nie. Ebenso in einem `onSettled`- oder
`createTrackedEffect`-Callback, wo Solid CLEANUP_IN_FORBIDDEN_SCOPE wirft. Der
Fix ist `return () => …` aus dem Callback. Steht `onCleanup(fn)` als letzte
Anweisung und gibt der Callback sonst nichts zurueck, schlaegt die Regel
`return fn;` vor. Ref-Callbacks meldet `solid/no-owned-primitives-in-ref`.

Hintergrund zu allen Effect-Regeln:
[`docs/solid-2-effects.md`](../../docs/solid-2-effects.md).

### `solid/init-declarations`

Ein Fork von eslints `init-declarations` im Modus `"always"`: jedes `let` und
`var` braucht einen Startwert, ausser eine Variable, die ein `ref` in derselben
Datei zuweist. Zugewiesen heisst `ref={el}` oder `ref={el!}` an einem beliebigen
JSX-Element (der Compiler macht aus dem einzelnen `ref` eine Zuweisung) oder
`el = node` in einem Ref-Callback, direkt oder als Eintrag in `ref={[…]}`. Die
beiden Formen dafuer sind `let el!: HTMLDivElement;` fuer Elemente, die immer
gerendert werden, und `let el: Optional<HTMLDivElement>;` (typebuddy) fuer
bedingte. Wie in eslint bleiben `for-in`-/`for-of`-Variablen und `declare`
aussen vor, `const` ist nicht Sache der Regel. Ein nacktes `el` in einem
Ref-Array wird nie zugewiesen; das meldet `solid/prefer-ref-shorthand` am
Eintrag, nicht diese Regel an der Deklaration.

In `oxc-config` ist sie nur fuer `*.tsx`/`*.jsx` an und ersetzt dort
`eslint/init-declarations`; `.ts`-Dateien behalten eslints Regel.

### `solid/no-unassigned-vars`

Port von Upstreams `no-unassigned-vars` (0.20.1): eslints `no-unassigned-vars`,
nur zaehlt `ref={el}` oder `ref={el!}` als Zuweisung. Gemeldet wird ein `let`
oder `var` ohne Startwert, das gelesen, aber nie zugewiesen wird, also immer
`undefined` ist. `ref={() => el}` oder `<Comp elRef={el} />` sind nur Lesen und
werden gemeldet. Abweichung von Upstream: ein nacktes `el` in `ref={[…]}` meldet
schon `solid/prefer-ref-shorthand`, deshalb laesst diese Regel die Variable dann
aus.

In `oxc-config` ist sie nur fuer `*.tsx`/`*.jsx` an und ersetzt dort
`eslint/no-unassigned-vars`; `.ts`-Dateien behalten eslints Regel.

### `solid/prefer-ref-shorthand`

- Ein Ref-Callback, der nur sein Element speichert,
  `ref={(node) => { el = node; }}` oder `ref={(node) => (el = node)}`, wird per
  `--fix` zu `ref={el}`. Nur als direkter `ref`-Wert und nur, wenn `el` ein
  Bezeichner ist (kein `this.el` oder `refs.el`).
- Ein nackter Bezeichner in einem Ref-Array (`ref={[autofocus, el]}`), der auf
  ein `let`/`var` ohne Startwert zeigt, wird gemeldet: Solid schreibt nur ein
  einzelnes `ref={el}` in eine Zuweisung um, im Array bleibt `el` `undefined`.
  Als Vorschlag (`--fix-suggestions`) wird der Eintrag zu
  `(node) => { el = node; }`. Direktiven-Funktionen im Array bleiben erlaubt.

### `solid/filename-matches-export`

Gilt nur fuer `.tsx`/`.jsx`. Eine Datei, die eine Komponente exportiert, heisst
wie diese Komponente in PascalCase (`Navigate.tsx` exportiert `Navigate`); eine
Datei, die nur JSX benutzt und keine Komponente exportiert, bleibt snake_case
(`solid_ssr_renderer.tsx` exportiert `solidSsrRenderer`). Eine Komponente ist
ein Export mit PascalCase-Namen, dessen Wert eine Funktion ist
(`export const Counter = () => …`, `export function Counter()`,
`export { Counter }`), oder ein solcher Default-Export
(`export default function Counter()`, `export default Counter`). Typ-Exporte,
Nicht-Funktionen wie `createContext(…)` und Re-Exporte (`export { X } from`)
zaehlen nicht.

- Mit Komponenten muss der Name vor dem ersten Punkt einer von ihnen sein, bei
  einem Default-Export genau dieser. Der Rest bleibt: `slider.island.tsx` mit
  `Slider` wird zu `Slider.island.tsx`. Helfer daneben sind erlaubt
  (`IslandsPage.tsx` exportiert `IslandsPage` und `filterProps`).
- Ohne Komponente muss der Name snake_case sein.
- `index.tsx` ist immer erlaubt.
- Die Option `ignore` (Globs, Standard `["**/pages/**", "**/routes/**"]`) nimmt
  Ordner aus, deren Dateinamen der Router vorgibt.

Ohne Autofix: eine Datei umzubenennen ist kein Lint-Fix. In `oxc-config` ist sie
fuer `*.tsx`/`*.jsx` an, zusammen mit `unicorn/filename-case`, das dort
snakeCase und pascalCase erlaubt; `.ts`-Dateien bleiben snakeCase.

### `solid/function-size`

Zaehlt wie eslints `max-lines-per-function` mit `skipBlankLines`, `skipComments`
und `IIFEs: true`: Leer- und reine Kommentarzeilen zaehlen nicht, eine innere
Funktion zaehlt fuer sich und in ihrer aeusseren mit. Optionen:
`{ "max": 60, "maxComponent": 80 }`.

- Komponente (PascalCase-Name, enthaelt JSX, in `.tsx`/`.jsx`): `maxComponent`.
  Die Meldung sagt, JSX in eine Sub-Komponente in eigener PascalCase-`.tsx` und
  zusammengehoerige Signals, Memos und Effects in ein `createX` in einer
  snake_case-`.ts` zu ziehen, das Accessors nimmt (`createX(() => props.id)`)
  und Accessors zurueckgibt.
- Primitive (`createX`/`useX`): `max`, mit einer Meldung, die nach Belang in
  kleinere `createX` teilt.
- Jede andere Funktion: `max`, mit dem Hinweis auf benannte pure Helfer.

Jede Meldung nennt die Zeilen der laengsten Anweisung im Rumpf als Startpunkt
(ausser bei Komponenten) und sagt: Ist die Funktion eine zusammenhaengende
Einheit, bleibt sie, mit einem einzeiligen Kommentar darueber, warum; kein
`// oxlint-disable`. Ohne Autofix. In `oxc-config` steht sie auf `warn` und
ersetzt `eslint/max-lines-per-function`, dessen Meldung oxlint nicht anpassen
laesst; `*.generated.*` ist ausgenommen.

### `solid/no-magic-numbers`

Meldet dasselbe wie eslints `no-magic-numbers` mit den Optionen von eslint und
typescript-eslint (`ignore`, `ignoreArrayIndexes`, `ignoreDefaultValues`,
`ignoreClassFieldInitialValues`, `ignoreEnums`, `ignoreNumericLiteralTypes`,
`ignoreReadonlyClassProperties`, `ignoreTypeIndexes`, `enforceConst`,
`detectObjects`), nur die Meldung ist eine andere: Sie nennt die Zahl mit ihrem
Code und als Fix eine Konstante auf Modul-Ebene samt Verwendung, etwa
`` `const RETRY_DELAY_MS = 1000;` at module scope, used as `setTimeout(retry, RETRY_DELAY_MS)` ``.
Der Name kommt aus der Variable, der Property oder dem Callback eines Timers,
sonst steht `DESCRIPTIVE_NAME` da. Die Einheit haengt an, wenn der Code sie
zeigt: `_MS` bei `setTimeout`/`setInterval`/`AbortSignal.timeout` und Namen mit
`timeout`/`delay`/`interval`, `BYTES_PER_KIB` bzw. `_BYTES` bei `* 1024` und
`/ 1024`. Fuer `match[3]` auf einem Ergebnis von `.exec`/`.match`/`.matchAll`
nennt sie eine benannte Capture-Group (`match.groups.name`) oder Destructuring.

Neue Option `allowHttpStatusCodes` (Standard `false`): eine ganze Zahl von 100
bis 599 ist erlaubt, wo sie nur ein HTTP-Status sein kann: als zweites Argument
von `c.json`, `c.text`, `c.html`, `c.body`, `c.newResponse` und `c.redirect`
(beliebiger Receiver), in `c.status(…)`, als erstes Argument von
`new HTTPException(…)`, als Wert einer Property `status` (`{ status: 404 }`) und
im Vergleich mit `.status` (`res.status >= 500`). Ueberall sonst (`items[404]`,
`size * 500`) bleibt sie gemeldet. `oxc-config` schaltet die Regel in
`solid.jsonc` ohne diese Option ein und `eslint/no-magic-numbers` ab; ein
Server-Projekt setzt sie selbst.

## Autofixes

`oxlint --fix` schreibt nur Code, der danach noch dasselbe tut. Wo ein Umbau das
nicht sicher kann, bleibt es bei der Meldung ohne Fix:

- `solid/prefer-arrow-components`: eine Funktion, die vor ihrer Deklaration
  gelesen wird (`export const routes = [{ component: Home }]` vor
  `export function Home`), wird nicht umgeschrieben, weil die `const` dort noch
  nicht initialisiert waere (ReferenceError). Zaehlt jede Stelle vor der
  Deklaration, auch in einer Funktion, weil das Plugin nicht weiss, wann sie
  laeuft. `export default function Page` wird zu `const Page ... ;` plus
  `export default Page;`. Der `solid-js`-Typ-Import steht einmal oben in der
  Datei, nach einer `"use client"`-Direktive.
- `solid/no-destructure`: ein verschachteltes Muster (`{ user: { name } }`), ein
  berechneter Schluessel, der kein Literal ist (`{ [key]: label }`), eine
  Zuweisung an einen destrukturierten Namen und ein Default, der einen frueheren
  Prop liest, werden nur gemeldet. Der neue Parameter heisst `props`, oder
  `props2`, `props3`, ... wenn der Name in einem umgebenden Scope schon vergeben
  ist (sonst faengt er die Reads des aeusseren `props` ab). Ein Shorthand
  (`{ title }`) wird zu `{ title: props.title }`.
- `solid/imports`: ein Wert wird nie in ein `import type` verschoben, ein Typ
  kommt in einem Wert-Import als `type Name` an und in einem `import type` ohne
  `type`; passt keine vorhandene Deklaration, schreibt der Fix eine neue.
- `solid/no-react-deps`: bei `createMemo` faellt das Array per `--fix` weg, wenn
  die Funktion jede Abhaengigkeit liest, sonst nur als Vorschlag. Bei
  `createEffect`/`createRenderEffect` gibt es nie einen Autofix (ein Effect mit
  einem Argument wirft MISSING_EFFECT_FN), nur den Vorschlag
  `createEffect(() => ({ a: a(), id: props.id }), ({ a, id }) => { … })`, wenn
  jede Abhaengigkeit sauber aufloest, und fuer `[]` den Vorschlag `onSettled`.
- `solid/prefer-class-object`: steht neben `classList` schon ein `class`, wird
  nur gemeldet (der Fix haette `class` doppelt geschrieben).
- `solid/prefer-show`: meldet nur Zweige, die sichtbar JSX sind; ein Bezeichner
  (`{c() ? label : "b"}`) kann Text sein, und dort ist der Ternary billiger als
  `<Show>`. Der Ternary wird umgeschrieben, `&&` nur als Vorschlag
  (`--fix-suggestions`): `{count() && <Badge />}` rendert bei `0` eine `0`,
  `<Show>` nichts.
- `solid/removed-api`: `equalFn`/`getListener` werden per `--fix` zu
  `isEqual`/`getObserver` samt aller Lesestellen; ein Shorthand bleibt
  `{ equalFn: isEqual }`, ein Export `export { isEqual as equalFn }`. Kommt der
  neue Name in der Datei schon vor (Import, Variable, Parameter), wird nur der
  Import umbenannt, `import { isEqual as equalFn }`. Renames mit geaenderter
  Semantik (`batch`, `onMount`, `mergeProps`, `unwrap`) gibt es nur als
  Vorschlag, und Fix wie Vorschlag nur fuer Importe aus `solid-js`
  (`@solidjs/web` exportiert `merge` nur als `mergeProps`). Ein Import aus
  `solid-js/store` zieht per `--fix` nach `solid-js` um, wenn `solid-js` jeden
  seiner Namen exportiert; `<Ctx.Provider>` wird zu `<Ctx>`, nicht bei einem
  lokal ueberschatteten `createContext`.
- `solid/no-restated-default-options`: entfernt `keyed`, nicht nach einem
  Spread.
- `solid/action-yield-after-await`: fuegt `yield;` nur nach einer einfachen
  Anweisung ein.
- `solid/no-boolean-enumerated-attribute`: ein Literal wird zum String-Token
  (`draggable={false}` zu `draggable="false"`, nacktes `draggable` zu
  `draggable="true"`); ein boolescher Ausdruck nur als Vorschlag,
  `aria-expanded={open() ? "true" : "false"}`.
- `solid/prefer-structured-class` und `solid/no-unused-signal`: nur Vorschlaege.
  `"btn " + (on() ? "active" : "")` wird zu `["btn", { active: on() }]`, nicht
  `on() && "active"` (bei `0` waere das die Klasse `0`, und `||`/`??` in der
  Bedingung braeuchten Klammern); nur wenn der Basis-String auf Leerzeichen
  endet und die Klasse ein Token ist (`"btn-" + …` ist eine Klasse).
- `solid/no-accessor-as-prop`: `title={count()}` nur als Vorschlag.

Ein typischer Fix-Fall:

```tsx
export function Card(props: Props) {
    return <section>{props.children}</section>;
}
```

wird mit `oxlint --fix` zu:

```tsx
import type { ParentComponent } from "solid-js";

export const Card: ParentComponent<Props> = (props) => {
    return <section>{props.children}</section>;
};
```

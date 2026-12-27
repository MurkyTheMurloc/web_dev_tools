import { findVariable } from "../compat.mjs";
import { trackImports } from "../utils.mjs";

// Ported from eslint-plugin-solid 0.20.1 (removed-api), checked there against
// the Solid 2.0.0 source and migration guide. The upstream `classList` check
// is left out: `prefer-class-object` reports `classList` already.

// Same semantics, new name: the rename is a safe fix.
const RENAMED = new Map([
    ["equalFn", "isEqual"],
    ["getListener", "getObserver"]
]);

// Renames whose replacement behaves differently: a suggestion, not a fix, and
// the message names the difference.
const RENAMED_CHANGED = new Map([
    [
        "batch",
        [
            "flush",
            "`flush(fn)` runs `fn` and then drains synchronously; it throws in dev inside an action body and warns inside effect callbacks"
        ]
    ],
    [
        "onMount",
        [
            "onSettled",
            "`onSettled` runs after the tree settles, and its return value is treated as a cleanup, so a callback that returns a non-function value is an error in dev"
        ]
    ],
    [
        "mergeProps",
        [
            "merge",
            "an explicit `undefined` in a later source now overrides an earlier value instead of falling through"
        ]
    ],
    [
        "unwrap",
        [
            "snapshot",
            "`snapshot` returns a copy, not the live underlying object, so identity checks and later store writes are not reflected"
        ]
    ]
]);

const ERROR_FIX =
    "render `<Errored fallback={…}>` for error UI, or handle errors in code with the `error` option, `createEffect(compute, { effect, error })`";
const TRANSITION_FIX =
    "drop it; transitions are built in: read pending state with `isPending(() => value())` and the previous value with `latest(value)`";
const MUTABLE_FIX =
    "use `createStore`; its setter mutates a draft, `setStore((s) => { s.count += 1; })`";

// Removed APIs that need a rewrite: the message says how, there is no fix.
// `createDeferred` (back in rc.16) and `from` (solidjs/solid#4218) still exist
// in 2.0.0 and are not listed.
const REMOVED = new Map([
    [
        "createResource",
        "derive the value with an async memo, `const user = createMemo(async () => fetchUser(id()))`, and read `user()` where needed"
    ],
    [
        "createComputed",
        "use `createMemo` for a derived value, or the two-argument `createEffect(compute, effect)` for a side effect"
    ],
    ["createSelector", "derive per-key reactive state with `createProjection`"],
    [
        "on",
        "use the two-argument `createEffect(() => source(), (value) => …)`; `compute` reads the dependencies"
    ],
    ["onError", ERROR_FIX],
    ["catchError", ERROR_FIX],
    [
        "resetErrorBoundaries",
        "delete the call; error boundaries heal on their own when their sources update"
    ],
    ["startTransition", TRANSITION_FIX],
    ["useTransition", TRANSITION_FIX],
    [
        "observable",
        "to consume an Observable or async iterable, adapt it with `from(source)`; to publish a signal, push its values out from a `createEffect`"
    ],
    ["indexArray", "use `mapArray`, which also maps by index in Solid 2.0"],
    ["enableScheduling", "delete the call; scheduling is built in"],
    [
        "createDynamic",
        'use `dynamic` from "@solidjs/web", which returns a stable component: `const View = dynamic(() => tag());`, then `<View {...props} />`'
    ],
    [
        "pipeToWritable",
        "use `renderToStream(fn).pipeTo(writable)`, or its `readable` stream as a `Response` body"
    ],
    ["pipeToNodeWritable", "use `renderToStream(fn).pipe(writable)`"],
    [
        "splitProps",
        'exclude props with `omit(props, "a", "b")` from "solid-js" and pass the original props object along'
    ],
    [
        "renderToStringAsync",
        "use `renderToString`, which awaits async content in Solid 2.0, or `renderToStream`"
    ],
    ["createMutable", MUTABLE_FIX],
    ["modifyMutable", MUTABLE_FIX],
    [
        "produce",
        "mutate the draft the setter receives, `setStore((s) => { s.items.push(item); })`"
    ],
    [
        "Index",
        "use `<For each={items()} keyed={false}>`, which passes item accessors like `<Index>` did"
    ],
    [
        "ErrorBoundary",
        "use `<Errored fallback={…}>`, which renders the fallback when a child throws"
    ],
    [
        "Suspense",
        "use `<Loading fallback={…}>`, which renders the fallback while content is pending"
    ],
    [
        "SuspenseList",
        "use `<Reveal>` to coordinate the reveal order of sibling `<Loading>` boundaries"
    ]
]);

// Exports that moved from "solid-js/store" into "solid-js". Moving the import
// is safe, but `createStore`'s setter and `reconcile` changed shape.
const STORE_MOVED = new Set(["createStore", "reconcile", "Store", "StoreNode"]);
const STORE_CHANGED = new Map([
    [
        "createStore",
        'import it from "solid-js" and write each setter call as one function that mutates a draft, `setStore((s) => { s.user.name = name; })`; 1.x path and object-merge setter calls no longer work'
    ],
    [
        "reconcile",
        'import it from "solid-js" and call `reconcile(value, key)`; the 1.x options object is gone'
    ]
]);

// "@solidjs/web" is included so 1.x APIs that survived a mechanical path
// rewrite (e.g. renderToStringAsync) are still reported.
const SOLID_SOURCE_REGEX =
    /^(?:solid-js(?:\/web|\/store|\/h|\/html|\/universal)?|@solidjs\/web)$/u;

// 1.x subpaths that became their own packages, same exports.
const MOVED_MODULES = new Map([
    ["solid-js/web", "@solidjs/web"],
    ["solid-js/h", "@solidjs/h"],
    ["solid-js/html", "@solidjs/html"],
    ["solid-js/universal", "@solidjs/universal"]
]);

const importedName = (specifier) =>
    specifier.imported.name ?? specifier.imported.value;

export const removedApiRule = {
    meta: {
        type: "problem",
        docs: {
            description:
                "Disallow Solid 1.x APIs that were removed or renamed in Solid 2.0, with migration guidance.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/removed-api.md"
        },
        fixable: "code",
        hasSuggestions: true,
        schema: [],
        messages: {
            renamed:
                "`{{name}}` was renamed to `{{replacement}}` in Solid 2.0; the old name is no longer exported. Fix: import and call `{{replacement}}`.",
            renamedChanged:
                "`{{name}}` was replaced by `{{replacement}}` in Solid 2.0, which behaves differently: {{difference}}. Fix: switch to `{{replacement}}` and check each call site against that difference.",
            applyRename: "Rename '{{name}}' to '{{replacement}}'.",
            removed:
                "`{{name}}` was removed in Solid 2.0; the import is a build error or `undefined`. Fix: {{guidance}}.",
            moduleMoved:
                '"{{source}}" is the "{{replacement}}" package in Solid 2.0; the old path no longer resolves. Fix: import from "{{replacement}}".',
            contextProvider:
                "`{{name}}.Provider` does not exist in Solid 2.0; the context object is the provider component. Fix: `<{{name}} value={…}>`.",
            storeMoved:
                '"solid-js/store" no longer exists in Solid 2.0; `{{name}}` is exported from "solid-js". Fix: import it from "solid-js".',
            storeChanged:
                '"solid-js/store" no longer exists in Solid 2.0; `{{name}}` is exported from "solid-js" and changed shape. Fix: {{guidance}}.'
        }
    },
    defaultOptions: [],
    create(context) {
        const { matchImport, handleImportDeclaration } = trackImports();

        /** Is `name` a local variable set to Solid's `createContext(...)`? */
        const isSolidContext = (name) => {
            const declarator = findVariable(context, name)?.defs[0]?.node;
            const init =
                declarator?.type === "VariableDeclarator"
                    ? declarator.init
                    : null;
            return Boolean(
                init?.type === "CallExpression" &&
                init.callee.type === "Identifier" &&
                matchImport("createContext", init.callee.name)
            );
        };

        /** Rename the import and, when it is not aliased, its references. */
        const renameFix = (fixer, specifier, replacement) => {
            const fixes = [fixer.replaceText(specifier.imported, replacement)];
            if (specifier.local.range[0] === specifier.imported.range[0]) {
                for (const reference of findVariable(context, specifier.local)
                    ?.references ?? []) {
                    if (reference.identifier !== specifier.local) {
                        fixes.push(
                            fixer.replaceText(reference.identifier, replacement)
                        );
                    }
                }
            }
            return fixes;
        };

        const reportSpecifier = (node, specifier) => {
            const name = importedName(specifier);

            const replacement = RENAMED.get(name);
            if (replacement) {
                context.report({
                    node: specifier,
                    messageId: "renamed",
                    data: { name, replacement },
                    fix: (fixer) => renameFix(fixer, specifier, replacement)
                });
                return;
            }

            const changed = RENAMED_CHANGED.get(name);
            if (changed) {
                const [changedReplacement, difference] = changed;
                const data = {
                    name,
                    replacement: changedReplacement,
                    difference
                };
                context.report({
                    node: specifier,
                    messageId: "renamedChanged",
                    data,
                    suggest: [
                        {
                            messageId: "applyRename",
                            data,
                            fix: (fixer) =>
                                renameFix(fixer, specifier, changedReplacement)
                        }
                    ]
                });
                return;
            }

            const guidance = REMOVED.get(name);
            if (guidance) {
                context.report({
                    node: specifier,
                    messageId: "removed",
                    data: { name, guidance }
                });
                return;
            }

            if (
                node.source.value === "solid-js/store" &&
                STORE_MOVED.has(name)
            ) {
                const storeGuidance = STORE_CHANGED.get(name);
                context.report({
                    node: specifier,
                    messageId: storeGuidance ? "storeChanged" : "storeMoved",
                    data: { name, guidance: storeGuidance },
                    // Only when every specifier survives the move; otherwise
                    // the fix would import a removed API from "solid-js".
                    fix: node.specifiers.every(
                        (other) =>
                            other.type === "ImportSpecifier" &&
                            STORE_MOVED.has(importedName(other))
                    )
                        ? (fixer) =>
                              fixer.replaceText(
                                  node.source,
                                  node.source.raw.replace(
                                      "solid-js/store",
                                      "solid-js"
                                  )
                              )
                        : null
                });
            }
        };

        return {
            ImportDeclaration(node) {
                handleImportDeclaration(node);
                const source = node.source.value;
                if (!SOLID_SOURCE_REGEX.test(source)) {
                    return;
                }

                const movedTo = MOVED_MODULES.get(source);
                if (movedTo) {
                    context.report({
                        node: node.source,
                        messageId: "moduleMoved",
                        data: { source, replacement: movedTo },
                        fix: (fixer) =>
                            fixer.replaceText(
                                node.source,
                                node.source.raw.replace(source, movedTo)
                            )
                    });
                }

                for (const specifier of node.specifiers) {
                    if (specifier.type === "ImportSpecifier") {
                        reportSpecifier(node, specifier);
                    }
                }
            },
            JSXOpeningElement(node) {
                const name = node.name;
                if (
                    name.type !== "JSXMemberExpression" ||
                    name.property.name !== "Provider" ||
                    name.object.type !== "JSXIdentifier" ||
                    !isSolidContext(name.object)
                ) {
                    return;
                }
                const contextName = name.object.name;
                const closing = node.parent.closingElement;
                context.report({
                    node: name,
                    messageId: "contextProvider",
                    data: { name: contextName },
                    fix: (fixer) => {
                        const fixes = [fixer.replaceText(name, contextName)];
                        if (closing) {
                            fixes.push(
                                fixer.replaceText(closing.name, contextName)
                            );
                        }
                        return fixes;
                    }
                });
            }
        };
    }
};

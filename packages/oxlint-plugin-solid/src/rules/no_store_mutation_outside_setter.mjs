// Ported from eslint-plugin-solid 0.20.1 (no-store-mutation-outside-setter).
// Solid 2.0 store setters hand out a mutable draft, which makes mutating the
// read proxy directly (`store.count++`, `store.items.push(x)`) look plausible.
// The proxy's write traps drop writes outside a draft scope without an error or
// a dev warning, so lint is the only guard. Draft mutations inside the setter go
// through the draft parameter, another variable, and never resolve to the store.
import { findVariable } from "../compat.mjs";
import {
    ignoreTransparentWrappers,
    isLocalFunction,
    trackImports
} from "../utils.mjs";

// Array methods that mutate their receiver in place.
const MUTATING_METHODS = new Set([
    "copyWithin",
    "fill",
    "pop",
    "push",
    "reverse",
    "shift",
    "sort",
    "splice",
    "unshift"
]);

// createOptimisticStore is Solid 2.0's optimistic twin of createStore and
// hands out the same read proxy; upstream only knows createStore.
const STORE_PRIMITIVES = ["createStore", "createOptimisticStore"];

export const noStoreMutationOutsideSetterRule = {
    meta: {
        type: "problem",
        docs: {
            description:
                "Disallow mutating a store's read proxy; store state changes only through the setter's mutable draft.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/no-store-mutation-outside-setter.md"
        },
        schema: [],
        messages: {
            mutateStore:
                "'{{name}}' is a store's read proxy: Solid drops this write without an error, nothing updates. Fix: mutate the draft inside the setter, `{{setter}}((draft) => { … })`, with `draft` in place of '{{name}}'. Do not: copy the store with `snapshot()` and mutate the copy to get the change through; the store does not see it.",
            mutateProjection:
                "'{{name}}' is a projection, a read-only derived store: Solid drops this write without an error. Fix: write the value inside the projection function, on its `draft`, from the state it derives from."
        }
    },
    defaultOptions: [],
    create(context) {
        const { matchImport, handleImportDeclaration } = trackImports();

        /** The store or projection an identifier names, if any. */
        function resolveTarget(identifier) {
            const definition = findVariable(context, identifier)?.defs[0];
            if (definition?.type !== "Variable" || !definition.node.init) {
                return null;
            }
            const { id, init } = definition.node;
            if (
                init.type !== "CallExpression" ||
                init.callee.type !== "Identifier" ||
                isLocalFunction(context, init.callee)
            ) {
                return null;
            }
            if (
                id.type === "ArrayPattern" &&
                id.elements[0]?.type === "Identifier" &&
                id.elements[0].name === identifier.name &&
                matchImport(STORE_PRIMITIVES, init.callee.name)
            ) {
                const setter =
                    id.elements[1]?.type === "Identifier"
                        ? id.elements[1].name
                        : "setStore";
                return { kind: "store", setter };
            }
            if (
                id.type === "Identifier" &&
                matchImport("createProjection", init.callee.name)
            ) {
                return { kind: "projection" };
            }
            return null;
        }

        function checkMutation(mutated, reportNode) {
            let base = ignoreTransparentWrappers(mutated);
            if (base.type !== "MemberExpression") {
                return;
            }
            // `store.items!.push(x)`, `(store as Todos).count = 1`
            while (base.type === "MemberExpression") {
                base = ignoreTransparentWrappers(base.object);
            }
            if (base.type !== "Identifier") {
                return;
            }
            const target = resolveTarget(base);
            if (!target) {
                return;
            }
            context.report({
                data: { name: base.name, setter: target.setter },
                messageId:
                    target.kind === "store"
                        ? "mutateStore"
                        : "mutateProjection",
                node: reportNode
            });
        }

        return {
            ImportDeclaration: handleImportDeclaration,
            AssignmentExpression(node) {
                checkMutation(node.left, node);
            },
            UpdateExpression(node) {
                checkMutation(node.argument, node);
            },
            UnaryExpression(node) {
                if (node.operator === "delete") {
                    checkMutation(node.argument, node);
                }
            },
            CallExpression(node) {
                if (
                    node.callee.type === "MemberExpression" &&
                    !node.callee.computed &&
                    node.callee.property.type === "Identifier" &&
                    MUTATING_METHODS.has(node.callee.property.name)
                ) {
                    checkMutation(node.callee, node);
                }
            }
        };
    }
};

// Ported from eslint-plugin-solid 0.20.1 (no-unused-signal).
// A destructured signal tuple is the only handle on the signal, so scope
// analysis is conclusive: a setter that is never referenced means the value
// never changes, an accessor that is never referenced means the state is never
// observed. Unused-variable rules miss both, because the other half keeps the
// declaration used. `export const [a, setA] = …` is skipped: other modules may
// use either half.
import { findVariable, getSourceCode } from "../compat.mjs";
import {
    isFunctionNode,
    isLocalFunction,
    trace,
    trackImports
} from "../utils.mjs";

// createOptimisticStore is Solid 2.0's optimistic store tuple; upstream only
// knows the other three.
const KINDS = {
    createOptimistic: "optimistic value",
    createOptimisticStore: "optimistic store",
    createSignal: "signal",
    createStore: "store"
};

export const noUnusedSignalRule = {
    meta: {
        type: "suggestion",
        docs: {
            description:
                "Disallow signals that are never written (use a plain value) or never read (dead state).",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/no-unused-signal.md"
        },
        hasSuggestions: true,
        schema: [],
        messages: {
            neverWritten:
                "This {{kind}} is never written, so its value never changes. Fix: replace it with a constant, `const {{name}} = () => value` keeps the `{{name}}()` calls working (a plain object for a store), or with `createMemo(() => …)` if it should follow reactive state.",
            neverRead:
                "This {{kind}} is never read, so writing it has no effect. Fix: remove the {{kind}} and every call of its setter, or read it where the state should show.",
            replaceWithAccessor: "Replace with a constant accessor."
        }
    },
    defaultOptions: [],
    create(context) {
        const { matchImport, handleImportDeclaration } = trackImports();

        /** Referenced anywhere besides its own declaration. */
        function isUsed(identifier) {
            const variable = findVariable(context, identifier);
            // Unresolvable: cannot be proven unused.
            return (
                !variable ||
                variable.references.some((reference) => !reference.init)
            );
        }

        return {
            ImportDeclaration: handleImportDeclaration,
            VariableDeclarator(node) {
                const { id, init } = node;
                if (
                    init?.type !== "CallExpression" ||
                    init.callee.type !== "Identifier" ||
                    id.type !== "ArrayPattern" ||
                    id.elements.length > 2
                ) {
                    return;
                }
                const primitive = matchImport(
                    Object.keys(KINDS),
                    init.callee.name
                );
                if (!primitive || isLocalFunction(context, init.callee)) {
                    return;
                }
                const kind = KINDS[primitive];
                // Only plain `[accessor, setter]` shapes, holes allowed, are
                // conclusive.
                const [accessor = null, setter = null] = id.elements;
                if (
                    (accessor && accessor.type !== "Identifier") ||
                    (setter && setter.type !== "Identifier")
                ) {
                    return;
                }
                // Only the exported declaration itself; a tuple inside an
                // exported function is out of other modules' reach.
                if (node.parent?.parent?.type === "ExportNamedDeclaration") {
                    return;
                }
                if (!accessor || !isUsed(accessor)) {
                    context.report({
                        data: { kind },
                        messageId: "neverRead",
                        node: accessor ?? id
                    });
                    return;
                }
                // A function-form primitive, `createSignal(fn)` or
                // `createStore(fn, seed)`, changes through its source
                // function, which Solid 2.0 re-runs as a tracked computation;
                // no setter call is no evidence of dead state. `trace` only
                // looks through const bindings, so a reassigned identifier
                // keeps the check.
                const initialValue = init.arguments[0];
                if (
                    initialValue &&
                    isFunctionNode(trace(initialValue, context))
                ) {
                    return;
                }
                if (setter && isUsed(setter)) {
                    return;
                }
                // Only a signal with a literal (or no) initial value gets the
                // rewrite: richer expressions may want createMemo or
                // evaluate-once semantics, and stores are not accessors.
                const suggest =
                    primitive === "createSignal" &&
                    (!initialValue || initialValue.type === "Literal")
                        ? [
                              {
                                  messageId: "replaceWithAccessor",
                                  fix(fixer) {
                                      const value = initialValue
                                          ? getSourceCode(context).getText(
                                                initialValue
                                            )
                                          : "undefined";
                                      return fixer.replaceText(
                                          node,
                                          `${accessor.name} = () => ${value}`
                                      );
                                  }
                              }
                          ]
                        : undefined;
                context.report({
                    data: { kind, name: accessor.name },
                    messageId: "neverWritten",
                    node: setter ?? id,
                    suggest
                });
            }
        };
    }
};

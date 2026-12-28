import { findVariable } from "../compat.mjs";
import {
    isDOMElementName,
    isFunctionNode,
    isLocalFunction,
    trackImports
} from "../utils.mjs";

// Attributes on DOM elements that legitimately take a function.
const FUNCTION_ATTRIBUTES = new Set(["children", "ref"]);

// `onClick` and `onclick` are handlers, solid/event-handlers' ground; both are
// skipped so one attribute never gets two reports.
function isOnPrefixed(name) {
    return name.length > 2 && name.startsWith("on");
}

// Port of eslint-plugin-solid's `no-accessor-as-prop` (0.20.1): an uncalled
// accessor or any other function as a value attribute of a DOM element,
// `<div title={count} />`, renders as the function's source text.
export const noAccessorAsPropRule = {
    meta: {
        docs: {
            description:
                "Disallow passing uncalled signal accessors or other functions as value-typed DOM element attributes.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/no-accessor-as-prop.md"
        },
        hasSuggestions: true,
        messages: {
            accessorAsProp:
                "'{{attribute}}' expects a value, but '{{name}}' is a signal accessor. Fix: call it, `{{attribute}}={{{name}}()}`.",
            functionAsProp:
                "'{{attribute}}' expects a value, but this is a function; it would render as the function's source text. Fix: call it if it derives a value.",
            callIt: "Call it: `{{attribute}}={{{name}}()}`."
        },
        schema: [],
        type: "problem"
    },
    defaultOptions: [],
    create(context) {
        const { handleImportDeclaration, matchImport } = trackImports();

        function resolveFunctionKind(identifier) {
            const definition = findVariable(context, identifier)?.defs[0];
            if (definition?.type === "FunctionName") {
                return "functionAsProp";
            }
            if (definition?.type !== "Variable" || !definition.node.init) {
                return null;
            }

            const { id, init } = definition.node;
            // const label = () => ...;
            if (id.type === "Identifier" && isFunctionNode(init)) {
                return "functionAsProp";
            }
            if (
                init.type !== "CallExpression" ||
                init.callee.type !== "Identifier" ||
                isLocalFunction(context, init.callee)
            ) {
                return null;
            }
            // const label = createMemo(...);
            if (
                id.type === "Identifier" &&
                matchImport(
                    ["children", "createDeferred", "createMemo"],
                    init.callee.name
                )
            ) {
                return "accessorAsProp";
            }
            // const [count] = createSignal(...); const [value] = createOptimistic(...);
            if (
                id.type === "ArrayPattern" &&
                id.elements[0]?.type === "Identifier" &&
                id.elements[0].name === identifier.name &&
                matchImport(
                    ["createSignal", "createOptimistic"],
                    init.callee.name
                )
            ) {
                return "accessorAsProp";
            }
            return null;
        }

        return {
            ImportDeclaration: handleImportDeclaration,
            JSXAttribute(node) {
                // Plain attributes on native elements only: namespaced
                // attributes and custom elements may take anything.
                if (node.name.type !== "JSXIdentifier") {
                    return;
                }
                const attribute = node.name.name;
                if (
                    FUNCTION_ATTRIBUTES.has(attribute) ||
                    isOnPrefixed(attribute)
                ) {
                    return;
                }
                const element = node.parent;
                if (
                    element.name.type !== "JSXIdentifier" ||
                    !isDOMElementName(element.name.name) ||
                    element.name.name.includes("-")
                ) {
                    return;
                }
                if (node.value?.type !== "JSXExpressionContainer") {
                    return;
                }

                const { expression } = node.value;
                if (isFunctionNode(expression)) {
                    context.report({
                        data: { attribute },
                        messageId: "functionAsProp",
                        node: expression
                    });
                    return;
                }
                if (expression.type !== "Identifier") {
                    return;
                }

                const messageId = resolveFunctionKind(expression);
                if (messageId === null) {
                    return;
                }
                const data = { attribute, name: expression.name };
                context.report({
                    data,
                    messageId,
                    node: expression,
                    suggest: [
                        {
                            data,
                            fix: (fixer) =>
                                fixer.insertTextAfter(expression, "()"),
                            messageId: "callIt"
                        }
                    ]
                });
            }
        };
    }
};

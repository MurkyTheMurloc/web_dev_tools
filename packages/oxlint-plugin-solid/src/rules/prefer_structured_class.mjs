import { getSourceCode } from "../compat.mjs";
import { messageCode } from "../utils.mjs";

// Ported from eslint-plugin-solid 0.20.1 (prefer-structured-class).

/**
 * Does this expression toggle a class? Only a conditional or `&&`/`||` part
 * counts: `btn-${kind()}` or `"btn " + kind()` picks one class from a value,
 * and the structured form gains nothing there (upstream reports any call).
 */
const containsDynamicPart = (node) => {
    switch (node.type) {
        case "ConditionalExpression":
        case "LogicalExpression":
            return true;
        case "BinaryExpression":
            return (
                node.operator === "+" &&
                (containsDynamicPart(node.left) ||
                    containsDynamicPart(node.right))
            );
        case "TemplateLiteral":
            return node.expressions.some(containsDynamicPart);
        default:
            return false;
    }
};

const isStringLiteral = (node) =>
    node.type === "Literal" && typeof node.value === "string";

// Solid 2.0's `class` takes arrays and objects (`ClassValue`) and toggles only
// the classes that change. A class string built by hand, the
// React/classnames habit, re-runs the whole concatenation and rewrites the
// attribute on every change. Either structured form is fine.
export const preferStructuredClassRule = {
    meta: {
        type: "suggestion",
        docs: {
            description:
                "Enforce using the structured array/object forms of the `class` prop over manually-built class strings.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/prefer-structured-class.md"
        },
        hasSuggestions: true,
        schema: [],
        messages: {
            manualClassString:
                "`class={{{expression}}}` builds the class string by hand, so every change re-runs the whole expression and rewrites the attribute. Solid 2.0's `class` takes arrays and objects and toggles single classes. Fix: `{{fix}}`.",
            useStructuredForm: "Convert to the structured array form."
        }
    },
    defaultOptions: [],
    create(context) {
        const sourceCode = getSourceCode(context);

        // `"base " + (cond ? "cls" : "")` -> `["base", cond && "cls"]`; null
        // for every other shape.
        const simpleArrayForm = (expression) => {
            if (
                expression.type !== "BinaryExpression" ||
                expression.operator !== "+"
            ) {
                return null;
            }
            const { left, right } = expression;
            if (
                !isStringLiteral(left) ||
                right.type !== "ConditionalExpression" ||
                !isStringLiteral(right.alternate) ||
                right.alternate.value !== ""
            ) {
                return null;
            }
            const base = left.value.trim();
            if (!base) {
                return null;
            }
            return `[${JSON.stringify(base)}, ${sourceCode.getText(right.test)} && ${sourceCode.getText(right.consequent)}]`;
        };

        return {
            JSXAttribute(node) {
                if (
                    node.name.type !== "JSXIdentifier" ||
                    node.name.name !== "class" ||
                    node.value?.type !== "JSXExpressionContainer"
                ) {
                    return;
                }
                const expression = node.value.expression;

                let manual = false;
                if (expression.type === "TemplateLiteral") {
                    // `btn-${kind()}` is fine; a conditional inside is not.
                    manual = expression.expressions.some(containsDynamicPart);
                } else if (
                    expression.type === "BinaryExpression" &&
                    expression.operator === "+"
                ) {
                    manual = containsDynamicPart(expression);
                } else if (
                    expression.type === "CallExpression" &&
                    expression.callee.type === "MemberExpression" &&
                    expression.callee.property.type === "Identifier" &&
                    expression.callee.property.name === "join"
                ) {
                    // [..].join(" ") or [..].filter(Boolean).join(" ")
                    manual = true;
                }
                if (!manual) {
                    return;
                }

                const arrayForm = simpleArrayForm(expression);
                context.report({
                    node: expression,
                    messageId: "manualClassString",
                    data: {
                        expression: messageCode(
                            sourceCode.getText(expression),
                            "…"
                        ),
                        fix: messageCode(
                            arrayForm === null
                                ? 'class={["btn", { active: active() }]}'
                                : `class={${arrayForm}}`,
                            'class={["btn", { active: active() }]}'
                        )
                    },
                    suggest:
                        arrayForm === null
                            ? undefined
                            : [
                                  {
                                      messageId: "useStructuredForm",
                                      fix: (fixer) =>
                                          fixer.replaceText(
                                              expression,
                                              arrayForm
                                          )
                                  }
                              ]
                });
            }
        };
    }
};

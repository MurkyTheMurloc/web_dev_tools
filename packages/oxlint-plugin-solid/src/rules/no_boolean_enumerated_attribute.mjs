import { getSourceCode } from "../compat.mjs";
import { messageCode } from "../utils.mjs";

// Ported from eslint-plugin-solid 0.20.1 (no-boolean-enumerated-attribute).

const INHERITED = (token) =>
    `a boolean false removes the attribute, leaving the inherited state rather than "${token}"`;
const ARIA_FALSE =
    'a boolean false removes the attribute, producing the "undefined" state rather than "false"';
const ARIA_TRUE =
    'a boolean true writes an empty attribute value, which assistive technologies do not reliably treat as "true"';

// Enumerated attributes whose boolean forms misbehave: `tokens` are the
// on/off strings, `trueBehavior` is why a boolean (or bare) true breaks
// (absent where true is harmless), `falseBehavior` why a boolean false does.
// ARIA attributes that default to "false" (aria-disabled, aria-busy, …) are
// left out: there, removing the attribute is the false state.
const ATTRIBUTES = new Map([
    [
        "draggable",
        {
            tokens: ["true", "false"],
            trueBehavior:
                'a bare or boolean-true draggable writes an empty value, which is invalid and behaves as "auto"',
            falseBehavior:
                'a boolean false removes the attribute, which behaves as "auto", not "false"'
        }
    ],
    [
        "spellcheck",
        { tokens: ["true", "false"], falseBehavior: INHERITED("false") }
    ],
    [
        "contenteditable",
        { tokens: ["true", "false"], falseBehavior: INHERITED("false") }
    ],
    ["translate", { tokens: ["yes", "no"], falseBehavior: INHERITED("no") }],
    // ARIA states whose absence means "undefined" (not checkable, not
    // expandable, hidden-ness computed from the tree), not "false".
    ...[
        "aria-checked",
        "aria-expanded",
        "aria-hidden",
        "aria-pressed",
        "aria-selected"
    ].map((name) => [
        name,
        {
            tokens: ["true", "false"],
            trueBehavior: ARIA_TRUE,
            falseBehavior: ARIA_FALSE
        }
    ])
]);

const BOOLEAN_OPERATORS = new Set([
    "===",
    "!==",
    "==",
    "!=",
    "<",
    ">",
    "<=",
    ">=",
    "in",
    "instanceof"
]);

/** Is this expression boolean by construction, without type information? */
const isProvablyBoolean = (node) => {
    switch (node.type) {
        case "Literal":
            return typeof node.value === "boolean";
        case "UnaryExpression":
            return node.operator === "!";
        case "BinaryExpression":
            return BOOLEAN_OPERATORS.has(node.operator);
        case "LogicalExpression":
            return (
                node.operator !== "??" &&
                isProvablyBoolean(node.left) &&
                isProvablyBoolean(node.right)
            );
        // Not in upstream: `open() ? true : false` is as boolean as `!!open()`.
        case "ConditionalExpression":
            return (
                isProvablyBoolean(node.consequent) &&
                isProvablyBoolean(node.alternate)
            );
        default:
            return false;
    }
};

// Enumerated attributes look boolean but take string tokens ("true"/"false",
// "yes"/"no" for translate). Solid removes an attribute whose value is `false`
// and writes an empty string for `true`, so a boolean silently produces a
// different state than the matching token. Only values that provably
// misbehave are reported; dynamic values of unknown type are left alone.
export const noBooleanEnumeratedAttributeRule = {
    meta: {
        type: "problem",
        docs: {
            description:
                'Disallow boolean values on enumerated attributes like draggable and tristate aria-*, which take string tokens — a boolean false removes the attribute instead of writing "false".',
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/no-boolean-enumerated-attribute.md"
        },
        fixable: "code",
        hasSuggestions: true,
        schema: [],
        messages: {
            booleanValue:
                '`{{name}}` is an enumerated attribute, not a boolean one: {{behavior}}. Fix: `{{name}}="{{token}}"`.',
            booleanExpression:
                "`{{name}}` is an enumerated attribute, not a boolean one: {{behavior}}. Fix: map the expression to its string tokens, `{{fix}}`.",
            useStrings:
                'Write the string tokens: {expr ? "{{trueToken}}" : "{{falseToken}}"}.'
        }
    },
    defaultOptions: [],
    create(context) {
        const sourceCode = getSourceCode(context);

        return {
            JSXAttribute(node) {
                // Only native elements: components get these as plain props.
                const element = node.parent;
                if (
                    element?.type !== "JSXOpeningElement" ||
                    element.name.type !== "JSXIdentifier" ||
                    !/^[a-z]/u.test(element.name.name) ||
                    node.name.type !== "JSXIdentifier"
                ) {
                    return;
                }
                const name = node.name.name;
                const policy = ATTRIBUTES.get(name);
                if (!policy) {
                    return;
                }
                const [trueToken, falseToken] = policy.tokens;

                // A bare attribute is `true`, an empty attribute value.
                if (!node.value) {
                    if (policy.trueBehavior) {
                        context.report({
                            node,
                            messageId: "booleanValue",
                            data: {
                                name,
                                behavior: policy.trueBehavior,
                                token: trueToken
                            },
                            fix: (fixer) =>
                                fixer.insertTextAfter(node, `="${trueToken}"`)
                        });
                    }
                    return;
                }

                if (node.value.type !== "JSXExpressionContainer") {
                    return;
                }
                const expression = node.value.expression;

                if (
                    expression.type === "Literal" &&
                    typeof expression.value === "boolean"
                ) {
                    const behavior = expression.value
                        ? policy.trueBehavior
                        : policy.falseBehavior;
                    if (!behavior) {
                        return;
                    }
                    const token = expression.value ? trueToken : falseToken;
                    context.report({
                        node: node.value,
                        messageId: "booleanValue",
                        data: { name, behavior, token },
                        fix: (fixer) =>
                            fixer.replaceText(node.value, `"${token}"`)
                    });
                    return;
                }

                if (isProvablyBoolean(expression)) {
                    // A ternary test needs parentheses: `a ? b : c ? …` nests.
                    const test =
                        expression.type === "ConditionalExpression"
                            ? `(${sourceCode.getText(expression)})`
                            : sourceCode.getText(expression);
                    const mapped = `{${test} ? "${trueToken}" : "${falseToken}"}`;
                    context.report({
                        node: node.value,
                        messageId: "booleanExpression",
                        data: {
                            name,
                            behavior: policy.falseBehavior,
                            fix: messageCode(
                                `${name}=${mapped}`,
                                `${name}={on() ? "${trueToken}" : "${falseToken}"}`
                            )
                        },
                        suggest: [
                            {
                                messageId: "useStrings",
                                data: { trueToken, falseToken },
                                fix: (fixer) =>
                                    fixer.replaceText(node.value, mapped)
                            }
                        ]
                    });
                }
            }
        };
    }
};

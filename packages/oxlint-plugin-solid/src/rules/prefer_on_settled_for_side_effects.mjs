// Ported from eslint-plugin-solid 0.20.1 (prefer-onSettled-for-side-effects).
// A component body runs during setup, on the server too when rendering there,
// and before the DOM has settled; timers, global listeners and observers
// started there leak on the server and fire early on the client. `onSettled`
// runs client-side at the right time. `onCleanup` is never reported: it is
// legitimate on its own, and a paired one is a symptom of setup work that
// belongs in `onSettled`, not the offense.
import {
    findParent,
    getFunctionName,
    isFunctionNode,
    isJSXElementOrFragment
} from "../utils.mjs";

const TIMER_CALLS = new Set(["setInterval", "setTimeout"]);
const OBSERVER_CONSTRUCTORS = new Set([
    "IntersectionObserver",
    "MutationObserver",
    "PerformanceObserver",
    "ResizeObserver"
]);
const LISTENER_TARGETS = new Set(["document", "window"]);

/** PascalCase-named or returning JSX. */
function isComponentLike(fn) {
    if (getFunctionName(fn)?.match(/^[A-Z]/u)) {
        return true;
    }
    if (fn.body.type !== "BlockStatement") {
        return isJSXElementOrFragment(fn.body);
    }
    return fn.body.body.some((statement) => {
        return (
            statement.type === "ReturnStatement" &&
            isJSXElementOrFragment(statement.argument)
        );
    });
}

export const preferOnSettledForSideEffectsRule = {
    meta: {
        type: "suggestion",
        docs: {
            description:
                "Enforce running side-effectful setup (timers, global listeners, observers) inside `onSettled` instead of the component body.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/prefer-onSettled-for-side-effects.md"
        },
        schema: [],
        messages: {
            sideEffectInBody:
                "{{name}} in the component body runs during setup, on the server too when rendering there, before the DOM has settled. Fix: move it into `onSettled(() => { …; return cleanup; })` from `solid-js`, and return the matching cleanup (`clearInterval`, `removeEventListener`, `disconnect`) from that callback. Do not: guard it with `isServer` and leave it in the body; it still runs before the DOM has settled."
        }
    },
    defaultOptions: [],
    create(context) {
        // Only calls made directly in a component body; the same call in
        // onSettled, an effect or an event handler has another enclosing
        // function.
        function report(node, name) {
            const enclosing = findParent(node, isFunctionNode);
            if (enclosing && isComponentLike(enclosing)) {
                context.report({
                    data: { name },
                    messageId: "sideEffectInBody",
                    node
                });
            }
        }

        return {
            CallExpression(node) {
                const { callee } = node;
                if (
                    callee.type === "Identifier" &&
                    TIMER_CALLS.has(callee.name)
                ) {
                    report(node, `\`${callee.name}\``);
                } else if (
                    callee.type === "MemberExpression" &&
                    !callee.computed &&
                    callee.property.type === "Identifier" &&
                    callee.property.name === "addEventListener" &&
                    callee.object.type === "Identifier" &&
                    LISTENER_TARGETS.has(callee.object.name)
                ) {
                    report(node, `\`${callee.object.name}.addEventListener\``);
                }
            },
            NewExpression(node) {
                if (
                    node.callee.type === "Identifier" &&
                    OBSERVER_CONSTRUCTORS.has(node.callee.name)
                ) {
                    report(node, `\`new ${node.callee.name}\``);
                }
            }
        };
    }
};

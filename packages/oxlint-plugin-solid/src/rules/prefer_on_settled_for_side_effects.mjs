// Ported from eslint-plugin-solid 0.20.1 (prefer-onSettled-for-side-effects).
// A component body runs during setup, on the server too when rendering there,
// and before the DOM has settled; timers, global listeners and observers
// started there leak on the server and fire early on the client. `onSettled`
// runs client-side at the right time. `onCleanup` is never reported: it is
// legitimate on its own, and a paired one is a symptom of setup work that
// belongs in `onSettled`, not the offense.

import { isComponentShaped } from "../utils.mjs";

const TIMER_CALLS = new Set(["setInterval", "setTimeout"]);
const OBSERVER_CONSTRUCTORS = new Set([
    "IntersectionObserver",
    "MutationObserver",
    "PerformanceObserver",
    "ResizeObserver"
]);
const LISTENER_TARGETS = new Set(["document", "window"]);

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
        // Only calls made directly in a component body: a component-shaped
        // function with JSX of its own (nested returns included; a PascalCase
        // name alone is not enough, `function Poller() { setInterval(…) }` is
        // a factory). A handler or an onSettled/effect callback is not one,
        // even when it creates JSX (`toast(<span />)`).
        const functionStack = [];
        const enterFunction = () => {
            functionStack.push({ calls: [], hasJSX: false });
        };
        const exitFunction = (node) => {
            const { calls, hasJSX } = functionStack.pop();
            if (hasJSX && isComponentShaped(node)) {
                for (const { name, node } of calls) {
                    context.report({
                        data: { name },
                        messageId: "sideEffectInBody",
                        node
                    });
                }
            }
        };
        const markJSX = () => {
            const current = functionStack.at(-1);
            if (current) {
                current.hasJSX = true;
            }
        };
        function report(node, name) {
            functionStack.at(-1)?.calls.push({ name, node });
        }

        return {
            ArrowFunctionExpression: enterFunction,
            "ArrowFunctionExpression:exit": exitFunction,
            FunctionDeclaration: enterFunction,
            "FunctionDeclaration:exit": exitFunction,
            FunctionExpression: enterFunction,
            "FunctionExpression:exit": exitFunction,
            JSXElement: markJSX,
            JSXFragment: markJSX,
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

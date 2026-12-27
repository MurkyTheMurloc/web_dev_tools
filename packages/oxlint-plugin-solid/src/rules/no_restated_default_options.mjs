import { findVariableInScope, getScope } from "../compat.mjs";
import { trackImports } from "../utils.mjs";

// Defaults of Solid 2.0 (client/flow.ts): <For> is keyed, <Show> and <Match>
// are not.
const JSX_PROP_DEFAULTS = {
    For: { keyed: true },
    Match: { keyed: false },
    Show: { keyed: false }
};
const COMPONENTS = Object.keys(JSX_PROP_DEFAULTS);

// Port of eslint-plugin-solid's `no-restated-default-options` (0.20.1):
// `<For keyed>` or `<Show keyed={false}>` only restate the default.
export const noRestatedDefaultOptionsRule = {
    meta: {
        docs: {
            description:
                "Disallow restating a prop or option value that is already the default.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/no-restated-default-options.md"
        },
        fixable: "code",
        messages: {
            restatedDefault:
                "`{{prop}}={{{value}}}` is already the default for `<{{component}}>`. Fix: remove it."
        },
        schema: [],
        type: "suggestion"
    },
    defaultOptions: [],
    create(context) {
        const { handleImportDeclaration, matchImport } = trackImports();

        // A local declaration of the name is never Solid's; an import is
        // Solid's when it comes from Solid (aliases included); an unbound
        // <For>/<Show>/<Match> is, because the compiler auto-imports them.
        function resolveComponent(element) {
            const { name } = element.name;
            const variable = findVariableInScope(
                getScope(context, element),
                name
            );
            if (variable === null) {
                return COMPONENTS.includes(name) ? name : undefined;
            }
            return variable.defs[0]?.type === "ImportBinding"
                ? matchImport(COMPONENTS, name)
                : undefined;
        }

        return {
            ImportDeclaration: handleImportDeclaration,
            JSXAttribute(node) {
                const element = node.parent;
                if (
                    node.name.type !== "JSXIdentifier" ||
                    element.name.type !== "JSXIdentifier"
                ) {
                    return;
                }
                // After a spread, the prop overrides what the spread passes
                // and restates nothing.
                if (
                    element.attributes
                        .slice(0, element.attributes.indexOf(node))
                        .some(
                            (attribute) =>
                                attribute.type === "JSXSpreadAttribute"
                        )
                ) {
                    return;
                }
                const component = resolveComponent(element);
                const prop = node.name.name;
                if (
                    component === undefined ||
                    !Object.hasOwn(JSX_PROP_DEFAULTS[component], prop)
                ) {
                    return;
                }

                let stated = null;
                if (node.value === null) {
                    // `<Show keyed>` is `keyed={true}`.
                    stated = true;
                } else if (
                    node.value.type === "JSXExpressionContainer" &&
                    node.value.expression.type === "Literal" &&
                    typeof node.value.expression.value === "boolean"
                ) {
                    stated = node.value.expression.value;
                }
                if (stated !== JSX_PROP_DEFAULTS[component][prop]) {
                    return;
                }

                context.report({
                    data: {
                        component: element.name.name,
                        prop,
                        value: String(stated)
                    },
                    fix: (fixer) => fixer.remove(node),
                    messageId: "restatedDefault",
                    node
                });
            }
        };
    }
};

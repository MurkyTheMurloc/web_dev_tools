import { actionYieldAfterAwaitRule } from "./rules/action_yield_after_await.mjs";
import componentsReturnOnceRule from "./rules/components_return_once.mjs";
import eventHandlersRule from "./rules/event_handlers.mjs";
import filenameMatchesExportRule from "./rules/filename_matches_export.mjs";
import functionSizeRule from "./rules/function_size.mjs";
import importsRule from "./rules/imports.mjs";
import initDeclarationsRule from "./rules/init_declarations.mjs";
import jsxNoDuplicatePropsRule from "./rules/jsx_no_duplicate_props.mjs";
import { jsxNoScriptUrlRule } from "./rules/jsx_no_script_url.mjs";
import jsxNoUndefRule from "./rules/jsx_no_undef.mjs";
import { jsxUsesVarsRule } from "./rules/jsx_uses_vars.mjs";
import { noAccessorAsPropRule } from "./rules/no_accessor_as_prop.mjs";
import { noArrayHandlersRule } from "./rules/no_array_handlers.mjs";
import { noBooleanEnumeratedAttributeRule } from "./rules/no_boolean_enumerated_attribute.mjs";
import noCleanupInEffectApplyRule from "./rules/no_cleanup_in_effect_apply.mjs";
import noDestructureRule from "./rules/no_destructure.mjs";
import noInnerhtmlRule from "./rules/no_innerhtml.mjs";
import noMagicNumbersRule from "./rules/no_magic_numbers.mjs";
import noModuleScopeReactivePrimitiveRule from "./rules/no_module_scope_reactive_primitive.mjs";
import noOwnedPrimitivesInRefRule from "./rules/no_owned_primitives_in_ref.mjs";
import noProxyApisRule from "./rules/no_proxy_apis.mjs";
import noReactDepsRule from "./rules/no_react_deps.mjs";
import { noReactSpecificPropsRule } from "./rules/no_react_specific_props.mjs";
import { noRestatedDefaultOptionsRule } from "./rules/no_restated_default_options.mjs";
import { noServerImportInClientRule } from "./rules/no_server_import_in_client.mjs";
import noSetterInEffectRule from "./rules/no_setter_in_effect.mjs";
import noSingleArgCreateEffectRule from "./rules/no_single_arg_create_effect.mjs";
import { noStoreMutationOutsideSetterRule } from "./rules/no_store_mutation_outside_setter.mjs";
import noUnassignedVarsRule from "./rules/no_unassigned_vars.mjs";
import noUnknownNamespacesRule from "./rules/no_unknown_namespaces.mjs";
import noUntrackedEffectReadRule from "./rules/no_untracked_effect_read.mjs";
import { noUnusedSignalRule } from "./rules/no_unused_signal.mjs";
import noWriteInPureComputationRule from "./rules/no_write_in_pure_computation.mjs";
import { preferArrowComponentsRule } from "./rules/prefer_arrow_components.mjs";
import preferClassObjectRule from "./rules/prefer_class_object.mjs";
import preferDestructuringRule from "./rules/prefer_destructuring.mjs";
import preferForRule from "./rules/prefer_for.mjs";
import { preferOnSettledForSideEffectsRule } from "./rules/prefer_on_settled_for_side_effects.mjs";
import preferRefShorthandRule from "./rules/prefer_ref_shorthand.mjs";
import preferShowRule from "./rules/prefer_show.mjs";
import { preferStructuredClassRule } from "./rules/prefer_structured_class.mjs";
import { reactiveAsyncRule } from "./rules/reactive_async.mjs";
import reactivityRule from "./rules/reactivity.mjs";
import { removedApiRule } from "./rules/removed_api.mjs";
import selfClosingCompRule from "./rules/self_closing_comp.mjs";
import { strictVoidReturnRule } from "./rules/strict_void_return.mjs";
import stylePropRule from "./rules/style_prop.mjs";
import typedMergeDefaultsRule from "./rules/typed_merge_defaults.mjs";
import validateJsxNestingRule from "./rules/validate_jsx_nesting.mjs";

const extendedPlugin = {
    meta: {
        name: "solid",
        version: "0.14.5"
    },
    rules: {
        "action-yield-after-await": actionYieldAfterAwaitRule,
        "components-return-once": componentsReturnOnceRule,
        "event-handlers": eventHandlersRule,
        "filename-matches-export": filenameMatchesExportRule,
        "function-size": functionSizeRule,
        imports: importsRule,
        "init-declarations": initDeclarationsRule,
        "jsx-no-duplicate-props": jsxNoDuplicatePropsRule,
        "jsx-no-script-url": jsxNoScriptUrlRule,
        "jsx-no-undef": jsxNoUndefRule,
        "jsx-uses-vars": jsxUsesVarsRule,
        "no-accessor-as-prop": noAccessorAsPropRule,
        "no-array-handlers": noArrayHandlersRule,
        "no-boolean-enumerated-attribute": noBooleanEnumeratedAttributeRule,
        "no-cleanup-in-effect-apply": noCleanupInEffectApplyRule,
        "no-destructure": noDestructureRule,
        "no-innerhtml": noInnerhtmlRule,
        "no-magic-numbers": noMagicNumbersRule,
        "no-module-scope-reactive-primitive":
            noModuleScopeReactivePrimitiveRule,
        "no-owned-primitives-in-ref": noOwnedPrimitivesInRefRule,
        "no-proxy-apis": noProxyApisRule,
        "no-react-deps": noReactDepsRule,
        "no-react-specific-props": noReactSpecificPropsRule,
        "no-restated-default-options": noRestatedDefaultOptionsRule,
        "no-setter-in-effect": noSetterInEffectRule,
        "no-server-import-in-client": noServerImportInClientRule,
        "no-single-arg-create-effect": noSingleArgCreateEffectRule,
        "no-store-mutation-outside-setter": noStoreMutationOutsideSetterRule,
        "no-unassigned-vars": noUnassignedVarsRule,
        "no-unknown-namespaces": noUnknownNamespacesRule,
        "no-untracked-effect-read": noUntrackedEffectReadRule,
        "no-unused-signal": noUnusedSignalRule,
        "no-write-in-pure-computation": noWriteInPureComputationRule,
        "prefer-arrow-components": preferArrowComponentsRule,
        "prefer-class-object": preferClassObjectRule,
        "prefer-destructuring": preferDestructuringRule,
        "prefer-for": preferForRule,
        "prefer-onSettled-for-side-effects": preferOnSettledForSideEffectsRule,
        "prefer-ref-shorthand": preferRefShorthandRule,
        "prefer-show": preferShowRule,
        "prefer-structured-class": preferStructuredClassRule,
        "reactive-async": reactiveAsyncRule,
        reactivity: reactivityRule,
        "removed-api": removedApiRule,
        "self-closing-comp": selfClosingCompRule,
        "strict-void-return": strictVoidReturnRule,
        "style-prop": stylePropRule,
        "typed-merge-defaults": typedMergeDefaultsRule,
        "validate-jsx-nesting": validateJsxNestingRule
    }
};

// oxlint-disable-next-line import/no-default-export -- Oxlint JS plugins require a default export surface.
export default extendedPlugin;

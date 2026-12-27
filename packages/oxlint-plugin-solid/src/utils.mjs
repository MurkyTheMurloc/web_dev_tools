import { findVariable } from "./compat.mjs";

const DOM_ELEMENT_REGEX = /^[a-z]/;
const PROPS_REGEX = /[pP]rops/;
const FUNCTION_TYPES = [
    "FunctionExpression",
    "ArrowFunctionExpression",
    "FunctionDeclaration"
];
const PROGRAM_OR_FUNCTION_TYPES = ["Program", ...FUNCTION_TYPES];

export function isDOMElementName(name) {
    return DOM_ELEMENT_REGEX.test(name);
}

/** `const [value, setValue] = createSignal(...)` -> "value". */
export function getGetterName(declarator) {
    if (declarator.id.type !== "ArrayPattern") {
        return null;
    }

    const [element] = declarator.id.elements;

    return element?.type === "Identifier" ? element.name : null;
}

/** `count` -> `count`, `props.value` -> `value`. */
export function localName(name) {
    return name.slice(name.lastIndexOf(".") + 1);
}

export function isPropsByName(name) {
    return PROPS_REGEX.test(name);
}

// Code quoted in a lint message: the text itself when it fits on one short
// line, else the fallback pattern, so a message never carries a whole block.
const MESSAGE_CODE_MAX_LENGTH = 100;
export function messageCode(text, fallback) {
    return text.length <= MESSAGE_CODE_MAX_LENGTH && !text.includes("\n")
        ? text
        : fallback;
}

export function find(node, predicate) {
    let currentNode = node;

    while (currentNode) {
        if (predicate(currentNode)) {
            return currentNode;
        }

        currentNode = currentNode.parent;
    }

    return null;
}

export function findParent(node, predicate) {
    return node.parent ? find(node.parent, predicate) : null;
}

export function trace(node, context) {
    if (node.type !== "Identifier") {
        return node;
    }

    const variable = findVariable(context, node);
    if (!variable) {
        return node;
    }

    const definition = variable.defs[0];
    switch (definition?.type) {
        case "FunctionName":
        case "ClassName":
        case "ImportBinding":
            return definition.node;
        case "Variable":
            if (
                (definition.node.parent.kind === "const" ||
                    variable.references.every((reference) => {
                        return reference.init || reference.isReadOnly();
                    })) &&
                definition.node.id.type === "Identifier" &&
                definition.node.init
            ) {
                return trace(definition.node.init, context);
            }
            break;
        default:
            break;
    }

    return node;
}

export function ignoreTransparentWrappers(node, up = false) {
    if (
        node.type === "TSAsExpression" ||
        node.type === "TSNonNullExpression" ||
        node.type === "TSSatisfiesExpression"
    ) {
        const nextNode = up ? node.parent : node.expression;
        if (nextNode) {
            return ignoreTransparentWrappers(nextNode, up);
        }
    }

    return node;
}

export function isFunctionNode(node) {
    return Boolean(node) && FUNCTION_TYPES.includes(node.type);
}

export function isProgramOrFunctionNode(node) {
    return Boolean(node) && PROGRAM_OR_FUNCTION_TYPES.includes(node.type);
}

export function isJSXElementOrFragment(node) {
    return node?.type === "JSXElement" || node?.type === "JSXFragment";
}

export function getFunctionName(node) {
    if (
        (node.type === "FunctionDeclaration" ||
            node.type === "FunctionExpression") &&
        node.id != null
    ) {
        return node.id.name;
    }

    if (
        node.parent?.type === "VariableDeclarator" &&
        node.parent.id.type === "Identifier"
    ) {
        return node.parent.id.name;
    }

    return null;
}

/**
 * Component-shaped, as in no-destructure and components-return-once: not
 * lowercase-named, not a render prop, and not a plain call argument unless the
 * callee is PascalCase (a HOC).
 */
export function isComponentShaped(node) {
    const parent = node.parent;
    return (
        !getFunctionName(node)?.match(/^[a-z]/u) &&
        parent?.type !== "JSXExpressionContainer" &&
        !(
            parent?.type === "CallExpression" &&
            parent.arguments.includes(node) &&
            !parent.callee.name?.match(/^[A-Z]/u)
        )
    );
}

export function findInScope(node, scope, predicate) {
    const foundNode = find(node, (innerNode) => {
        return innerNode === scope || predicate(innerNode);
    });

    return foundNode === scope && !predicate(node) ? null : foundNode;
}

export function getCommentBefore(node, sourceCode) {
    return sourceCode.getCommentsBefore(node).find((comment) => {
        return comment.loc.end.line >= node.loc.start.line - 1;
    });
}

export function getCommentAfter(node, sourceCode) {
    return sourceCode.getCommentsAfter(node).find((comment) => {
        return comment.loc.start.line === node.loc.end.line;
    });
}

/**
 * Matches names against exact strings, `*` wildcards (`use*Store`) and regexes
 * written as "/pattern/" strings.
 */
export function createNameMatcher(patterns) {
    const matchers = patterns.map((entry) => {
        if (entry.length > 2 && entry.startsWith("/") && entry.endsWith("/")) {
            try {
                return new RegExp(entry.slice(1, -1));
            } catch {
                return entry;
            }
        }
        if (entry.includes("*")) {
            const escaped = entry
                .split("*")
                .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
                .join("[a-zA-Z0-9_$]*");
            return new RegExp(`^${escaped}$`);
        }
        return entry;
    });
    return (name) =>
        matchers.some((matcher) =>
            typeof matcher === "string" ? matcher === name : matcher.test(name)
        );
}

// Solid 2.0 split the runtime across packages: `solid-js` keeps the core and
// the store APIs, while `@solidjs/web`, `@solidjs/h`, `@solidjs/html` and
// `@solidjs/universal` own the renderers. Match both layouts.
export const SOLID_SOURCE_REGEX = /^(?:solid-js|@solidjs\/[a-z-]+)(?:\/|$)/;

export function trackImports(fromModule = SOLID_SOURCE_REGEX) {
    const importMap = new Map();

    function handleImportDeclaration(node) {
        if (!fromModule.test(node.source.value)) {
            return;
        }

        for (const specifier of node.specifiers) {
            if (specifier.type === "ImportSpecifier") {
                importMap.set(specifier.imported.name, specifier.local.name);
            }
        }
    }

    function matchImport(imports, value) {
        const importList = Array.isArray(imports) ? imports : [imports];
        return importList.find((importName) => {
            return importMap.get(importName) === value;
        });
    }

    return {
        handleImportDeclaration,
        matchImport
    };
}

/**
 * The callee is declared in this file (`const createStore = …`, a parameter, a
 * function) rather than imported, so it is not Solid's even when its name
 * matches an import elsewhere.
 */
export function isLocalFunction(context, identifier) {
    const definition = findVariable(context, identifier)?.defs[0];
    return Boolean(definition) && definition.type !== "ImportBinding";
}

export function appendImports(fixer, sourceCode, importNode, identifiers) {
    const identifiersString = identifiers.join(", ");
    const namedSpecifier = importNode.specifiers
        .slice()
        .reverse()
        .find((specifier) => {
            return specifier.type === "ImportSpecifier";
        });

    if (namedSpecifier) {
        return fixer.insertTextAfter(namedSpecifier, `, ${identifiersString}`);
    }

    // A namespace import cannot share a declaration with named imports
    // (`import * as X, { a }` and `import X, { a }, * as Y` do not parse), so
    // the names get a declaration of their own right after it.
    if (
        importNode.specifiers.some((specifier) => {
            return specifier.type === "ImportNamespaceSpecifier";
        })
    ) {
        return fixer.insertTextAfter(
            importNode,
            `\nimport ${importNode.importKind === "type" ? "type " : ""}{ ${identifiersString} } from ${sourceCode.getText(importNode.source)};`
        );
    }

    const defaultSpecifier = importNode.specifiers.find((specifier) => {
        return specifier.type === "ImportDefaultSpecifier";
    });

    if (defaultSpecifier) {
        return fixer.insertTextAfter(
            defaultSpecifier,
            `, { ${identifiersString} }`
        );
    }

    if (importNode.specifiers.length === 0) {
        const [importToken, maybeBrace] = sourceCode.getFirstTokens(
            importNode,
            {
                count: 2
            }
        );

        if (maybeBrace?.value === "{") {
            return fixer.insertTextAfter(maybeBrace, ` ${identifiersString} `);
        }

        return importToken
            ? fixer.insertTextAfter(
                  importToken,
                  ` { ${identifiersString} } from`
              )
            : null;
    }

    return null;
}

export function insertImports(
    fixer,
    sourceCode,
    source,
    identifiers,
    aboveImport,
    isType = false
) {
    const identifiersString = identifiers.join(", ");
    const programNode = sourceCode.ast;
    const firstImport =
        aboveImport ||
        programNode.body.find((node) => {
            return node.type === "ImportDeclaration";
        });

    if (firstImport) {
        return fixer.insertTextBeforeRange(
            (getCommentBefore(firstImport, sourceCode) ?? firstImport).range,
            `import ${isType ? "type " : ""}{ ${identifiersString} } from "${source}";\n`
        );
    }

    const importText = `import ${isType ? "type " : ""}{ ${identifiersString} } from "${source}";\n`;
    // No import to go above: the new one goes in front of the first statement
    // that is not a directive. In front of `"use client"` it would end the
    // directive prologue, and the directive would stop being one.
    const firstStatement = programNode.body.find((node) => {
        return typeof node.directive !== "string";
    });
    if (firstStatement) {
        return fixer.insertTextBeforeRange(
            (getCommentBefore(firstStatement, sourceCode) ?? firstStatement)
                .range,
            importText
        );
    }

    const lastDirective = programNode.body.at(-1);
    if (lastDirective) {
        return fixer.insertTextAfter(lastDirective, `\n${importText}`);
    }

    return fixer.insertTextBeforeRange([0, 0], importText);
}

export function removeSpecifier(fixer, sourceCode, specifier, pure = true) {
    const declaration = specifier.parent;
    if (declaration.specifiers.length === 1 && pure) {
        return fixer.remove(declaration);
    }

    const maybeComma = sourceCode.getTokenAfter(specifier);
    if (maybeComma?.value === ",") {
        // The space after the comma goes too, or `{ a, b }` turns into `{  b }`.
        const spaceAfter = /^\s*/u.exec(
            sourceCode.text.slice(maybeComma.range[1])
        );
        return fixer.removeRange([
            specifier.range[0],
            maybeComma.range[1] + (spaceAfter?.[0].length ?? 0)
        ]);
    }

    // The last specifier without a trailing comma: the comma in front of it
    // goes with it, or `{ a, b }` turns into `{ a,  }`.
    const maybeCommaBefore = sourceCode.getTokenBefore(specifier);
    if (maybeCommaBefore?.value === ",") {
        return fixer.removeRange([
            maybeCommaBefore.range[0],
            specifier.range[1]
        ]);
    }

    return fixer.remove(specifier);
}

/**
 * Whether `declaration` can take one more named specifier of a kind: a value
 * never goes into an `import type`, and `import type D, { T }` and `import type *
 * as ns, { T }` do not exist.
 */
export function canTakeSpecifier(declaration, isType) {
    if (declaration.importKind !== "type") {
        return true;
    }

    return (
        isType &&
        declaration.specifiers.every((specifier) => {
            return specifier.type === "ImportSpecifier";
        })
    );
}

export function jsxPropName(prop) {
    if (prop.name.type === "JSXNamespacedName") {
        return `${prop.name.namespace.name}:${prop.name.name.name}`;
    }

    return prop.name.name;
}

export function* jsxGetAllProps(props) {
    for (const attribute of props) {
        if (
            attribute.type === "JSXSpreadAttribute" &&
            attribute.argument.type === "ObjectExpression"
        ) {
            for (const property of attribute.argument.properties) {
                if (property.type !== "Property") {
                    continue;
                }

                if (property.key.type === "Identifier") {
                    yield [property.key.name, property.key];
                    continue;
                }

                if (property.key.type === "Literal") {
                    yield [String(property.key.value), property.key];
                }
            }

            continue;
        }

        if (attribute.type === "JSXAttribute") {
            yield [jsxPropName(attribute), attribute.name];
        }
    }
}

export function jsxHasProp(props, prop) {
    for (const [propName] of jsxGetAllProps(props)) {
        if (propName === prop) {
            return true;
        }
    }

    return false;
}

export function jsxGetProp(props, prop) {
    return props.find((attribute) => {
        return (
            attribute.type !== "JSXSpreadAttribute" &&
            prop === jsxPropName(attribute)
        );
    });
}

/**
 * Visit `node` and everything below it, stopping at nested functions.
 *
 * What a function does itself is a different question from what a callback it
 * creates does later, so the rules that reason about "this body" do not look
 * into inner functions.
 */
export function walkOwnBody(node, visit) {
    if (node === null || typeof node !== "object") {
        return;
    }

    visit(node);

    for (const [key, value] of Object.entries(node)) {
        if (key === "parent") {
            continue;
        }

        const candidates = Array.isArray(value) ? value : [value];
        for (const candidate of candidates) {
            if (
                candidate !== null &&
                typeof candidate === "object" &&
                typeof candidate.type === "string" &&
                !isFunctionNode(candidate)
            ) {
                walkOwnBody(candidate, visit);
            }
        }
    }
}

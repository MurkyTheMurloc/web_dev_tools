import { findVariable, getSourceCode } from "../compat.mjs";
import {
    findParent,
    ignoreTransparentWrappers,
    isFunctionNode,
    SOLID_SOURCE_REGEX,
    walkOwnBody
} from "../utils.mjs";

const TRANSPARENT_WRAPPERS = new Set([
    "TSAsExpression",
    "TSNonNullExpression",
    "TSSatisfiesExpression"
]);

// The outermost `as`/`!`/`satisfies` around `node`.
function wrappedNode(node) {
    let current = node;
    while (
        TRANSPARENT_WRAPPERS.has(current.parent?.type) &&
        current.parent.expression === current
    ) {
        current = current.parent;
    }
    return current;
}

function importedName(specifier) {
    return specifier.imported.type === "Identifier"
        ? specifier.imported.name
        : specifier.imported.value;
}

function isActionProperty(callee) {
    return callee.computed
        ? callee.property.type === "Literal" &&
              callee.property.value === "action"
        : callee.property.type === "Identifier" &&
              callee.property.name === "action";
}

function hasOwnAwait(node) {
    let found = false;
    if (node !== null && !isFunctionNode(node)) {
        walkOwnBody(node, (child) => {
            found ||= child.type === "AwaitExpression";
        });
    }
    return found;
}

function isBareYield(statement) {
    return (
        statement?.type === "ExpressionStatement" &&
        statement.expression.type === "YieldExpression" &&
        statement.expression.argument === null &&
        !statement.expression.delegate
    );
}

// The statement around `node` inside `fn`.
function enclosingStatement(node, fn) {
    let statement = node;
    while (
        statement.parent &&
        statement.parent !== fn &&
        !statement.type.endsWith("Statement") &&
        statement.type !== "VariableDeclaration"
    ) {
        statement = statement.parent;
    }
    return statement;
}

/**
 * Port of eslint-plugin-solid's `action-yield-after-await` (0.20.1). In an
 * `action(async function* () { ... })` the code after an `await` runs outside
 * the action's transaction until the next bare `yield` re-enters it.
 */
export const actionYieldAfterAwaitRule = {
    meta: {
        docs: {
            description:
                "Require a bare yield after await in Solid action generators.",
            url: "https://github.com/solidjs-community/eslint-plugin-solid/blob/main/packages/eslint-plugin-solid/docs/action-yield-after-await.md"
        },
        fixable: "code",
        messages: {
            missingYield:
                "Code after this `await` runs outside the action's transaction. Fix: put a bare `yield;` right after the statement, before any write or reader creation."
        },
        schema: [],
        type: "problem"
    },
    defaultOptions: [],
    create(context) {
        const sourceCode = getSourceCode(context);

        // `action` imported by name (aliases too) or through a namespace from
        // a Solid module; a shadowing binding is someone else's.
        function isAction(node) {
            const callee = ignoreTransparentWrappers(node);
            let identifier = callee;
            let namespace = false;
            if (
                callee.type === "MemberExpression" &&
                callee.object.type === "Identifier" &&
                isActionProperty(callee)
            ) {
                identifier = callee.object;
                namespace = true;
            } else if (callee.type !== "Identifier") {
                return false;
            }

            const definition = findVariable(context, identifier)?.defs[0];
            const declaration = definition?.parent;
            if (
                definition?.type !== "ImportBinding" ||
                declaration?.type !== "ImportDeclaration" ||
                declaration.importKind === "type" ||
                !SOLID_SOURCE_REGEX.test(declaration.source.value)
            ) {
                return false;
            }
            const specifier = definition.node;
            return namespace
                ? specifier.type === "ImportNamespaceSpecifier"
                : specifier.type === "ImportSpecifier" &&
                      specifier.importKind !== "type" &&
                      importedName(specifier) === "action";
        }

        // Declarations and assignments to a local name do nothing after the
        // await; member assignments may run a setter, so they count as work.
        function isSimpleStatement(statement, node) {
            let root = null;
            if (statement.type === "ExpressionStatement") {
                root = ignoreTransparentWrappers(statement.expression);
                if (
                    root.type === "AssignmentExpression" &&
                    root.operator === "=" &&
                    root.left.type === "Identifier" &&
                    findVariable(context, root.left)?.defs.some(
                        (definition) =>
                            definition.type === "Variable" ||
                            definition.type === "Parameter" ||
                            definition.type === "CatchClause"
                    )
                ) {
                    root = root.right;
                }
            }
            if (
                statement.type === "VariableDeclaration" &&
                statement.declarations.length === 1 &&
                statement.declarations[0].id.type === "Identifier"
            ) {
                root = statement.declarations[0].init;
            }
            return root !== null && ignoreTransparentWrappers(root) === node;
        }

        return {
            AwaitExpression(node) {
                const fn = findParent(node, isFunctionNode);
                if (
                    fn?.type !== "FunctionExpression" ||
                    !fn.async ||
                    !fn.generator
                ) {
                    return;
                }
                const argument = wrappedNode(fn);
                const call = argument.parent;
                if (
                    call?.type !== "CallExpression" ||
                    call.arguments[0] !== argument ||
                    !isAction(call.callee)
                ) {
                    return;
                }

                // `yield await x` re-enters with nothing evaluated in between.
                const yielded = wrappedNode(node);
                if (
                    yielded.parent?.type === "YieldExpression" &&
                    yielded.parent.argument === yielded &&
                    !yielded.parent.delegate
                ) {
                    return;
                }

                const statement = enclosingStatement(node, fn);
                const simple = isSimpleStatement(statement, node);
                const { parent } = statement;
                let siblings = null;
                if (parent?.type === "BlockStatement") {
                    siblings = parent.body;
                } else if (parent?.type === "SwitchCase") {
                    siblings = parent.consequent;
                }
                const index = siblings?.indexOf(statement) ?? -1;
                if (simple && index >= 0 && isBareYield(siblings[index + 1])) {
                    return;
                }

                // A nested await still continues inside this await's operand.
                const fixable =
                    simple && siblings !== null && !hasOwnAwait(node.argument);
                context.report({
                    fix: fixable
                        ? (fixer) =>
                              fixer.insertTextAfter(
                                  statement,
                                  sourceCode.getText(statement).endsWith(";")
                                      ? " yield;"
                                      : "; yield;"
                              )
                        : undefined,
                    messageId: "missingYield",
                    node
                });
            }
        };
    }
};

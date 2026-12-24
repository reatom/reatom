import type * as estree from 'estree'
import type { Rule, Scope } from 'eslint'
import { reatomFactoryPattern } from '../shared.ts'

// List of functions whose callbacks must be wrapped
const CALLBACK_FUNCS = [
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'queueMicrotask',
]
const NODE_CALLBACK_FUNCS = ['process.nextTick']

// `computed` and `effect` are not in the shared list: the naming rule uses it
const CONTEXT_FUNCS = ['computed', 'effect']

function findVariable(
  node: estree.Node,
  name: string,
  sourceCode: Rule.RuleContext['sourceCode'],
): Scope.Variable | undefined {
  let scope: Scope.Scope | null = sourceCode.getScope(node)
  while (scope) {
    const variable = scope.set.get(name)
    if (variable) return variable
    scope = scope.upper
  }
  return undefined
}

// Other libraries export the same names, for example `computed` in Vue.
// Relative imports are allowed: they can re-export Reatom.
function isForeignImport(
  node: estree.Identifier,
  sourceCode: Rule.RuleContext['sourceCode'],
): boolean {
  const definition = findVariable(node, node.name, sourceCode)?.defs[0]
  // `import action = require('...')` has no source
  if (definition?.parent?.type !== 'ImportDeclaration') return false
  const source = String(definition.parent.source.value)
  return !source.startsWith('@reatom/') && !source.startsWith('.')
}

function isReatomFactory(
  callee: estree.Node,
  sourceCode: Rule.RuleContext['sourceCode'],
): boolean {
  // action(...), computed(...), effect(...)
  return (
    callee.type === 'Identifier' &&
    (reatomFactoryPattern.test(callee.name) ||
      CONTEXT_FUNCS.includes(callee.name)) &&
    !isForeignImport(callee, sourceCode)
  )
}

function isExtend(callee: estree.Node): boolean {
  // .extend(...)
  return (
    callee.type === 'MemberExpression' &&
    callee.property.type === 'Identifier' &&
    callee.property.name === 'extend'
  )
}

function isReatomContext(
  node: estree.Node,
  sourceCode: Rule.RuleContext['sourceCode'],
): boolean {
  // Walk up the AST to see if this node is in a function passed to a reatom context
  let child = node
  let parent = (node as any).parent
  let inFunction = false
  while (parent) {
    if (
      child.type === 'ArrowFunctionExpression' ||
      child.type === 'FunctionExpression'
    ) {
      inFunction = true
    }
    if (parent.type === 'CallExpression' || parent.type === 'NewExpression') {
      if (
        inFunction &&
        isReatomFactory(parent.callee, sourceCode) &&
        parent.arguments[0] === child
      ) {
        return true
      }
      if (
        inFunction &&
        isExtend(parent.callee) &&
        parent.arguments.includes(child) &&
        // An object argument belongs to another library, for example Zod
        child.type !== 'ObjectExpression'
      ) {
        return true
      }
      // Another call gets the function: `atom(urls.map(async () => ...))`
      // runs it before `atom`. Only `.extend(withSomething(...))` keeps it.
      const isExtension =
        parent.callee !== child &&
        parent.parent.type === 'CallExpression' &&
        parent.parent.callee !== parent &&
        isExtend(parent.parent.callee)
      if (!isExtension) inFunction = false
    }
    child = parent
    parent = parent.parent
  }
  return false
}

// True for a value import of Reatom `wrap`, also under an alias
function isWrapImport(variable: Scope.Variable | undefined): boolean {
  const definition = variable?.defs[0]
  if (definition?.parent?.type !== 'ImportDeclaration') return false
  const specifier = definition.node as estree.ImportSpecifier & {
    importKind?: string
  }
  const declaration = definition.parent as { importKind?: string }
  return (
    specifier.type === 'ImportSpecifier' &&
    specifier.imported.type === 'Identifier' &&
    specifier.imported.name === 'wrap' &&
    specifier.importKind !== 'type' &&
    declaration.importKind !== 'type'
  )
}

function isWrapped(
  node: estree.Node,
  sourceCode: Rule.RuleContext['sourceCode'],
): boolean {
  // Checks if node is wrap(...)
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    (node.callee.name === 'wrap' ||
      isWrapImport(findVariable(node, node.callee.name, sourceCode)))
  )
}

// The last named specifier of a value import from `@reatom/core`
function findImportSpecifier(
  sourceCode: Rule.RuleContext['sourceCode'],
): estree.ImportSpecifier | undefined {
  for (const node of sourceCode.ast.body) {
    if (
      node.type === 'ImportDeclaration' &&
      node.source.value === '@reatom/core' &&
      (node as { importKind?: string }).importKind !== 'type'
    ) {
      const specifier = node.specifiers.at(-1)
      if (specifier?.type === 'ImportSpecifier') return specifier
    }
  }
  return undefined
}

export const wrapRule: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      recommended: true,
      description:
        'Ensures await and async callbacks in Reatom context are wrapped with wrap(...)',
    },
    fixable: 'code',
    messages: {
      awaitMissingWrap:
        'Await expression in Reatom context must be wrapped with `wrap`.',
      callbackMissingWrap:
        "Callback for '{{name}}' in Reatom context must be wrapped with `wrap`.",
    },
    schema: [],
  },
  // @ts-expect-error: required by @typescript-eslint/rule-tester
  defaultOptions: [],
  create(context) {
    const sourceCode = context.sourceCode

    function createFix(node: estree.Node): Rule.ReportFixer | null {
      const text = sourceCode.getText(node)
      // `await[a][0]` has no space that separates `await` from the new call
      const before = sourceCode.text[node.range![0] - 1] ?? ''
      const space = /[\w$]/.test(before) ? ' ' : ''
      const argument = node.type === 'SequenceExpression' ? `(${text})` : text
      const wrapNode = (fixer: Rule.RuleFixer) =>
        fixer.replaceText(node, `${space}wrap(${argument})`)

      // Look outside the node: a callback can have its own `wrap` parameter
      const outer = (node as Rule.Node).parent
      const variable = findVariable(outer, 'wrap', sourceCode)
      if (variable) return isWrapImport(variable) ? wrapNode : null

      // Without a place for the import, the fix would leave `wrap` undefined
      const specifier = findImportSpecifier(sourceCode)
      if (!specifier) return null

      return (fixer) => [
        wrapNode(fixer),
        fixer.insertTextAfter(specifier, ', wrap'),
      ]
    }

    return {
      AwaitExpression(node: estree.AwaitExpression) {
        if (!isReatomContext(node, sourceCode)) return
        if (isWrapped(node.argument, sourceCode)) return
        context.report({
          node,
          messageId: 'awaitMissingWrap',
          fix: createFix(node.argument),
        })
      },
      CallExpression(node: estree.CallExpression) {
        // Check for setTimeout, setInterval, etc. in reatom context
        let calleeName = null
        if (node.callee.type === 'Identifier') {
          if (CALLBACK_FUNCS.includes(node.callee.name)) {
            calleeName = node.callee.name
          }
        } else if (
          node.callee.type === 'MemberExpression' &&
          node.callee.object.type === 'Identifier' &&
          node.callee.object.name === 'process' &&
          node.callee.property.type === 'Identifier' &&
          node.callee.property.name === 'nextTick'
        ) {
          calleeName = 'process.nextTick'
        }
        if (!calleeName) return
        // Only check if in reatom context
        if (!isReatomContext(node, sourceCode)) return
        const callbackArg = node.arguments[0]
        if (!callbackArg) return
        if (isWrapped(callbackArg, sourceCode)) return
        // Only functions or identifiers (for named functions)
        if (
          callbackArg.type === 'FunctionExpression' ||
          callbackArg.type === 'ArrowFunctionExpression' ||
          callbackArg.type === 'Identifier'
        ) {
          context.report({
            node: callbackArg,
            messageId: 'callbackMissingWrap',
            data: { name: calleeName },
            fix: createFix(callbackArg),
          })
        }
      },
    }
  },
}

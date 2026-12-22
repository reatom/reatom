import ts from '@typescript/typescript6'

/**
 * Which importers can hold a route of the module after an edit:
 *
 * - `none`: no export refers to a route;
 * - `components`: only components do, and React Fast Refresh updates them;
 * - `any`: importers must be updated.
 */
export type HeldExports = 'none' | 'components' | 'any'

const collectNames = (name: ts.BindingName, names: string[] = []): string[] => {
  if (ts.isIdentifier(name)) names.push(name.text)
  else {
    for (const element of name.elements) {
      if (ts.isBindingElement(element)) collectNames(element.name, names)
    }
  }
  return names
}

const isExported = (node: ts.Node): boolean =>
  ts.canHaveModifiers(node) &&
  !!ts
    .getModifiers(node)
    ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)

const rootOf = (node: ts.Expression): ts.Expression => {
  while (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    node = node.expression
  }
  return node
}

/**
 * `function`, `class`, and calls like `memo(App)` or `reatomComponent(() =>
 * …)`.
 */
const isComponentCode = (node: ts.Node): boolean =>
  ts.isFunctionLike(node) ||
  ts.isClassLike(node) ||
  (ts.isIdentifier(node) && /^[A-Z]/.test(node.text)) ||
  (ts.isCallExpression(node) && node.arguments.some(isComponentCode))

/** Names that the parameters and variables of a function hide from outside. */
const collectLocals = (node: ts.SignatureDeclaration): Set<string> => {
  const locals = new Set<string>()
  const visit = (child: ts.Node) => {
    if (ts.isVariableDeclaration(child) || ts.isParameter(child)) {
      for (const name of collectNames(child.name)) locals.add(name)
    }
    if (!ts.isFunctionLike(child)) ts.forEachChild(child, visit)
  }
  ts.forEachChild(node, visit)
  return locals
}

export const getHeldExports = (
  sourceFile: ts.SourceFile,
  isRouteCall: (node: ts.CallExpression) => boolean,
): HeldExports => {
  /** Code that defines or changes each top-level name. */
  const sources = new Map<string, ts.Node[]>()
  /** Names of top-level arrays, objects, maps and sets. */
  const collections = new Set<string>()
  const exported: Array<{ name: string; node?: ts.Node; local?: string }> = []

  const addSource = (name: string, node: ts.Node) => {
    const nodes = sources.get(name)
    if (nodes) nodes.push(node)
    else sources.set(name, [node])
  }

  /** `all[0] = route`, `all.push(route)`, `Object.assign(all, { route })` */
  const addMutations = (node: ts.Node, locals: ReadonlySet<string>) => {
    const addTarget = (
      target: ts.Expression,
      source: ts.Node,
      isCall = false,
    ) => {
      const root = rootOf(target)
      if (!ts.isIdentifier(root) || locals.has(root.text)) return
      // a call changes only collections, not each function or route it touches
      if (isCall && !collections.has(root.text)) return
      addSource(root.text, source)
    }

    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken
    ) {
      addTarget(node.left, node.right)
    } else if (ts.isCallExpression(node)) {
      for (const argument of node.arguments) {
        if (ts.isPropertyAccessExpression(node.expression)) {
          addTarget(node.expression, argument, true)
        }
        for (const other of node.arguments) {
          if (other !== argument) addTarget(argument, other, true)
        }
      }
    } else if (ts.isFunctionLike(node)) {
      locals = new Set([...locals, ...collectLocals(node)])
    }
    ts.forEachChild(node, (child) => addMutations(child, locals))
  }

  for (const statement of sourceFile.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList
        .declarations) {
        for (const local of collectNames(name)) {
          if (initializer) {
            addSource(local, initializer)
            if (
              ts.isArrayLiteralExpression(initializer) ||
              ts.isObjectLiteralExpression(initializer) ||
              ts.isNewExpression(initializer)
            ) {
              collections.add(local)
            }
          }
          if (isExported(statement)) exported.push({ name: local, local })
        }
      }
    } else if (
      ts.isFunctionDeclaration(statement) ||
      ts.isClassDeclaration(statement)
    ) {
      const local = statement.name?.text
      if (local) addSource(local, statement)
      if (isExported(statement)) {
        const isDefault = ts
          .getModifiers(statement)!
          .some(({ kind }) => kind === ts.SyntaxKind.DefaultKeyword)
        exported.push({
          name: isDefault ? 'default' : local!,
          node: statement,
        })
      }
    } else if (ts.isExportAssignment(statement)) {
      const { expression } = statement
      exported.push(
        ts.isIdentifier(expression)
          ? { name: 'default', local: expression.text }
          : { name: 'default', node: expression },
      )
    } else if (
      ts.isExportDeclaration(statement) &&
      !statement.moduleSpecifier &&
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause)
    ) {
      for (const { name, propertyName } of statement.exportClause.elements) {
        exported.push({ name: name.text, local: (propertyName ?? name).text })
      }
    }
  }

  addMutations(sourceFile, new Set())

  const held = new Set<string>()
  const refersToRoute = (
    node: ts.Node,
    locals: ReadonlySet<string> = new Set(),
  ): boolean => {
    if (ts.isTypeNode(node)) return false
    if (ts.isIdentifier(node))
      return held.has(node.text) && !locals.has(node.text)
    if (ts.isCallExpression(node) && isRouteCall(node)) return true
    if (ts.isPropertyAccessExpression(node)) {
      return refersToRoute(node.expression, locals)
    }
    if (ts.isPropertyAssignment(node)) {
      return refersToRoute(node.initializer, locals)
    }
    if (ts.isFunctionLike(node)) {
      locals = new Set([...locals, ...collectLocals(node)])
    }
    return !!ts.forEachChild(
      node,
      (child) => refersToRoute(child, locals) || undefined,
    )
  }

  for (let size = -1; size !== held.size;) {
    size = held.size
    for (const [name, nodes] of sources) {
      if (nodes.some((node) => refersToRoute(node))) held.add(name)
    }
  }

  let result: HeldExports = 'none'
  for (const { name, node, local } of exported) {
    const nodes = node ? [node] : (sources.get(local!) ?? [])
    if (!nodes.some((source) => refersToRoute(source))) continue

    const isComponent =
      (name === 'default' || /^[A-Z]/.test(name)) &&
      nodes.every(
        (source) =>
          isComponentCode(source) &&
          !(ts.isCallExpression(source) && refersToRoute(source.expression)) &&
          !(ts.isCallExpression(source) && isRouteCall(source)),
      )
    if (!isComponent) return 'any'
    result = 'components'
  }
  return result
}

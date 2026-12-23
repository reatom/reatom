import MagicString from 'magic-string'
import ts from '@typescript/typescript6'

export type TransformOptions = {
  routes?: boolean
  jsx?: boolean
  filename?: string
}

export type TransformResult = {
  code: string
  map: { mappings: string }
  routes: boolean
  jsx: boolean
}

const ROUTE_TRACK = '__REATOM_VITE_trackRoute'
const ROUTE_LIST = '__REATOM_VITE_routes'
const MOUNT_TRACK = '__REATOM_VITE_trackMount'
const MOUNT_LIST = '__REATOM_VITE_mounts'
const RETRY = '__REATOM_VITE_retryComputed'
const URL_ATOM = '__REATOM_VITE_urlAtom'

const JS_EXT = /\.[cm]?[jt]sx?$/

export const isTransformTarget = (id: string): boolean => {
  const filename = id.split('?', 1)[0] ?? id
  if (
    filename.includes('/node_modules/') ||
    filename.includes('\\node_modules\\')
  ) {
    return false
  }
  return JS_EXT.test(filename)
}

const scriptKindFor = (filename: string): ts.ScriptKind => {
  if (filename.endsWith('.tsx')) return ts.ScriptKind.TSX
  if (filename.endsWith('.jsx')) return ts.ScriptKind.JSX
  if (
    filename.endsWith('.js') ||
    filename.endsWith('.mjs') ||
    filename.endsWith('.cjs')
  ) {
    return ts.ScriptKind.JS
  }
  return ts.ScriptKind.TS
}

const getLocalNamesForExport = (
  sourceFile: ts.SourceFile,
  moduleSpecifier: string,
  exportedName: string,
): Set<string> => {
  const names = new Set<string>()

  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) continue
    if (!ts.isStringLiteral(statement.moduleSpecifier)) continue
    if (statement.moduleSpecifier.text !== moduleSpecifier) continue

    const clause = statement.importClause
    if (!clause?.namedBindings || !ts.isNamedImports(clause.namedBindings)) {
      continue
    }

    for (const element of clause.namedBindings.elements) {
      const importedName = element.propertyName?.text ?? element.name.text
      if (importedName === exportedName) {
        names.add(element.name.text)
      }
    }
  }

  return names
}

const isReatomRouteCall = (node: ts.CallExpression): boolean => {
  const expression = node.expression
  if (ts.isIdentifier(expression)) {
    return expression.text === 'reatomRoute'
  }
  if (ts.isPropertyAccessExpression(expression)) {
    return expression.name.text === 'reatomRoute'
  }
  return false
}

const isMountCall = (
  node: ts.CallExpression,
  mountNames: Set<string>,
): boolean => {
  if (!ts.isIdentifier(node.expression)) return false
  return mountNames.has(node.expression.text)
}

const collectCallRanges = (
  sourceFile: ts.SourceFile,
  predicate: (node: ts.CallExpression) => boolean,
): Array<{ start: number; end: number }> => {
  const ranges: Array<{ start: number; end: number }> = []

  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && predicate(node)) {
      ranges.push({
        start: node.getStart(sourceFile),
        end: node.getEnd(),
      })
    }
    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return ranges
}

const wrapCallsWithStarts = (
  magicString: MagicString,
  ranges: Array<{ start: number; end: number }>,
  trackName: string,
) => {
  for (const range of ranges.toSorted(
    (left, right) => right.start - left.start,
  )) {
    magicString.appendLeft(range.start, `${trackName}(`)
    magicString.appendLeft(range.end, ')')
  }
}

const buildRoutePreamble = (): string =>
  `import { retryComputed as ${RETRY}, urlAtom as ${URL_ATOM} } from '@reatom/core';
const ${ROUTE_LIST} = [];
const ${ROUTE_TRACK} = (route) => {
  ${ROUTE_LIST}.push(route);
  if (route.parent && "outlet" in route.parent) ${RETRY}(route.parent.outlet);
  return route;
};
`

const buildMountPreamble = (): string =>
  `const ${MOUNT_LIST} = [];
const ${MOUNT_TRACK} = (result) => (${MOUNT_LIST}.push(result), result);
`

// Vite calls `dispose` only for a module that accepts updates, so the next
// evaluation of a module removes what the previous one has left.
const buildHotHeader = (routes: boolean, jsx: boolean): string => {
  let body = ''

  if (routes) {
    // Old children stay on an old parent of the same module. Importers render
    // that tree until they are updated, so emptying it would blank the page.
    body += `
  const stale = import.meta.hot.data.${ROUTE_LIST} ?? [];
  import.meta.hot.data.${ROUTE_LIST} = ${ROUTE_LIST};
  for (const { name, parent } of stale) {
    delete ${URL_ATOM}.routes[name];
    if (!stale.includes(parent)) delete parent.routes[name];
    if (parent !== ${URL_ATOM} && ${URL_ATOM}.routes[parent.name] === parent) ${RETRY}(parent.outlet);
  }
  // React takes a route with a capital name for a component and accepts the
  // update of its module, so importers would keep the old route.
  if (stale.some(({ name }) => /^[A-Z]/.test(name))) import.meta.hot.invalidate();`
  }

  if (jsx) {
    body += `
  for (const mounted of import.meta.hot.data.${MOUNT_LIST} ?? []) mounted.unmount();
  import.meta.hot.data.${MOUNT_LIST} = ${MOUNT_LIST};`
  }

  // Importers can hold the old routes, so a module with routes accepts nothing.
  if (!routes) {
    body += `
  import.meta.hot.accept();`
  }

  return `if (import.meta.hot) {${body}
  import.meta.hot.prune(() => globalThis.location?.reload());
}
`
}

export const transformReatomModule = (
  code: string,
  options: TransformOptions = {},
): TransformResult | null => {
  const enableRoutes = options.routes !== false
  const enableJsx = options.jsx !== false
  const filename = options.filename ?? 'module.tsx'

  if (code.includes('import.meta.hot')) return null

  const wantsRoutes = enableRoutes && code.includes('reatomRoute')
  const wantsJsxImport = enableJsx && code.includes('@reatom/jsx')

  if (!wantsRoutes && !wantsJsxImport) return null

  const sourceFile = ts.createSourceFile(
    filename,
    code,
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(filename),
  )

  const mountNames = wantsJsxImport
    ? getLocalNamesForExport(sourceFile, '@reatom/jsx', 'mount')
    : new Set<string>()

  const routeRanges = wantsRoutes
    ? collectCallRanges(sourceFile, isReatomRouteCall)
    : []
  const mountRanges =
    mountNames.size > 0
      ? collectCallRanges(sourceFile, (node) => isMountCall(node, mountNames))
      : []

  const injectRoutes = routeRanges.length > 0
  const injectJsx = mountRanges.length > 0

  if (!injectRoutes && !injectJsx) return null

  const magicString = new MagicString(code)

  if (injectRoutes) {
    wrapCallsWithStarts(magicString, routeRanges, ROUTE_TRACK)
  }
  if (injectJsx) {
    wrapCallsWithStarts(magicString, mountRanges, MOUNT_TRACK)
  }

  let preamble = ''
  if (injectRoutes) preamble += buildRoutePreamble()
  if (injectJsx) preamble += buildMountPreamble()

  preamble += buildHotHeader(injectRoutes, injectJsx)

  magicString.prepend(preamble)

  return {
    code: magicString.toString(),
    map: magicString.generateMap({ hires: true }),
    routes: injectRoutes,
    jsx: injectJsx,
  }
}

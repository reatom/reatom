import MagicString from 'magic-string'
import ts from '@typescript/typescript6'

import { getHeldExports, type HeldExports } from './heldExports.ts'

export type TransformOptions = {
  routes?: boolean
  jsx?: boolean
  filename?: string
  /** An earlier version of the module had routes, and they need a cleanup. */
  hadRoutes?: boolean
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
const ROUTE_STATE = '__REATOM_VITE_routeState'
const ROUTE_UNREGISTER = '__REATOM_VITE_unregisterStaleRoutes'
const ROUTE_REFRESH = '__REATOM_VITE_refreshParents'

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

// Routes are tracked per evaluation in `hot.data`, not in `dispose`: a module can
// be evaluated by its importer first, and its own update then only reuses it.
//
// A stale parent keeps its stale children: importers render that old tree until
// they are updated, so emptying it would blank the page and drop its state.
const buildRoutePreamble = (): string =>
  `import { retryComputed as ${RETRY}, urlAtom as ${URL_ATOM} } from '@reatom/core';
const ${ROUTE_LIST} = [];
const ${ROUTE_TRACK} = (route) => {
  ${ROUTE_LIST}.push(route);
  if (route.parent && "outlet" in route.parent) ${RETRY}(route.parent.outlet);
  return route;
};
const ${ROUTE_STATE} = import.meta.hot && (import.meta.hot.data.reatomRoutes ??= { current: [], stale: new Set() });
const ${ROUTE_UNREGISTER} = (current) => {
  const { stale } = ${ROUTE_STATE};
  for (const route of ${ROUTE_STATE}.current) stale.add(route);
  ${ROUTE_STATE}.current = current;
  for (const route of stale) {
    delete ${URL_ATOM}.routes[route.name];
    if (!stale.has(route.parent)) delete route.parent.routes[route.name];
  }
};
const ${ROUTE_REFRESH} = () => {
  const { stale } = ${ROUTE_STATE};
  ${ROUTE_STATE}.stale = new Set();
  for (const { parent } of stale) {
    if (parent !== ${URL_ATOM} && ${URL_ATOM}.routes[parent.name] === parent) ${RETRY}(parent.outlet);
  }
  return stale;
};
`

const buildMountPreamble = (): string =>
  `const ${MOUNT_LIST} = [];
const ${MOUNT_TRACK} = (result) => (${MOUNT_LIST}.push(result), result);
`

// Goes before the code of the module: if that code throws, the next update still
// needs these callbacks.
const buildHotHandlers = (
  routes: boolean,
  jsx: boolean,
  held: HeldExports,
): string => {
  let body = ''

  if (jsx) {
    body += `
  import.meta.hot.dispose(() => {
    for (const mounted of ${MOUNT_LIST}) mounted.unmount();
    ${MOUNT_LIST}.length = 0;
  });`
  }

  if (routes) {
    // A module with `mount()` renders its new routes itself.
    const isRootHeld =
      jsx || held === 'none'
        ? 'false'
        : held === 'any'
          ? 'true'
          : 'typeof globalThis.$RefreshReg$ !== "function"'

    body += `
  ${ROUTE_STATE}.unregister = ${ROUTE_UNREGISTER};
  ${ROUTE_UNREGISTER}(${ROUTE_LIST});
  import.meta.hot.prune(() => {
    ${ROUTE_UNREGISTER}([]);
    ${ROUTE_REFRESH}();
  });
  import.meta.hot.accept((next) => {
    if (!next) return;
    const stale = ${ROUTE_REFRESH}();
    const isHeld = (route) =>
      (${isRootHeld} && route.parent === ${URL_ATOM}) ||
      Object.values(route.routes).some((child) => !stale.has(child));
    if ([...stale].some(isHeld)) {
      import.meta.hot.invalidate("importers hold the previous routes");
    }
  });`
  } else {
    body += `
  import.meta.hot.accept();`
  }

  return `if (import.meta.hot) {${body}
}
`
}

/**
 * Without routes nothing else is injected, so that the module accepts updates
 * exactly as its own code says.
 */
const cleanLostRoutes = (code: string): TransformResult => {
  const magicString = new MagicString(code)
  magicString.prepend(
    'if (import.meta.hot) import.meta.hot.data.reatomRoutes?.unregister([]);\n',
  )
  return {
    code: magicString.toString(),
    map: magicString.generateMap({ hires: true }),
    routes: false,
    jsx: false,
  }
}

export const transformReatomModule = (
  code: string,
  options: TransformOptions = {},
): TransformResult | null => {
  const result = injectHotUpdates(code, options)
  if (result?.routes || !options.hadRoutes) return result
  // `code` of a module with `mount()` keeps its own injected part
  return { ...cleanLostRoutes(result?.code ?? code), jsx: !!result?.jsx }
}

const injectHotUpdates = (
  code: string,
  options: TransformOptions,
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

  preamble += buildHotHandlers(
    injectRoutes,
    injectJsx,
    injectRoutes ? getHeldExports(sourceFile, isReatomRouteCall) : 'none',
  )

  magicString.prepend(preamble)

  return {
    code: magicString.toString(),
    map: magicString.generateMap({ hires: true }),
    routes: injectRoutes,
    jsx: injectJsx,
  }
}

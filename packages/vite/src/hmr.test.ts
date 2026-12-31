import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  createServer,
  createServerModuleRunner,
  type PluginOption,
  type ViteDevServer,
} from 'vite'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { reatom } from './plugin.ts'

type Core = typeof import('@reatom/core')
type App = { renderApp: () => unknown }
type Routes = { layoutRoute: { render: () => unknown } }

const routesSource = `
import { reatomRoute } from '@reatom/core'

globalThis.routesEvaluations = (globalThis.routesEvaluations ?? 0) + 1

export const layoutRoute = reatomRoute({
  layout: true,
  render({ outlet }) {
    return \`layout[\${outlet().join(',')}]\`
  },
}, 'layoutRoute')

export const childRoute = layoutRoute.reatomRoute({
  path: 'child',
  render() {
    return 'child'
  },
}, 'childRoute')
`

const appSource = `
import { layoutRoute } from './routes.ts'

export const renderApp = () => layoutRoute.render()

if (import.meta.hot) import.meta.hot.accept()
`

const packageRoot = fileURLToPath(new URL('..', import.meta.url))
const evaluations = globalThis as { routesEvaluations?: number }

let root: string
let server: ViteDevServer
let runner: ReturnType<typeof createServerModuleRunner>

// Without window urlAtom starts at '/', and a full reload hands back a fresh core.
const openChildUrl = async () => {
  const core: Core = await runner.import('@reatom/core')
  if (core.urlAtom()?.pathname === '/child') return
  core.urlAtom.sync.set(() => () => {})
  core.urlAtom.set(new URL('http://localhost/child'))
}

// In the monorepo core resolves outside node_modules, so the plugin must not see it.
const start = async (plugins: PluginOption[]) => {
  server = await createServer({
    root,
    configFile: false,
    plugins,
    server: { middlewareMode: true, watch: null },
    logLevel: 'silent',
  })
  runner = createServerModuleRunner(server.environments.ssr)
  await openChildUrl()
}

// A real watcher can report the files of the fixture late and reload the page.
const edit = async (file: string, code: string) => {
  await writeFile(join(root, file), code)
  server.watcher.emit('change', join(root, file))
}

const editRoutes = async () => {
  const before = evaluations.routesEvaluations ?? 0
  await edit('routes.ts', `${routesSource}\n// edited\n`)
  await vi.waitFor(
    async () => {
      expect(evaluations.routesEvaluations).toBeGreaterThan(before)
      await openChildUrl()
      const routes: Routes = await runner.import('/routes.ts')
      expect(routes.layoutRoute.render()).toBe('layout[child]')
    },
    { timeout: 3000 },
  )
}

describe('route HMR through a real Vite dev server', () => {
  beforeEach(async () => {
    root = await mkdtemp(join(packageRoot, '.hmr-fixture-'))
    await writeFile(join(root, 'routes.ts'), routesSource)
    await writeFile(join(root, 'app.ts'), appSource)
    evaluations.routesEvaluations = 0
  })

  afterEach(async () => {
    await runner?.close()
    await server?.close()
    await rm(root, { recursive: true, force: true })
  })

  test('an importer of the layout route keeps rendering its child after routes.ts is edited', async () => {
    await start([reatom({ include: [root] })])
    const app: App = await runner.import('/app.ts')
    expect(app.renderApp()).toBe('layout[child]')

    await editRoutes()

    expect(app.renderApp()).toBe('layout[child]')
  })

  test('without the plugin the importer is re-evaluated and renders the child', async () => {
    await start([])
    await runner.import('/app.ts')

    await editRoutes()

    const app: App = await runner.import('/app.ts')
    expect(app.renderApp()).toBe('layout[child]')
  })
})

// The root accepts updates, like a component module in React or a module with
// `mount()` in `@reatom/jsx`, so a full reload is visible as a second `boots`.
describe('route HMR with an accepting importer', () => {
  type Page = {
    boots: number
    render: () => unknown
    draft: { value: string }
    registered: () => string[]
    link?: () => string
    seen?: object
  }
  const page = globalThis as typeof globalThis & { page?: Page }

  const layoutCode = (title: string) => `
export const layoutRoute = reatomRoute({
  layout: true,
  render: ({ outlet }) => \`${title}[\${outlet().join(',')}]\`,
}, 'layoutRoute')
`
  const childCode = (text: string) => `
export const childRoute = layoutRoute.reatomRoute({
  path: 'child',
  render: () => '${text}',
}, 'childRoute')
`
  const middleCode = `
export const middleRoute = layoutRoute.reatomRoute({
  layout: true,
  render: ({ outlet }) => \`middle[\${outlet().join(',')}]\`,
}, 'middleRoute')
`
  const importCore = `import { reatomRoute } from '@reatom/core'\n`
  const importLayout = `import { layoutRoute } from './layout.ts'\n`

  const write = (file: string, code: string) =>
    writeFile(join(root, file), code)

  const startPage = async (
    files: Record<string, string>,
    layout: string,
    plugins: PluginOption[] = [],
  ) => {
    for (const file in files) await write(file, files[file]!)
    await write('state.ts', `export const draft = { value: '' }`)
    await write(
      'app.ts',
      `import { layoutRoute } from '${layout}'
${Object.keys(files)
  .filter((file) => `./${file}` !== layout)
  .map((file) => `import './${file}'`)
  .join('\n')}
import { draft } from './state.ts'
globalThis.page.render = () => layoutRoute.render()
globalThis.page.draft = draft
if (import.meta.hot) import.meta.hot.accept()`,
    )
    await write(
      'main.ts',
      `import { urlAtom } from '@reatom/core'
import './app.ts'
urlAtom.sync.set(() => () => {})
urlAtom.set(new URL('http://localhost/child'))
globalThis.page.boots++
globalThis.page.registered = () =>
  Object.keys(urlAtom.routes).map((name) => name.split('#')[0])`,
    )
    await start([reatom({ include: [root] }), ...plugins])
    await runner.import('/main.ts')
    page.page!.draft.value = 'typed'
  }

  const expectPage = async (
    content: string,
    registered: string[],
    reloads = 0,
  ) => {
    await vi.waitFor(() => expect(page.page!.render()).toBe(content), {
      timeout: 3000,
    })
    expect(page.page!.registered().sort()).toEqual(registered)
    expect(page.page!.boots).toBe(1 + reloads)
    expect(page.page!.draft.value).toBe(reloads ? '' : 'typed')
  }

  const all = ['childRoute', 'layoutRoute']

  beforeEach(async () => {
    root = await mkdtemp(join(packageRoot, '.hmr-fixture-'))
    page.page = {
      boots: 0,
      render: () => null,
      draft: { value: '' },
      registered: () => [],
    }
  })

  afterEach(async () => {
    await runner?.close()
    await server?.close()
    await rm(root, { recursive: true, force: true })
    delete page.page
  })

  test('shows each edit of a routes module without a reload or old routes', async () => {
    const code = (title: string, text: string) =>
      importCore + layoutCode(title) + childCode(text)
    await startPage({ 'routes.ts': code('one', 'a') }, './routes.ts')
    await expectPage('one[a]', all)

    await edit('routes.ts', code('one', 'b'))
    await expectPage('one[b]', all)

    await edit('routes.ts', code('two', 'b'))
    await expectPage('two[b]', all)
  })

  test('keeps the page during a syntax error and updates it after the repair', async () => {
    const code = (text: string) =>
      importCore + layoutCode('one') + childCode(text)
    await startPage({ 'routes.ts': code('a') }, './routes.ts')

    const failed = vi.spyOn(runner.hmrClient!.logger, 'error')
    await edit('routes.ts', `${code('b')}\nconst = ;`)
    await vi.waitFor(() => expect(failed).toHaveBeenCalled(), { timeout: 3000 })
    await expectPage('one[a]', all)

    await edit('routes.ts', code('c'))
    await expectPage('one[c]', all)
  })

  test('updates a child module and reloads when its routes are deleted', async () => {
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
      },
      './layout.ts',
    )

    await edit('child.ts', importLayout + childCode('b'))
    await expectPage('one[b]', all)

    await edit('child.ts', 'export {}')
    await expectPage('one[]', ['layoutRoute'], 1)
  })

  test('shows the repair of a module that threw after it had created a route', async () => {
    const code = (text: string) =>
      importCore + layoutCode('one') + childCode(text)
    await startPage({ 'routes.ts': code('a') }, './routes.ts')

    const failed = vi.spyOn(runner.hmrClient!.logger, 'error')
    await edit('routes.ts', `${code('b')}\nthrow new Error('oops')`)
    await vi.waitFor(() => expect(failed).toHaveBeenCalled(), { timeout: 3000 })
    expect(page.page!.render()).toBe('one[a]')

    await edit('routes.ts', code('c'))
    await expectPage('one[c]', all)
  })

  test('updates three levels of routes when the root layout is edited', async () => {
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'middle.ts': importLayout + middleCode,
        'child.ts': `import { middleRoute } from './middle.ts'
${childCode('a').replace('layoutRoute', 'middleRoute')}`,
      },
      './layout.ts',
    )
    const three = ['childRoute', 'layoutRoute', 'middleRoute']
    await expectPage('one[middle[a]]', three)

    for (const title of ['two', 'three', 'four']) {
      await edit('layout.ts', importCore + layoutCode(title))
      await expectPage(`${title}[middle[a]]`, three)
    }
  })

  test('follows a changed path in modules that link to the route', async () => {
    const link = `import { childRoute } from './child.ts'
globalThis.page.link = () => childRoute.path()
if (import.meta.hot) import.meta.hot.accept()`
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
        'link.ts': link,
      },
      './layout.ts',
    )
    expect(page.page!.link!()).toBe('/child')

    await edit(
      'child.ts',
      importLayout + childCode('a').replace("path: 'child'", "path: 'account'"),
    )
    await vi.waitFor(() => expect(page.page!.link!()).toBe('/account'))
    expect(page.page!.boots).toBe(1)
  })

  test('forgets the routes of a module that lost them and got its own HMR code', async () => {
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
      },
      './layout.ts',
    )

    await edit(
      'child.ts',
      'export {}; if (import.meta.hot) import.meta.hot.accept()',
    )
    await expectPage('one[]', ['layoutRoute'], 1)

    await edit('child.ts', importLayout + childCode('b'))
    await expectPage('one[b]', all, 1)
  })

  test('forgets a deleted child after its root layout was edited', async () => {
    const importMiddle = `import { middleRoute } from './middle.ts'\n`
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'middle.ts': importLayout + middleCode,
        'child.ts':
          importMiddle + childCode('a').replace('layoutRoute', 'middleRoute'),
      },
      './layout.ts',
    )

    await edit('layout.ts', importCore + layoutCode('two'))
    await expectPage('two[middle[a]]', [
      'childRoute',
      'layoutRoute',
      'middleRoute',
    ])

    await edit('child.ts', `import './middle.ts'`)
    await expectPage('two[middle[]]', ['layoutRoute', 'middleRoute'], 1)
  })

  test('updates importers of a module that lost its last route', async () => {
    const withoutRoutes = (label: string) =>
      `export const layoutRoute = { render: () => '${label}' }`
    await startPage(
      { 'routes.ts': importCore + layoutCode('one') },
      './routes.ts',
    )

    await edit('routes.ts', withoutRoutes('a'))
    await expectPage('a', [], 1)
  })

  test('updates importers when React accepts the update of a routes module', async () => {
    const code = (title: string) =>
      importCore +
      layoutCode(title).replace("'layoutRoute'", "'LayoutRoute'") +
      childCode('a')
    // React does this for a module where each export looks like a component
    const acceptLikeReact: PluginOption = {
      name: 'accept-like-react',
      transform: (source, id) =>
        id.endsWith('/routes.ts')
          ? `${source}\nif (import.meta.hot) import.meta.hot.accept()`
          : null,
    }
    await startPage({ 'routes.ts': code('one') }, './routes.ts', [
      acceptLikeReact,
    ])

    for (const title of ['two', 'three']) {
      await edit('routes.ts', code(title))
      await expectPage(`${title}[a]`, ['LayoutRoute', 'childRoute'])
    }
  })

  test('leaves the HMR data of another plugin alone', async () => {
    const addHotData: PluginOption = {
      name: 'add-hot-data',
      transform: (source, id) =>
        id.endsWith('/child.ts')
          ? `${source}
if (import.meta.hot) {
  import.meta.hot.accept()
  globalThis.page.seen = structuredClone(import.meta.hot.data)
  import.meta.hot.data.routes = { page: 'users' }
  import.meta.hot.data.mounts = 1
}`
          : null,
    }
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
      },
      './layout.ts',
      [addHotData],
    )

    await edit('child.ts', importLayout + childCode('b'))
    await expectPage('one[b]', all)
    expect(page.page!.seen).toMatchObject({
      routes: { page: 'users' },
      mounts: 1,
    })
  })

  // The module runner has no `location`, like every server environment.
  test('removes the routes of a module that is no longer imported', async () => {
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
      },
      './layout.ts',
    )
    const app = await readFile(join(root, 'app.ts'), 'utf8')

    const withoutChild = app.replace(`import './child.ts'`, '')

    await edit('app.ts', withoutChild)
    await expectPage('one[]', ['layoutRoute'])

    // The runner keeps the module but not its `hot.data`.
    const pruned = vi.fn()
    runner.hmrClient!.pruneMap.forEach((prune, path, map) => {
      if (path.endsWith('/child.ts')) {
        map.set(path, async (data) => pruned(await prune(data)))
      }
    })
    const { render } = page.page!
    await edit('app.ts', app)
    await vi.waitFor(() => expect(page.page!.render).not.toBe(render))
    await edit('app.ts', withoutChild)
    await vi.waitFor(() => expect(pruned).toBeCalledTimes(1))
    await expectPage('one[]', ['layoutRoute'])
  })

  test('works next to a route-like helper and a local `Symbol`', async () => {
    const helper = `const Symbol = () => null
const api = { reatomRoute: () => ({ name: 'other' }) }
api.reatomRoute()
`
    const code = (text: string) =>
      importCore + helper + layoutCode('one') + childCode(text)
    await startPage({ 'routes.ts': code('a') }, './routes.ts')

    await edit('routes.ts', code('b'))
    await expectPage('one[b]', all)
  })

  test('moves the children of other modules to an edited layout', async () => {
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
      },
      './layout.ts',
    )

    await edit('layout.ts', importCore + layoutCode('two'))
    await expectPage('two[a]', all)

    await edit('layout.ts', importCore + layoutCode('three'))
    await expectPage('three[a]', all)
  })
})

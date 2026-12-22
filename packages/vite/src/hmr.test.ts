import { mkdtemp, rm, writeFile } from 'node:fs/promises'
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

  const startPage = async (files: Record<string, string>, layout: string) => {
    for (const file in files) await write(file, files[file]!)
    await write('state.ts', `export const draft = { value: '' }`)
    await write(
      'app.ts',
      `import { layoutRoute } from '${layout}'
import { draft } from './state.ts'
globalThis.page.render = () => layoutRoute.render()
globalThis.page.draft = draft
if (import.meta.hot) import.meta.hot.accept()`,
    )
    // The entry accepts nothing, so it imports only what nobody else does.
    const imported = `'${layout}'` + Object.values(files).join()
    await write(
      'main.ts',
      `import { urlAtom } from '@reatom/core'
${Object.keys(files)
  .filter((file) => !imported.includes(`'./${file}'`))
  .map((file) => `import './${file}'`)
  .join('\n')}
import './app.ts'
urlAtom.sync.set(() => () => {})
urlAtom.set(new URL('http://localhost/child'))
globalThis.page.boots++
globalThis.page.registered = () =>
  Object.keys(urlAtom.routes).map((name) => name.split('#')[0])`,
    )
    await start([reatom({ include: [root] })])
    await runner.import('/main.ts')
    page.page!.draft.value = 'typed'
  }

  const expectPage = async (content: string, registered: string[]) => {
    await vi.waitFor(() => expect(page.page!.render()).toBe(content), {
      timeout: 3000,
    })
    expect(page.page!.registered().sort()).toEqual(registered)
    expect(page.page!.boots).toBe(1)
    expect(page.page!.draft.value).toBe('typed')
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

  test('updates a child module in place and removes its deleted routes', async () => {
    await startPage(
      {
        'layout.ts': importCore + layoutCode('one'),
        'child.ts': importLayout + childCode('a'),
      },
      './layout.ts',
    )
    const { render } = page.page!

    await edit('child.ts', importLayout + childCode('b'))
    await expectPage('one[b]', all)
    // the layout is the same, so its importer needs no update
    expect(page.page!.render).toBe(render)

    await edit('child.ts', 'export {}')
    await expectPage('one[]', ['layoutRoute'])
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

  test('does not reload for routes that importers can not hold', async () => {
    const code = (text: string) =>
      importCore +
      (layoutCode('one') + childCode(text)).replaceAll(
        'export const',
        'const',
      ) +
      `export const slug = (text: string) => text.trim()
globalThis.page.render = () => layoutRoute.render()`
    await startPage(
      { 'routes.ts': importCore + layoutCode('own'), 'private.ts': code('a') },
      './routes.ts',
    )

    await edit('private.ts', code('b'))
    await expectPage('one[b]', ['childRoute', 'layoutRoute', 'layoutRoute'])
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
    await expectPage('one[]', ['layoutRoute'])

    await edit('child.ts', importLayout + childCode('b'))
    await expectPage('one[b]', all)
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
    await expectPage('two[middle[]]', ['layoutRoute', 'middleRoute'])
  })

  test('updates importers of a module that lost its last route', async () => {
    const withoutRoutes = (label: string) =>
      `export const layoutRoute = { render: () => '${label}' }`
    await startPage(
      { 'routes.ts': importCore + layoutCode('one') },
      './routes.ts',
    )

    // Later edits need a browser: in the server module graph Vite never forgets
    // that a module accepted its own updates.
    await edit('routes.ts', withoutRoutes('a'))
    await expectPage('a', [])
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

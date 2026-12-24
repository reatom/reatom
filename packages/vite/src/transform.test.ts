import { describe, expect, test, vi } from 'vitest'

import { reatom } from './plugin.ts'
import { transformReatomModule } from './transform.ts'

describe('transformReatomModule', () => {
  test('wraps reatomRoute and nested .reatomRoute calls', () => {
    const input = `
import { reatomRoute } from '@reatom/core'

export const layoutRoute = reatomRoute({
  path: 'app',
  render: (self) => self.outlet(),
})

export const homeRoute = layoutRoute.reatomRoute('')
`

    const result = transformReatomModule(input, { filename: 'routes.ts' })
    expect(result).not.toBeNull()
    expect(result!.routes).toBe(true)
    expect(result!.jsx).toBe(false)
    expect(result!.code).toContain('__REATOM_VITE_trackRoute(reatomRoute({')
    expect(result!.code).toContain(
      "__REATOM_VITE_trackRoute(layoutRoute.reatomRoute(''))",
    )
    expect(result!.code).toContain('import.meta.hot.prune(')
    expect(result!.code).not.toContain('import.meta.hot.accept')
    expect(result!.code).toContain(
      'retryComputed as __REATOM_VITE_retryComputed',
    )
    expect(result!.code).toContain('delete parent?.routes[name]')
    expect(result!.code).toContain('delete __REATOM_VITE_urlAtom.routes[name]')
    expect(result!.code).toContain(
      'if (route.parent && "outlet" in route.parent) __REATOM_VITE_retryComputed(route.parent.outlet)',
    )
  })

  test('wraps mount from @reatom/jsx', () => {
    const input = `
import { mount } from '@reatom/jsx'
import { App } from './App'

const { unmount } = mount(document.getElementById('app')!, <App />)
`

    const result = transformReatomModule(input, { filename: 'main.tsx' })
    expect(result).not.toBeNull()
    expect(result!.jsx).toBe(true)
    expect(result!.routes).toBe(false)
    expect(result!.code).toContain('__REATOM_VITE_trackMount(mount(')
    expect(result!.code).toContain('mounted.unmount()')
    expect(result!.code).toContain('import.meta.hot.accept()')
    expect(result!.code).not.toContain('@reatom/core')
  })

  test('handles routes and mount in one module', () => {
    const input = `
import { reatomRoute } from '@reatom/core'
import { mount } from '@reatom/jsx'

const rootRoute = reatomRoute({ render: () => null })
mount(document.body, <div />)
`

    const result = transformReatomModule(input, { filename: 'app.tsx' })
    expect(result).not.toBeNull()
    expect(result!.routes).toBe(true)
    expect(result!.jsx).toBe(true)
    expect(result!.code).toContain('__REATOM_VITE_trackRoute(reatomRoute({')
    expect(result!.code).toContain('__REATOM_VITE_trackMount(mount(')
    // importers evaluate it again, so the old tree must go without `dispose`
    expect(result!.code).toContain('mounted.unmount()')
    expect(result!.code).not.toContain('import.meta.hot.accept')
  })

  test('skips modules that already define import.meta.hot', () => {
    const input = `
import { reatomRoute } from '@reatom/core'
const route = reatomRoute('x')
if (import.meta.hot) import.meta.hot.accept()
`
    expect(transformReatomModule(input, { filename: 'routes.ts' })).toBeNull()
  })

  test('skips when routes and jsx options are disabled', () => {
    const input = `
import { reatomRoute } from '@reatom/core'
import { mount } from '@reatom/jsx'
const route = reatomRoute('x')
mount(document.body, null)
`
    expect(
      transformReatomModule(input, {
        filename: 'app.tsx',
        routes: false,
        jsx: false,
      }),
    ).toBeNull()
  })

  test('does not wrap unrelated mount identifiers', () => {
    const input = `
import { atom } from '@reatom/core'

const mount = () => {}
mount()
`
    expect(transformReatomModule(input, { filename: 'x.ts' })).toBeNull()
  })

  test('tracks aliased mount imports', () => {
    const input = `
import { mount as mountApp } from '@reatom/jsx'
mountApp(document.body, <div />)
`
    const result = transformReatomModule(input, { filename: 'main.tsx' })
    expect(result).not.toBeNull()
    expect(result!.code).toContain('__REATOM_VITE_trackMount(mountApp(')
  })
})

test('the plugin reloads the page when a module loses its mount or its routes', () => {
  const send = vi.fn()
  const { transform } = reatom() as unknown as {
    transform: (this: unknown, code: string, id: string) => unknown
  }
  const save = (code: string, name = 'client') =>
    transform.call(
      { environment: { mode: 'dev', name, hot: { send } } },
      code,
      '/src/app.tsx',
    )
  const mountCode = `import { mount } from '@reatom/jsx'\nmount(document.body, <div />)\n`
  const routeCode = `import { reatomRoute } from '@reatom/core'\nreatomRoute('x')\n`

  save(mountCode + routeCode)
  save('export {}', 'ssr')
  expect(send).toBeCalledTimes(0)

  save(routeCode)
  expect(send).toBeCalledTimes(1)

  save('export {}')
  expect(send).toBeCalledTimes(2)
  expect(send).toHaveBeenLastCalledWith({ type: 'full-reload' })
})

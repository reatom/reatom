// Routes against a pure function: URL -> open routes, params and loader calls.
// The browser is a small fake: a history stack, `popstate` and link clicks.
import { Mismatch, same, settle } from './harness.mjs'

class FakeElement extends EventTarget {
  closest() {
    return this.link ?? null
  }
}
const history = {
  entries: [{ url: 'http://localhost/' }],
  at: 0,
  pushState(_, __, url) {
    this.entries = [
      ...this.entries.slice(0, this.at + 1),
      { url: new URL(url, location.href).href },
    ]
    this.at++
  },
  replaceState(_, __, url) {
    this.entries[this.at] = { url: new URL(url, location.href).href }
  },
  // The browser changes the entry later, and tells it with an event.
  go(delta) {
    setTimeout(() => {
      if (!this.entries[this.at + delta]) return
      this.at += delta
      window.dispatchEvent(new Event('popstate'))
    }, 0)
  },
}
const location = {
  get href() {
    return history.entries[history.at].url
  },
  get origin() {
    return new URL(this.href).origin
  },
  get hash() {
    return new URL(this.href).hash
  },
}
const totals = { steps: 0, loads: 0, navigations: 0 }
const body = new FakeElement()

const click = (href) => {
  const link = new FakeElement()
  const url = new URL(href, location.href)
  Object.assign(link, {
    href: url.href,
    origin: url.origin,
    target: '',
    rel: '',
    download: '',
  })
  const event = Object.assign(new Event('click', { cancelable: true }), {
    button: 0,
  })
  Object.defineProperty(event, 'target', {
    value: Object.assign(new FakeElement(), { link }),
  })
  body.listeners.forEach((listener) => listener(event))
}
body.listeners = []
body.addEventListener = (type, listener) =>
  type === 'click' &&
  body.listeners.push(
    typeof listener === 'function'
      ? listener
      : listener.handleEvent.bind(listener),
  )
body.removeEventListener = () => {}

const PARTS = ['a', 'b', 'c']
const IDS = ['1', '2', '7', 'x', 'a b', '%']

// -------------------------------------------------- the config of the routes
const makeRoutes = (r) => {
  const routes = []
  const count = 2 + r.int(5)
  for (let i = 0; i < count; i++) {
    const parents = routes.filter(
      (route) => !route.path?.endsWith('?') && route.depth < 3,
    )
    const parent = parents.length && r.chance(0.65) ? r.pick(parents) : null
    const shape = r.weighted({
      static: 4,
      param: 3,
      both: 2,
      optional: 1,
      none: 1.5,
    })
    const own = `p${i}`
    const path = {
      static: r.pick(PARTS),
      param: `:${own}`,
      both: `${r.pick(PARTS)}/:${own}`,
      optional: `${r.pick(PARTS)}/:${own}?`,
      none: undefined,
    }[shape]
    routes.push({
      id: i,
      parent: parent?.id ?? null,
      depth: parent ? parent.depth + 1 : 1,
      path,
      number: path?.includes(':') && r.chance(0.35), // the param is a number, else no match
      search: r.chance(0.35) ? `q${i}` : null,
      loader: r.chance(0.8),
      render: r.weighted({ layout: 2, page: 4, none: 1 }),
    })
  }
  return routes
}
const chainOf = (routes, id) =>
  id === null ? [] : [...chainOf(routes, routes[id].parent), routes[id]]
const segmentsOf = (path) => (path ? path.split('/') : [])
const nameOf = (segment) => segment.replace(/^:|\?$/g, '')

/**
 * The open routes of a URL. It is written from the docs, with no code of the
 * package.
 */
const openRoutes = (routes, href) => {
  const url = new URL(href)
  const parts = url.pathname.split('/').filter(Boolean)
  return routes.map((route) => {
    const params = {}
    let index = 0
    for (const level of chainOf(routes, route.id)) {
      const own = {}
      for (const segment of segmentsOf(level.path)) {
        const part = parts[index]
        if (part === undefined && segment.endsWith('?')) continue
        if (part === undefined) return null
        if (segment.startsWith(':')) {
          try {
            own[nameOf(segment)] = decodeURIComponent(part)
          } catch {
            return null
          }
        } else if (segment !== part) return null
        index++
      }
      if (level.number)
        for (const key in own) {
          if (!/^\d+$/.test(own[key])) return null
          own[key] = Number(own[key])
        }
      Object.assign(params, own)
      if (level.search) {
        const value = url.searchParams.get(level.search)
        if (value === 'bad') return null
        params[level.search] = value ?? 'none'
      }
    }
    // A route without any path stays open on each page, as a dialog or a shell does.
    const isShell = chainOf(routes, route.id).every(
      (level) => level.path === undefined,
    )
    return { params, exact: isShell || index === parts.length }
  })
}
const pathOf = (routes, id, values) => {
  let path = ''
  for (const level of chainOf(routes, id))
    for (const segment of segmentsOf(level.path))
      path += `/${segment.startsWith(':') ? encodeURIComponent(values[nameOf(segment)]) : segment}`
  return path || '/'
}

const step = (r, routes) => {
  const op = r.weighted({
    go: 7,
    relative: 4,
    url: 3,
    click: 3,
    back: 5,
    forward: 3,
    setSearch: 3,
    param: 3,
    answer: 12,
    fail: 1.5,
    tick: 14,
    on: 3,
    off: 2,
    retry: 1,
    read: 4,
  })
  const route = r.int(routes.length)
  const values = {}
  for (const level of chainOf(routes, route)) {
    for (const segment of segmentsOf(level.path))
      if (segment.startsWith(':'))
        values[nameOf(segment)] = level.number ? 1 + r.int(4) : r.pick(IDS)
    if (level.search && r.chance(0.7))
      values[level.search] = r.pick(['x', 'y', 'none'])
  }
  return {
    op,
    route,
    values,
    replace: r.chance(0.2),
    a: r.int(12),
    b: r.int(6),
    url:
      op === 'url'
        ? r.pick([
            '/',
            '/a',
            '/b/1',
            '/a/zz',
            '/c?s=1',
            '/a/b/c',
            '/%E0%A4%A',
            '/b/2?q1=bad',
          ])
        : undefined,
  }
}

let programs = 0
const pause = async () => {
  for (let i = 0; i < 3; i++)
    await new Promise((resolve) => setTimeout(resolve, 0))
}
const sorted = (value) =>
  Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
const plainData = (value) =>
  value === undefined
    ? 'nothing'
    : typeof value === 'object'
      ? sorted(value)
      : value

export default {
  prepare() {
    globalThis.window = Object.assign(new EventTarget(), {
      location,
      history,
      document: { body },
    })
    globalThis.document = window.document
    globalThis.location = location
    globalThis.history = history
    globalThis.Element = FakeElement
    globalThis.HashChangeEvent ??= class extends Event {}
  },
  generate(r) {
    const routes = makeRoutes(r)
    return {
      routes,
      everyStep: r.chance(0.3),
      start: r.pick(['/', '/', '/a', '/b/1']),
      redirect: r.chance(0.25)
        ? [r.int(routes.length), r.int(routes.length)]
        : null,
      param: r.chance(0.45)
        ? { path: r.chance(0.3) ? '/a' : null, readOften: r.chance(0.5) }
        : null,
      steps: Array.from({ length: 6 + r.int(35) }, () => step(r, routes)),
    }
  },
  async run(core, { routes, steps, everyStep, start, redirect, param }) {
    const name = `p${++programs}`
    const { urlAtom, computed, effect, atom, peek } = core
    // The atom of the URL is global: each program is a new page in an empty context.
    await pause()
    core.context.reset()
    globalThis.window = Object.assign(new EventTarget(), {
      location,
      history,
      document: { body },
    })
    globalThis.document = window.document
    body.listeners = []
    history.entries = [{ url: `http://localhost${start}` }]
    history.at = 0
    urlAtom.routes = {}
    peek(urlAtom)
    await settle()

    const calls = []
    const atoms = []
    for (const route of routes) {
      const factory =
        route.parent === null
          ? core.reatomRoute
          : atoms[route.parent].reatomRoute
      const options = {}
      if (route.path !== undefined) options.path = route.path
      if (route.number)
        options.params = {
          decode: (raw) => {
            const result = {}
            for (const key in raw) {
              if (!/^\d+$/.test(raw[key])) throw new Error('not a number')
              result[key] = Number(raw[key])
            }
            return result
          },
          encode: (values) =>
            Object.fromEntries(
              Object.entries(values).map(([key, value]) => [
                key,
                String(value),
              ]),
            ),
        }
      if (route.search)
        options.search = {
          decode: (raw) => {
            if (raw[route.search] === 'bad') throw new Error('bad')
            return { [route.search]: raw[route.search] ?? 'none' }
          },
          encode: (values) =>
            values[route.search] === undefined ||
            values[route.search] === 'none'
              ? {}
              : { [route.search]: values[route.search] },
        }
      if (route.loader)
        options.loader = async (params) => {
          totals.loads++
          const call = { route: route.id, params: { ...params }, state: 'open' }
          calls.push(call)
          return await core.wrap(
            new Promise((resolve, reject) =>
              Object.assign(call, { resolve, reject }),
            ),
          )
        }
      if (route.render !== 'none')
        options.render = (self) => ({ id: route.id, inside: self.outlet() })
      if (route.render === 'layout') options.layout = true
      atoms.push(factory(options, `${name}.r${route.id}`))
    }
    const filter = param
      ? atom('', `${name}.filter`).extend(
          core.withSearchParams(
            's',
            param.path ? { path: param.path } : undefined,
          ),
        )
      : null
    const inScope = () => !param.path || new URL(m.url).pathname === param.path
    if (filter && param.readOften) peek(filter)

    // An empty search param can appear in the URL (`?s=`). It is reported once in
    // the README and not here again, else it would hide other failures.
    const tidy = (href) => {
      if (!filter) return href
      const url = new URL(href)
      if (url.searchParams.get('s') === '') url.searchParams.delete('s')
      return url.href
    }
    const m = {
      entries: [location.href],
      at: 0,
      url: location.href,
      data: routes.map(() => 'nothing'),
      error: routes.map(() => undefined),
      last: routes.map(() => null),
      current: routes.map(() => null),
      expected: [],
      moved: false,
      loose: false,
    }
    const subs = []
    const views = []

    const navigate = (href, replace = false) => {
      href = tidy(new URL(href, m.url).href)
      if (href === m.url) return
      totals.navigations++
      m.url = href
      if (replace) m.entries[m.at] = href
      else ((m.entries = [...m.entries.slice(0, m.at + 1), href]), m.at++)
    }
    const targetOf = (id, values) => {
      const base = new URL(m.url)
      const path = pathOf(routes, id, values)
      const url = new URL(path, base)
      const route = routes[id]
      const below =
        path === '/' ||
        base.pathname === path ||
        base.pathname.startsWith(`${path}/`)
      // A route without a path keeps the place, and the search too if it has no own.
      if (route.path === undefined && below) url.pathname = base.pathname
      if (
        route.search &&
        values[route.search] !== undefined &&
        values[route.search] !== 'none'
      )
        url.searchParams.set(route.search, values[route.search])
      if (
        route.path === undefined &&
        !route.search &&
        url.pathname === base.pathname &&
        url.search === ''
      )
        url.search = base.search
      return url.href
    }
    // The loaders look at the URL when the queue runs, or when something reads them.
    const look = (ids = routes.map((_, i) => i)) => {
      const open = openRoutes(routes, m.url)
      for (const id of ids) {
        const next = open[id] ? JSON.stringify(sorted(open[id].params)) : null
        if (next === m.last[id]) continue
        m.last[id] = next
        if (m.current[id]) m.current[id].stale = true
        m.current[id] = null
        if (next === null) continue
        m.current[id] = { route: id, params: open[id].params, state: 'open' }
        if (routes[id].loader) m.expected.push(m.current[id])
      }
    }
    // `is404` stops at the first open route.
    const readBy404 = () => {
      const first = openRoutes(routes, m.url).findIndex(Boolean)
      return [
        ...new Set(
          (first < 0 ? routes : routes.slice(0, first + 1)).flatMap(({ id }) =>
            chainOf(routes, id),
          ),
        ),
      ]
    }
    const markRead = (read) => {
      const open = openRoutes(routes, m.url)
      for (const { id } of read)
        if (
          m.last[id] !== null &&
          m.last[id] !== (open[id] && JSON.stringify(sorted(open[id].params)))
        )
          m.last[id] = 'other'
    }
    /**
     * Somebody reads the loader of one route, and this loader reads its
     * parents.
     */
    const lookAt = (id) => {
      const isOpen = openRoutes(routes, m.url)[id] !== null
      if (!isOpen) markRead(chainOf(routes, id))
      look(isOpen ? chainOf(routes, id).map((level) => level.id) : [id])
    }

    const tree = (open, parent) =>
      routes
        .filter((route) => route.parent === parent)
        .flatMap((route) => {
          const state = open[route.id]
          const inside = () => tree(open, route.id)
          if (!state) return []
          // A page that is not the last part of the URL shows the page inside of it.
          const isShown =
            route.render === 'layout' ||
            (route.render === 'page' && state.exact)
          return isShown ? [{ id: route.id, inside: inside() }] : inside()
        })
    const byId = (nodes) =>
      nodes
        .map(({ id, inside }) => ({ id, inside: byId(inside) }))
        .sort((a, b) => a.id - b.id)

    const check = (settled, last) => {
      same('url', tidy(peek(urlAtom).href), m.url)
      const open = openRoutes(routes, m.url)
      routes.forEach(({ id }) => {
        const route = atoms[id]
        const params = peek(route)
        same(
          `params of a route`,
          [id, params && sorted(params)],
          [id, open[id] && sorted(open[id].params)],
        )
        same('exact', [id, peek(route.exact)], [id, open[id]?.exact ?? false])
        same('match', [id, peek(route.match)], [id, open[id] !== null])
      })
      const shown = routes
        .filter((route) => route.parent === null)
        .flatMap(({ id }) => {
          const node = peek(atoms[id].render)
          return node ? [node] : open[id] ? peek(atoms[id].outlet) : []
        })
      same('page', byId(shown), byId(tree(open, null)))
      if (!settled) {
        // The loader sees that the params were other ones between two URLs of one tick.
        markRead(routes)
        return
      }
      same('address bar', tidy(location.href), m.url)
      same(
        'history',
        [history.entries.map(({ url }) => tidy(url)), history.at],
        [m.entries.map(tidy), m.at],
      )
      const plain = ({ route, params }) => [route, sorted(params)]
      if (!m.loose)
        same(
          'loader calls',
          calls
            .map(plain)
            .map((c) => JSON.stringify(c))
            .sort(),
          m.expected
            .map(plain)
            .map((c) => JSON.stringify(c))
            .sort(),
        )
      for (const { id } of routes) {
        const chain = chainOf(routes, id)
        const current = m.current[id]
        if (!open[id] || !current) continue
        // The answer of a loader waits for the parents, from the root down.
        const state = chain.reduce(
          (parent, level) =>
            parent !== 'done'
              ? parent
              : level.loader
                ? m.current[level.id]?.state
                : 'done',
          'done',
        )
        const { loader } = atoms[id]
        if (state === 'done') {
          same('loader is pending', [id, peek(loader.pending)], [id, 0])
          same(
            'data of the loader',
            [id, plainData(peek(loader.data))],
            [id, routes[id].loader ? current.answer : sorted(current.params)],
          )
          same(
            'error of the loader',
            [id, peek(loader.error)?.message],
            [id, undefined],
          )
        } else if (state === 'failed') {
          same('loader is pending', [id, peek(loader.pending)], [id, 0])
          same(
            'error of the loader',
            [id, peek(loader.error)?.message],
            [id, 'offline'],
          )
        } else same('loader is pending', [id, peek(loader.pending)], [id, 1])
      }
      if (filter && (param.readOften || last)) {
        const value = inScope() ? new URL(m.url).searchParams.get('s') : ''
        same('search param', peek(filter), value ?? '')
      }
      for (const view of views) same('a shown page', view.last, view.read())
    }
    const applyRedirect = () => {
      if (!redirect || redirect[0] === redirect[1]) return false
      const [from, to] = redirect
      if (
        routes[to].path?.includes(':') ||
        chainOf(routes, to).some((level) => level.path?.includes(':'))
      )
        return false
      if (!openRoutes(routes, m.url)[from]?.exact) return false
      const target = targetOf(to, {})
      if (openRoutes(routes, target)[from]?.exact) return false
      navigate(target, true)
      return true
    }
    const canRedirect =
      redirect &&
      redirect[0] !== redirect[1] &&
      !chainOf(routes, redirect[1]).some((level) => level.path?.includes(':'))
    const guard = canRedirect
      ? effect(() => {
          const [from, to] = redirect
          if (!atoms[from].exact()) return
          if (openRoutes(routes, targetOf(to, {}))[from]?.exact) return
          atoms[to].go({}, true)
        }, `${name}.redirect`)
      : undefined

    const tick = async () => {
      if (applyRedirect()) m.loose = true
      look()
      await pause()
      if (m.loose)
        // The loads of the page before the redirect are not counted. All of them get an answer.
        for (let i = 0; i < 4; i++) {
          for (const call of calls)
            if (call.state === 'open')
              ((call.state = 'done'),
                call.resolve(
                  `${call.route}:${JSON.stringify(sorted(call.params))}`,
                ))
          for (const current of m.current)
            if (current)
              Object.assign(current, {
                state: 'done',
                answer: `${current.route}:${JSON.stringify(sorted(current.params))}`,
              })
          await pause()
        }
      await settle()
      check(true)
    }
    try {
      m.last.fill(null)
      for (const route of atoms) void route.loader().catch(() => {})
      look()
      await tick()
    } catch (error) {
      error.message = `start: ${error.message}`
      throw error
    }
    let waiting = false // the browser is on its way to another entry
    for (const [
      i,
      { op, route, values, replace, a, b, url },
    ] of steps.entries()) {
      totals.steps++
      try {
        if (waiting && !['answer', 'fail', 'on', 'off', 'tick'].includes(op))
          (await tick(), (waiting = false))
        switch (op) {
          case 'go': {
            const target = targetOf(route, values)
            atoms[route].go(values, replace)
            navigate(target, replace)
            break
          }
          case 'relative': {
            const { parent } = routes[route]
            const state = parent !== null && openRoutes(routes, m.url)[parent]
            if (!state) break
            const all = { ...values, ...state.params }
            const target = targetOf(route, all)
            atoms[route].go.relative(values, replace)
            navigate(target, replace)
            break
          }
          case 'url':
            urlAtom.go(url, replace)
            navigate(url, replace)
            break
          case 'click': {
            // A person clicks after the page has answered to the last step.
            await tick()
            const target = targetOf(route, values)
            click(target)
            if (tidy(target) !== m.url) navigate(target)
            else
              ((m.entries = [...m.entries.slice(0, m.at + 1), target]), m.at++)
            break
          }
          case 'back':
          case 'forward': {
            await tick()
            const next = m.at + (op === 'back' ? -1 : 1)
            history.go(op === 'back' ? -1 : 1)
            if (m.entries[next]) ((m.at = next), (m.url = m.entries[next]))
            await new Promise((resolve) => setTimeout(resolve, 0))
            await tick()
            break
          }
          case 'setSearch': {
            core.searchParamsAtom.set('s', `${a % 3}`, replace)
            const target = new URL(m.url)
            target.searchParams.set('s', `${a % 3}`)
            navigate(target.href, replace)
            break
          }
          case 'param': {
            if (!filter) break
            await tick()
            if (!inScope()) break
            const value = ['', 'u', 'v'][a % 3]
            const target = new URL(m.url)
            if ((target.searchParams.get('s') ?? '') === value) {
              filter.set(value)
              break
            }
            // Two writes, or a write and a read, in one tick.
            if (b % 3 === 1) filter.set('first')
            filter.set(value)
            if (b % 3 === 2) filter()
            target.searchParams.set('s', value)
            navigate(target.href)
            await tick()
            break
          }
          case 'answer':
          case 'fail': {
            const live = m.expected.filter(
              (call) => call.state === 'open' && call.number === undefined,
            )
            if (m.loose) break
            const target = live[a % (live.length || 1)]
            if (!target) break
            const key = (call) =>
              `${call.route}:${JSON.stringify(sorted(call.params))}`
            const nth = m.expected
              .filter((each) => key(each) === key(target))
              .indexOf(target)
            const call = calls.filter((each) => key(each) === key(target))[nth]
            if (call?.state !== 'open') break
            if (op === 'fail')
              (call.reject(new Error('offline')),
                (call.state = 'done'),
                (target.state = 'failed'))
            else
              (call.resolve(`${key(call)}`),
                (call.state = 'done'),
                (target.state = 'done'),
                (target.answer = key(call)))
            break
          }
          case 'retry':
            break
          case 'read': {
            void atoms[route].loader().catch(() => {})
            lookAt(route)
            break
          }
          case 'on': {
            const read = [
              () => atoms[route](),
              () => atoms[route].loader.data(),
              () => atoms[route].exact(),
              () => core.is404(),
              () => (param?.readOften ? filter() : 0),
            ][a % 5]
            if (a % 5 === 1) lookAt(route)
            else if (a % 5 !== 4)
              markRead(a % 5 === 3 ? readBy404() : chainOf(routes, route))
            const view = { last: undefined, read: () => peek(read) }
            view.off = computed(read, `${name}.view${i}`).subscribe(
              (value) => (view.last = value),
            )
            views.push(view)
            break
          }
          case 'off':
            views.splice(a % (views.length || 1), 1)[0]?.off()
            break
          case 'tick':
            await tick()
            break
        }
        if (everyStep && op !== 'tick' && !redirect) check(false)
      } catch (error) {
        error.where = `step ${i} ${op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    await tick()
    check(true, true)
    guard?.unsubscribe()
    views.splice(0).forEach(({ off }) => off())
    subs.forEach((off) => off())
    core.notify()
    const connected = atoms
      .flatMap((route) => [route, route.loader, route.exact, route.render])
      .find((each) => core.isConnected(each))
    if (connected)
      throw new Mismatch(
        `stays connected: ${connected.name.replace(/^p\d+/, '')}`,
      )
    for (const call of calls) if (call.state === 'open') call.resolve('late')
  },
  isUnexpected: (error) =>
    error?.name !== 'AbortError' && error?.message !== 'offline',
  stats() {
    const result = { ...totals }
    totals.steps = totals.loads = totals.navigations = 0
    return result
  },
  faults: [
    {
      name: 'a nested route opens without its parent',
      edits: [['if ("match" in parent && !parent.match()) return null;', '']],
    },
    {
      name: 'popstate is pushed again',
      edits: [
        [
          'if (STACK[STACK.length - 2]?.atom !== urlAtom.syncFromSource) {',
          'if (true) {',
        ],
      ],
    },
    {
      name: 'the loaders do not follow the URL',
      edits: [
        [
          'if (url !== newUrl) {\n        _enqueue(() => {',
          'if (url !== newUrl) {\n        _enqueue(() => {\n          return;',
        ],
      ],
    },
  ],
}

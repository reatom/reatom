// Pagination against a fake server. The server answers when the program says so,
// its data changes, and it can fail. The model is written from pagination.md.
import { Mismatch, same, settle } from './harness.mjs'

const ABORT = 'aborted'
const outcomeOf = (error) =>
  error?.name === 'AbortError' ? ABORT : `error: ${error?.message}`
let programs = 0
const totals = { steps: 0, requests: 0 }

// ---------------------------------------------------------------- index model
const index = {
  step: (r) => ({
    op: r.weighted({
      next: 5,
      prev: 5,
      first: 1,
      last: 2,
      go: 3,
      total: 3,
      size: 2,
      reset: 1,
      on: 2,
      off: 1,
      tick: 4,
    }),
    a: r.int(30),
    b: r.int(6),
  }),
  async run(core, { steps, start }) {
    const nav = core.reatomIndexPagination({ name: `p${programs}`, ...start })
    const m = { index: start.index, size: start.pageSize, total: start.total }
    const count = () =>
      m.total === undefined ? undefined : Math.ceil(m.total / m.size)
    const clamp = () =>
      (m.index = Math.min(m.index, Math.max(1, count() ?? m.index)))
    nav.index() // an index that nobody has read is not clamped yet
    clamp()
    const subs = []
    const check = () => {
      const end = count()
      same('index', nav.index(), m.index)
      same('offset', nav.offset(), (m.index - 1) * m.size)
      same('pageCount', nav.pageCount(), end)
      same(
        'disabled',
        [nav.prev, nav.next, nav.first, nav.last].map((x) => x.disabled()),
        [
          m.index === 1,
          end !== undefined && m.index >= end,
          m.index === 1,
          end === undefined || m.index >= end,
        ],
      )
      const pages = nav.pages()
      const last = Math.max(end ?? m.index, end === 0 ? 0 : 1)
      same('pages length', pages.length, Math.min(last, start.windowSize))
      if (pages.length && !pages.includes(m.index))
        throw new Mismatch(
          `pages without the current page: ${pages}, page ${m.index}`,
        )
      if (
        pages.some(
          (page, i) => page !== pages[0] + i || page < 1 || page > last,
        )
      )
        throw new Mismatch(`pages: ${pages} of ${last}`)
    }
    for (const [i, { op, a, b }] of steps.entries()) {
      totals.steps++
      try {
        if (op === 'tick') await settle()
        else if (op === 'on')
          subs.push(
            [nav.index, nav.pages, nav.next.disabled][b % 3].subscribe(
              () => {},
            ),
          )
        else if (op === 'off') subs.pop()?.()
        else if (op === 'go') (nav.index.set(1 + a), (m.index = 1 + a), clamp())
        else if (op === 'total')
          (nav.total.set(b === 0 ? undefined : a),
            (m.total = b === 0 ? undefined : a),
            clamp())
        else if (op === 'size')
          (nav.pageSize.set(1 + b), (m.size = 1 + b), clamp())
        else if (op === 'reset') (nav.reset(), (m.index = start.index), clamp())
        else {
          const end = count()
          nav[op]()
          if (op === 'next' && (end === undefined || m.index < end)) m.index++
          if (op === 'prev' && m.index > 1) m.index--
          if (op === 'first') m.index = 1
          if (op === 'last' && end) m.index = Math.max(m.index, end)
        }
        check()
      } catch (error) {
        throw at(error, i, op)
      }
    }
    subs.forEach((off) => off())
    core.notify()
    for (const atom of [nav.index, nav.pages, nav.total])
      if (core.isConnected(atom)) throw new Mismatch('index stays connected')
  },
}
const at = (error, i, op) => {
  error.where = `step ${i} ${op}`
  if (error instanceof Mismatch)
    error.message = `${error.where}: ${error.message}`
  return error
}

// ---------------------------------------------------------- cursor navigation
// A list of 8 pages. The page shows its answer with `setPage`, as an app does.
const cursor = {
  step: (r) => ({
    op: r.weighted({
      next: 6,
      prev: 5,
      load: 6,
      size: 1,
      reset: 1,
      goTo: 1,
      tick: 3,
      on: 1,
      off: 1,
    }),
    a: r.int(8),
    full: r.chance(0.4),
  }),
  async run(core, { steps }) {
    const nav = core.reatomCursorPagination({ name: `p${programs}` })
    let trail = [null] // the pages behind, the current one, and the pages ahead
    let i = 0
    const token = (page) => (page === 0 ? null : `c${page}`)
    const pageOf = (value) => (value === null ? 0 : Number(value.slice(1)))
    const subs = []
    for (const [n, { op, a, full }] of steps.entries()) {
      totals.steps++
      try {
        if (op === 'tick') await settle()
        else if (op === 'on') subs.push(nav.cursor.subscribe(() => {}))
        else if (op === 'off') subs.pop()?.()
        else if (op === 'next') (nav.next(), i < trail.length - 1 && i++)
        else if (op === 'prev') (nav.prev(), i > 0 && i--)
        else if (op === 'reset') (nav.reset(), (trail = [null]), (i = 0))
        else if (op === 'goTo')
          (nav.goTo(token(a)), (trail = [token(a)]), (i = 0))
        else if (op === 'size')
          (nav.pageSize.set(10 + a),
            a !== 90 &&
              nav.pageSize() !== undefined &&
              size.value !== 10 + a &&
              ((size.value = 10 + a), (trail = [null]), (i = 0)))
        else {
          const page = pageOf(trail[i])
          const after = page === 7 ? null : token(page + 1)
          // An explicit `before` of the first page is null. The second page points to a token here.
          const before =
            full && page > 1
              ? token(page - 1)
              : full && page === 0
                ? null
                : undefined
          nav.setPage(before === undefined ? { after } : { before, after })
          if (before !== undefined)
            ((trail =
              before === null ? trail.slice(i) : [before, ...trail.slice(i)]),
              (i = before === null ? 0 : 1))
          trail =
            after === null
              ? trail.slice(0, i + 1)
              : [...trail.slice(0, i + 1), after]
        }
        same(
          'cursor',
          [nav.cursor(), nav.prev.disabled(), nav.next.disabled()],
          [trail[i], i === 0, i === trail.length - 1],
        )
        same(
          'neighbours',
          [nav.prevCursor(), nav.nextCursor()],
          [trail[i - 1], trail[i + 1]],
        )
      } catch (error) {
        throw at(error, n, op)
      }
    }
    subs.forEach((off) => off())
  },
}
const size = { value: 100 }

// ------------------------------------------------------------- a loaded range
const makeServer = (core, { obedient, computedSource, name }) => {
  const server = {
    data: Array.from({ length: 23 }, (_, i) => i + 1),
    nextId: 100,
    requests: [],
    resources: [],
    fail: false,
  }
  const load = (request) => {
    totals.requests++
    const entry = {
      ...request,
      signal: core.abortVar.first()?.signal,
      state: 'open',
    }
    server.requests.push(entry)
    const promise = new Promise((resolve, reject) =>
      Object.assign(entry, { resolve, reject }),
    )
    if (obedient)
      entry.signal?.addEventListener('abort', () =>
        entry.reject(entry.signal.reason),
      )
    return promise
  }
  server.page = ({ position, limit }) => ({
    items: server.data
      .slice((position - 1) * limit, position * limit)
      .map((id) => ({ id })),
    total: server.data.length,
  })
  server.source = (request) => {
    if (!computedSource) return load(request)
    const resource = core
      .computed(async () => await core.wrap(load(request)), `${name}.page`)
      .extend(core.withAsyncData())
    server.resources.push(resource)
    return resource
  }
  return server
}

const range = {
  step: (r) => ({
    op: r.weighted({
      seek: 7,
      open: 5,
      before: 6,
      after: 8,
      answer: 14,
      fail: 2,
      change: 3,
      reset: 1,
      abort: 1,
      abortCalls: 1,
      leave: 1.5,
      size: 0.7,
      edit: 1,
      on: 2,
      off: 2,
      tick: 14,
    }),
    a: r.int(12),
    b: r.int(6),
  }),
  async run(core, { steps, limit, ...rest }) {
    const name = `p${programs}`
    const nav = core.reatomIndexPagination({
      name: `${name}.nav`,
      pageSize: limit,
    })
    const server = makeServer(core, { ...rest, name })
    const list = core
      .reatomLinkedList((item) => item, name)
      .extend(core.withPagination(nav, server.source, (item) => item.id))
    const { pagination } = list
    // A route: the next page cancels the previous one.
    const open = core
      .action(
        async (page) => await core.wrap(pagination.seek(page)),
        `${name}.open`,
      )
      .extend(core.withAbort())

    const m = {
      limit,
      known: limit,
      edited: false,
      ready: false,
      position: null,
      before: null,
      after: null,
      total: undefined,
      pages: new Map(),
      ids: [],
    }
    const pending = new Map() // direction -> { position, calls, entry, answer }
    const calls = []
    const wanted = [] // one per request: { position, direction, aborted }
    const subs = []
    let route
    let ticks = 0
    const cancel = (direction) => {
      const active = pending.get(direction)
      if (!active) return
      pending.delete(direction)
      active.want.aborted = true
      for (const call of active.calls) call.want = ABORT
    }
    const cancelAll = () => ['seek', 'before', 'after'].forEach(cancel)
    const forget = () =>
      Object.assign(m, {
        known: m.limit,
        edited: false,
        ready: false,
        position: null,
        before: null,
        after: null,
        total: undefined,
        pages: new Map(),
      })
    // The page size can go back before anybody looks.
    const dirty = () => m.edited || m.limit !== m.known
    const touch = () => dirty() && (cancelAll(), forget())
    const leave = (call) => {
      // An abort also wins against an answer of the same tick.
      if (!call || (call.want !== undefined && call.tick !== ticks)) return
      call.want = ABORT
      for (const [direction, active] of pending)
        if (active.calls.delete(call) && active.calls.size === 0)
          cancel(direction)
    }
    const track = (promise, op) => {
      const call = {
        op,
        tick: ticks,
        got: undefined,
        want: undefined,
        result: undefined,
      }
      calls.push(call)
      promise.then(
        (nodes) => (
          (call.got = 'done'),
          (call.result = nodes.map((node) => node.id))
        ),
        (error) => (call.got = outcomeOf(error)),
      )
      return call
    }
    const request = (direction, position, call) => {
      let active = pending.get(direction)
      if (!active || active.position !== position) {
        if (direction === 'seek') cancelAll()
        const want = { position, direction, aborted: false }
        wanted.push(want)
        active = {
          position,
          direction,
          calls: new Set(),
          want,
          number: wanted.length - 1,
        }
        pending.set(direction, active)
      }
      active.calls.add(call)
    }
    const seek = (position, call) => {
      touch()
      const resident = m.pages.get(position)
      if (!resident) return request('seek', position, call)
      cancel('seek')
      m.position = position
      Object.assign(call, { want: 'done', wantResult: resident })
    }
    const edge = (direction, call) => {
      touch()
      if (pending.has('seek')) return void (call.want = ABORT)
      if (!m.ready)
        return void (call.want =
          'error: Seek a pagination position before loading an edge')
      if (m[direction] === null)
        return void Object.assign(call, { want: 'done', wantResult: [] })
      request(direction, m[direction], call)
    }
    // A page can extend one end of the range: known items first, then new ones.
    const merge = (direction, items) => {
      if (direction === 'seek') return items
      const ordered = direction === 'after' ? items : items.toReversed()
      let isNew = false
      let last = direction === 'after' ? -1 : Infinity
      for (const id of ordered) {
        const position = m.ids.indexOf(id)
        if (position < 0) isNew = true
        else if (
          isNew ||
          (direction === 'after' ? position < last : position > last)
        )
          return null
        else last = position
      }
      const fresh = items.filter((id) => !m.ids.includes(id))
      return direction === 'after' ? [...m.ids, ...fresh] : [...fresh, ...m.ids]
    }
    let answers = []
    const deliver = () => {
      for (const { active, page, error } of answers) {
        if (pending.get(active.direction) !== active) continue
        if (page && dirty()) {
          touch()
          continue
        }
        pending.delete(active.direction)
        const { direction, position } = active
        const ids =
          page &&
          merge(
            direction,
            page.items.map(({ id }) => id),
          )
        if (!ids) {
          for (const call of active.calls) call.want = error ?? 'overlap'
          continue
        }
        const result = page.items.map(({ id }) => id)
        if (direction === 'seek') m.pages.clear()
        m.pages.set(position, result)
        m.ids = ids
        const before = position === 1 || page.total === 0 ? null : position - 1
        const after = position * m.limit < page.total ? position + 1 : null
        Object.assign(m, {
          ready: true,
          total: page.total,
          position: direction === 'seek' ? position : m.position,
        })
        if (direction !== 'after') m.before = before
        if (direction !== 'before') m.after = after
        for (const call of active.calls)
          Object.assign(call, { want: 'done', wantResult: result })
      }
      answers = []
    }
    const check = () => {
      same(
        'requests',
        server.requests.map(({ position, direction }) => [direction, position]),
        wanted.map(({ position, direction }) => [direction, position]),
      )
      // A supplied computed can have other readers, so it has its own signal.
      if (!rest.computedSource)
        same(
          'aborted requests',
          server.requests.flatMap(({ signal }, i) =>
            signal?.aborted && wanted[i].aborted
              ? [i]
              : signal?.aborted
                ? [`unexpected ${i}`]
                : [],
          ),
          wanted.flatMap(({ aborted }, i) => (aborted ? [i] : [])),
        )
      same(
        'range',
        core.peek(list.array).map(({ id }) => id),
        m.ids,
      )
      const state = core.peek(pagination)
      const shown = dirty()
        ? [false, null, null, null]
        : [m.ready, m.position, m.before, m.after]
      same(
        'state',
        [state.initialized, state.position, state.before, state.after],
        shown,
      )
      calls.forEach((call, i) => {
        const got =
          call.want === 'overlap' &&
          call.got?.startsWith('error: Pagination overlap')
            ? 'overlap'
            : call.got
        same(`call ${call.op}`, [i, got], [i, call.want])
        if (call.want === 'done')
          same(`answer of ${call.op}`, call.result, call.wantResult)
      })
      for (const op of ['seek', 'before', 'after'])
        same(
          `${op}.pending`,
          core.peek(pagination[op].pending),
          calls.filter((call) => call.base === op && call.want === undefined)
            .length,
        )
    }
    const tick = async () => {
      await settle()
      deliver()
      check()
      ticks++
    }
    for (const [i, { op, a, b }] of steps.entries()) {
      totals.steps++
      try {
        switch (op) {
          case 'seek': {
            const call = track(pagination.seek(1 + b), op)
            call.base = 'seek'
            seek(1 + b, call)
            break
          }
          case 'open': {
            leave(route)
            const call = track(open(1 + b), op)
            call.base = 'seek'
            seek(1 + b, call)
            route = call
            break
          }
          case 'leave':
            open.abort()
            leave(route)
            break
          case 'before':
          case 'after': {
            const call = track(pagination[op](), op)
            call.base = op
            edge(op, call)
            break
          }
          case 'answer':
          case 'fail': {
            const live = [...pending.values()].filter(
              (active) => !answers.some((x) => x.active === active),
            )
            const active = live[a % (live.length || 1)]
            const entry = active && server.requests[active.number]
            if (!entry) break
            if (op === 'fail')
              (entry.reject(new Error('offline')),
                answers.push({ active, error: 'error: offline' }))
            else {
              const page = server.page(entry)
              entry.resolve(page)
              answers.push({ active, page })
            }
            break
          }
          case 'change':
            if (b < 3) server.data.splice(a, 0, server.nextId++)
            else if (server.data.length)
              server.data.splice(a % server.data.length, 1)
            break
          case 'reset':
            pagination.reset()
            cancelAll()
            forget()
            m.ids = []
            break
          case 'abort':
            pagination.abort()
            cancelAll()
            break
          case 'abortCalls': {
            const direction = ['seek', 'before', 'after'][b % 3]
            pagination[direction].abort()
            for (const call of calls) if (call.base === direction) leave(call)
            break
          }
          case 'size':
            if (m.limit !== 2 + b) (nav.pageSize.set(2 + b), (m.limit = 2 + b))
            break
          case 'edit': {
            const node = core.peek(list.array)[a % (m.ids.length || 1)]
            if (node)
              (list.remove(node),
                (m.ids = m.ids.filter((id) => id !== node.id)),
                (m.edited = true))
            break
          }
          case 'on':
            subs.push(
              [
                pagination,
                list,
                pagination.after.pending,
                pagination.seek.error,
              ][b % 4].subscribe(
                () => {},
                () => {},
              ),
            )
            break
          case 'off':
            subs.pop()?.()
            break
          case 'tick':
            await tick()
            break
        }
      } catch (error) {
        throw at(error, i, op)
      }
    }
    await tick()
    pagination.abort()
    cancelAll()
    subs.splice(0).forEach((off) => off())
    await tick()
    const connected = [pagination, list, nav.index, ...server.resources].find(
      (atom) => core.isConnected(atom),
    )
    if (connected) throw new Mismatch(`stays connected: ${connected.name}`)
    // The page must work after all of this.
    const last = track(pagination.seek(1), 'last seek')
    last.base = 'seek'
    seek(1, last)
    const active = pending.get('seek')
    if (active) {
      const entry = server.requests[active.number]
      const page = server.page(entry)
      entry.resolve(page)
      answers.push({ active, page })
    }
    await tick()
    same(
      'error after a good seek',
      core.peek(pagination.seek.error)?.message,
      undefined,
    )
  },
}

// --------------------------------------------------------------- edge loading
const loading = {
  step: (r) => ({
    op: r.weighted({
      scroll: 8,
      limit: 1,
      start: 3,
      stop: 2,
      scope: 1,
      leave: 1,
      continue: 2,
      seek: 2,
      manual: 2,
      broken: 1,
      retry: 1,
      answer: 10,
      tick: 10,
    }),
    a: r.int(40),
    b: r.int(6),
  }),
  async run(core, { steps, hidden, prefetch, maxPages, startAt }) {
    const name = `p${programs}`
    const nav = core.reatomIndexPagination({ name: `${name}.nav`, pageSize: 4 })
    const server = makeServer(core, { obedient: true, name })
    server.data = Array.from({ length: 60 }, (_, i) => i + 1)
    const list = core
      .reatomLinkedList((item) => item, name)
      .extend(core.withPagination(nav, server.source, (item) => item.id))
    const { pagination } = list
    // Some rows can be hidden, so a page can add nothing to the window.
    const rows = hidden
      ? core.reatomListFilter(
          list,
          (node) => node.id % 16 < 16 - hidden,
          `${name}.rows`,
        )
      : list
    const offset = core.atom(0, `${name}.offset`)
    const limit = core.atom(5, `${name}.limit`)
    const view = core
      .reatomListView(rows, { offset, limit }, `${name}.view`)
      .extend(core.withListLoading(pagination, { prefetch, maxPages }))
    const inScope = core
      .action(() => void view.loading.start(), `${name}.scope`)
      .extend(core.withAbort())
    const leases = []
    let scoped = false
    let broken = false
    let direction = 'after'
    let known = false
    const swallow = (promise) => void promise.catch(() => {})
    const open = () =>
      server.requests.filter(
        (request) => request.state === 'open' && !request.signal?.aborted,
      )
    const answer = (request) => {
      request.state = 'done'
      if (broken) request.reject(new Error('offline'))
      else request.resolve(server.page(request))
    }
    const quiet = async () => {
      for (let i = 0; i < 60; i++) {
        await settle()
        const requests = open()
        if (!requests.length) return
        requests.forEach(answer)
      }
      throw new Mismatch('loads without end')
    }
    const check = () => {
      const state = core.peek(pagination)
      const window = core.peek(view)
      const active = leases.length > 0 || scoped
      if (!active || !state.initialized || !known) return
      const near =
        direction === 'before'
          ? window.offset <= prefetch
          : window.size - window.offset - window.items.length <= prefetch
      const idle =
        !core.peek(pagination[direction].pending) &&
        !core.peek(pagination.seek.pending)
      if (
        near &&
        idle &&
        state[direction] !== null &&
        !core.peek(view.loading.paused) &&
        !core.peek(pagination[direction].error)
      )
        throw new Mismatch(`the edge ${direction} is near, but nothing loads`)
    }
    for (const [i, { op, a, b }] of steps.entries()) {
      totals.steps++
      const count = server.requests.length
      try {
        switch (op) {
          case 'scroll': {
            const before = core.peek(view)
            offset.set(a)
            const after = core.peek(view)
            if (before.offset !== after.offset && before.size === after.size) {
              await quiet()
              direction = after.offset < before.offset ? 'before' : 'after'
              // Requests of earlier demands end above. The scroll itself runs in the first tick.
              known = leases.length > 0 || scoped
            }
            break
          }
          case 'limit':
            limit.set(1 + (a % 12))
            known = false
            break
          case 'start':
            leases.push(view.loading.start())
            known = false
            break
          case 'stop':
            leases.pop()?.()
            break
          case 'scope':
            inScope()
            scoped = true
            known = false
            break
          case 'leave':
            inScope.abort()
            scoped = false
            break
          case 'continue':
            view.loading.continue()
            break
          case 'seek':
            swallow(pagination.seek(1 + (a % 15)))
            known = false
            break
          case 'manual':
            swallow(view.loading[b < 3 ? 'before' : 'after']())
            known = false
            break
          case 'broken':
            broken = !broken
            break
          case 'retry':
            swallow(pagination.after())
            swallow(pagination.before())
            break
          case 'answer': {
            const [request] = open()
            if (request) answer(request)
            break
          }
          case 'tick':
            await quiet()
            check()
            break
        }
        if (server.requests.length - count > 4 * maxPages + 4)
          throw new Mismatch(
            `one step made ${server.requests.length - count} requests`,
          )
      } catch (error) {
        throw at(error, i, op)
      }
    }
    leases.forEach((off) => off())
    inScope.abort()
    pagination.abort()
    await quiet()
    const total = server.requests.length
    await quiet()
    same('requests after the stop', server.requests.length - total, 0)
    for (const atom of [view, list, pagination, rows])
      if (core.isConnected(atom))
        throw new Mismatch(`stays connected: ${atom.name}`)
  },
}

const kinds = { index, cursor, range, loading }

export default {
  generate(r, options = {}) {
    const kind =
      options.kind ?? r.weighted({ index: 1, cursor: 1, range: 6, loading: 2 })
    const setup = {
      index: () => ({
        start: {
          index: 1 + r.int(4),
          pageSize: 1 + r.int(5),
          total: r.chance(0.5) ? r.int(40) : undefined,
          windowSize: 1 + r.int(6),
        },
      }),
      cursor: () => ({}),
      range: () => ({
        limit: 2 + r.int(4),
        obedient: r.chance(0.5),
        computedSource: r.chance(0.4),
      }),
      loading: () => ({
        hidden: r.pick([0, 0, 8, 14]),
        prefetch: r.int(6),
        maxPages: 1 + r.int(3),
      }),
    }[kind]()
    return {
      kind,
      ...setup,
      steps: Array.from({ length: 8 + r.int(40) }, () => kinds[kind].step(r)),
    }
  },
  async run(core, program) {
    programs++
    size.value = 100
    await kinds[program.kind].run(core, program)
  },
  // A rejected call that the program does not watch would be an own fault of the program.
  isUnexpected: (error) => error?.name !== 'AbortError',
  stats() {
    const result = { ...totals }
    totals.steps = totals.requests = 0
    return result
  },
  faults: [
    {
      name: 'a request is not shared',
      edits: [
        [
          'const reuse = active && Object.is(active.key, id);',
          'const reuse = false;',
        ],
      ],
    },
    {
      name: 'a load of the left edge moves the right edge',
      edits: [
        [
          'after: direction === "before" ? prev.after : bounds.after',
          'after: bounds.after',
        ],
      ],
    },
    {
      name: 'the last consumer leaves and the request goes on',
      edits: [
        [
          'if (--shared.consumers === 0 && pending.get(direction) === shared)',
          'if (--shared.consumers < 0 && pending.get(direction) === shared)',
        ],
      ],
    },
  ],
}

// Checks of old bug reports against v1001. Each test asserts what the reporter
// expected, so a red test means that the issue still happens.
import { describe, expect, test, vi } from 'test'

import {
  abortVar,
  action,
  atom,
  computed,
  connectLogger,
  context,
  createMemStorage,
  effect,
  EXTENSIONS,
  memo,
  noop,
  notify,
  reatomField,
  reatomFieldArray,
  reatomForm,
  reatomLinkedList,
  reatomPersist,
  reatomRecord,
  schedule,
  sleep,
  urlAtom,
  withAbort,
  withAsync,
  withAsyncData,
  withCache,
  withSearchParams,
  wrap,
} from '..'

test('1126 record merge adds a new key', () => {
  const record = reatomRecord<Record<string, number>>({}, 'record1126')
  record.merge({ newField: 1 })
  expect(record()).toEqual({ newField: 1 })
})

for (const kind of ['sync', 'async'] as const) {
  test(`1187 withAbort aborts a ${kind} computed when a dependency changes`, async () => {
    const page = atom(1, 'page')
    const aborted = vi.fn()
    const body = () => {
      page()
      abortVar.subscribe(aborted)
    }
    computed(kind === 'sync' ? body : async () => body(), 'backButton')
      .extend(withAbort())
      .subscribe()
    notify()
    page.set(2)
    notify()
    await wrap(sleep())
    expect(aborted).toBeCalledTimes(1)
  })
}

test('1183 effect aborts on rerun, also its first run', async () => {
  const data = atom(0, 'data')
  const logs = vi.fn()
  const e = effect(() => {
    data()
    logs('rerun')
    abortVar.subscribe(() => logs('abort'))
  }, 'effect1183')
  data.set(1)
  await wrap(sleep())
  expect(logs.mock.calls.flat()).toEqual(['rerun', 'abort', 'rerun'])
  e.unsubscribe()
  await wrap(sleep())
  expect(logs.mock.calls.flat()).toEqual(['rerun', 'abort', 'rerun', 'abort'])
})

test('1179 async validation reruns when another field changes', async () => {
  const burger = reatomField('Hamburger', 'burger')
  const cookingTime = async (name: string) => {
    await sleep(1)
    return name === 'Hamburger' ? 10 : 5
  }
  const pickup = reatomField(0, {
    name: 'pickup',
    validateOnChange: true,
    validate: async () => {
      const name = burger.value()
      const time = pickup.value()
      const cooking = await wrap(cookingTime(name))
      return cooking > time ? 'cookTooLong' : undefined
    },
  })
  pickup.validation.subscribe()
  pickup.change(8)
  await wrap(sleep(20))
  expect(pickup.validation().error).toBe('cookTooLong')
  burger.change('Cheeseburger')
  await wrap(sleep(20))
  expect(pickup.validation().error).toBe(undefined)
  burger.change('Krabby Patty')
  await wrap(sleep())
  pickup.change(3)
  await wrap(sleep(20))
  expect(pickup.validation().error).toBe('cookTooLong')
})

const captureGroups = (cb: () => void) => {
  const group = vi.spyOn(console, 'groupCollapsed').mockImplementation(() => {})
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const end = vi.spyOn(console, 'groupEnd').mockImplementation(() => {})
  const size = EXTENSIONS.length
  try {
    cb()
    return group.mock.calls.map((c) => String(c[0]))
  } finally {
    EXTENSIONS.length = size
    for (const spy of [group, log, end]) spy.mockRestore()
  }
}

test('1155 a widget that is built again logs each call once', () => {
  const counts: number[] = []
  captureGroups(() => {
    for (let build = 0; build < 3; build++) {
      connectLogger()
      const before = vi.mocked(console.groupCollapsed).mock.calls.length
      const save = action(() => 1, 'save')
      save()
      notify()
      counts.push(vi.mocked(console.groupCollapsed).mock.calls.length - before)
    }
  })
  expect(counts).toEqual([1, 1, 1])
})

test('647 logger logs a computed that is only read', () => {
  const groups = captureGroups(() => {
    connectLogger()
    const counter = atom(0, 'counter')
    const doubled = computed(() => counter() * 2, 'doubled')
    counter.set(24)
    notify()
    doubled()
    notify()
    counter.set(25)
    notify()
    doubled()
    notify()
  })
  expect(groups.filter((g) => g.includes('counter'))).toHaveLength(2)
  expect(groups.filter((g) => g.includes('doubled')).length).toBeGreaterThan(0)
})

// Documented in `memo`: only the first callback is used.
test('1107 memo with a key follows a changed id', () => {
  const rows = atom<Record<string, number[]>>({ a: [1], b: [2] }, 'rows')
  const id = atom('a', 'id')
  const host = computed(() => {
    const current = id()
    return memo(
      () => rows()[current] ?? [],
      (next, prev) => next[0] === prev[0],
      `row ${current}`,
    )
  }, 'host')
  host.subscribe()
  id.set('b')
  notify()
  rows.set({ a: [1], b: [3] })
  notify()
  expect(host()).toEqual([3])
})

test('1001 fake timers wait for async actions', async () => {
  vi.useFakeTimers()
  try {
    const load = action(async () => {
      await wrap(sleep(1000))
      await wrap(sleep(1000))
      return 'done'
    }, 'load').extend(withAsyncData({ initState: '' }))
    const outer = action(async () => await wrap(load()), 'outer').extend(
      withAsync(),
    )
    outer()
    await wrap(vi.runAllTimersAsync())
    expect(load.data()).toBe('done')
    expect(load.ready()).toBe(true)
    expect(outer.ready()).toBe(true)
  } finally {
    vi.useRealTimers()
  }
})

test('1306 a path scope under a deploy base', () => {
  urlAtom.sync.set(() => noop)
  for (const base of ['', '/modern-stack']) {
    urlAtom.set(new URL(`https://example.com${base}/articles?q=start`))
    const q = atom('', `q${base}`).extend(
      withSearchParams('q', { path: '/articles/*' }),
    )
    q.subscribe()
    expect([base, q()]).toEqual([base, 'start'])
    q.set('next')
    notify()
    expect([base, urlAtom().search]).toEqual([base, '?q=next'])
  }
})
test('1041 a linked list returns to its initial items', () => {
  const initial = [{ n: 1 }, { n: 2 }]
  const list = reatomLinkedList(initial, 'list')
  list.create({ n: 3 })
  notify()
  // throws "The data is already in a linked list", as in the report.
  // `list.clear()` before it helps. PR 1325 adds `list.reset()`.
  list.set(list.initiateFromState(initial))
  expect(list.array().map((item) => item.n)).toEqual([1, 2])
})

let requests = 0
test('1115 server data reaches the client without a request', async () => {
  const storage = createMemStorage({ name: 'ssr' })
  const request = vi.fn(async (id: number) => ({ id, first: 'Ann' }))
  const id = atom(1, 'id')
  const user = computed(async () => {
    const value = id()
    return await wrap(schedule(() => request(value)))
  }, 'user').extend(
    withAsyncData({
      initState: null as any,
      mapPayload: (u: any) => ({ full: `${u.first}!` }),
    }),
    withCache({
      withPersist: reatomPersist(storage),
      staleTime: Infinity,
      swr: false,
      length: 1000,
      ignoreAbort: false,
    }),
  )
  const snapshot = await wrap(
    context.start(async () => {
      user.data.subscribe()
      await wrap(sleep(5))
      return storage.snapshotAtom()
    }),
  )
  await wrap(
    context.start(async () => {
      storage.snapshotAtom.set(snapshot)
      user.data.subscribe()
      expect(user.data()).toEqual({ full: 'Ann!' })
      await wrap(sleep(5))
      expect(user.data()).toEqual({ full: 'Ann!' })
    }),
  )
  requests = request.mock.calls.length
})
test('1115 the client sends no extra request (see PR 1338)', () => {
  expect(requests).toBe(1)
})

test('1115 the wrong order of the extensions is refused', () => {
  expect(() =>
    (computed(async () => 1, 'user') as any).extend(
      withCache(),
      withAsyncData(),
    ),
  ).toThrow('you need to reorder them')
})

test('1056 submit validates a field that was never changed', async () => {
  const onSubmit = vi.fn(async () => {})
  const password = reatomField('', {
    name: 'password',
    validate: ({ state }) => (state.length < 6 ? 'too short' : undefined),
  })
  const form = reatomForm({ name: '', password }, { name: 'login', onSubmit })
  await wrap(form.submit().catch(() => {}))
  expect(password.validation().error).toBe('too short')
  expect(onSubmit).not.toBeCalled()
})

describe('1309 field array', () => {
  const make = () =>
    reatomFieldArray(['a', 'b', 'c'], {
      create: (value: string, name) => reatomField(value, name),
      name: 'tags',
    })
  const read = (list: any) => list.array().map((field: any) => field())
  const changes: Record<string, (list: ReturnType<typeof make>) => void> = {
    'remove the first': (list) => void list.remove(list.array()[0]!),
    'remove the middle': (list) => void list.remove(list.array()[1]!),
    'remove the last': (list) => void list.remove(list.array()[2]!),
    create: (list) => void list.create('d'),
    clear: (list) => list.clear(),
  }
  for (const [name, change] of Object.entries(changes)) {
    test(`reset after: ${name}`, () => {
      const list = make()
      change(list)
      // the page shows the changed list before the reset
      read(list)
      list.reset()
      expect(read(list)).toEqual(['a', 'b', 'c'])
      expect(list().size).toBe(3)
    })
    test(`dirty after: ${name}`, () => {
      const list = make()
      change(list)
      expect(list.focus().dirty).toBe(true)
    })
  }
  test('form.reset() after a removal', () => {
    const form = reatomForm({ tags: ['a', 'b', 'c'] }, 'form1309')
    const { tags } = form.fields
    tags.remove(tags.array()[1]!)
    read(tags)
    form.reset()
    expect(read(tags)).toEqual(['a', 'b', 'c'])
  })
})

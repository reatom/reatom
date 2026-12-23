import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'

import { catalog, expect, subscribe, test, vi } from 'test'

import { withAbort } from '../extensions'
import { abortVar, effect, getStackTrace, variable } from '../methods'
import type { Action, Frame } from './'
import { _read, action, atom, computed, notify, withMiddleware } from './'

test('action', () => {
  const name = 'action'
  const testAction = action((...params: any[]) => params, `${name}.testAction`)
  expect(testAction(1, 2, 3)).toEqual([1, 2, 3])
})

test('action cause stack', () => {
  const getTrace = (frame?: Frame) =>
    getStackTrace(frame)
      .replaceAll('catalog.', '')
      .replace(/\[#\d*\]/g, '')

  let logData
  const log = computed(() => {
    catalog.offset()
    logData = getTrace()
  }, 'log')
  log.subscribe()

  expect(logData).toBe('─log\n └─ offset\n    └─ page')

  catalog.page.next()
  notify()

  expect(logData).toBe('─log\n └─ offset\n    └─ page\n       └─ page.next')
  expect(getTrace(_read(log)!).replaceAll('\n', ' ')).toBe(
    '─log  └─ offset     └─ page        └─ page.next',
  )
})

test('actionState', () => {
  const name = 'actionState'
  const act = action((a: number, b: number) => a + b, `${name}.act`)

  act(0, 1)
  act(1, 2)
  expect(_read(act)!.state).toEqual([
    { params: [0, 1], payload: 1 },
    { params: [1, 2], payload: 3 },
  ])

  notify()
  expect(_read(act)!.state).toEqual([])
})

test('no args', () => {
  const name = 'noArgs'
  let i = 0
  const act = action(() => ++i, `${name}.act`)

  act()
  act()
  expect(_read(act)!.state).toEqual([
    { params: [], payload: 1 },
    { params: [], payload: 2 },
  ])
})

test('a subscriber receives each action call once in call order', () => {
  const parity = action((n: number) => n % 2, 'parity')
  const sub = subscribe(parity)

  parity(1)
  parity(3)
  parity(3)
  notify()

  expect(sub.mock.calls).toEqual([
    [1, [1]],
    [1, [3]],
    [1, [3]],
  ])
})

test('a call made during the notification reaches every subscriber once', () => {
  const act = action((n: number) => n, 'act')
  const first: number[] = []
  act.subscribe((n) => {
    first.push(n)
    if (n === 1) act(3)
  })
  const second = subscribe(act)

  act(1)
  act(2)
  notify()

  expect(first).toEqual([1, 2, 3])
  expect(second.mock.calls).toEqual([
    [1, [1]],
    [2, [2]],
    [3, [3]],
  ])
})

test('a failed call is not delivered and does not repeat other calls', () => {
  const act = action((n: number) => {
    if (n === 2) throw new Error('fail')
    return n
  }, 'act')
  const sub = subscribe(act)

  act(1)
  expect(() => act(2)).toThrow('fail')
  act(3)
  notify()

  expect(sub.mock.calls).toEqual([
    [1, [1]],
    [3, [3]],
  ])
})

test('a throwing callback does not cancel the next calls', () => {
  const act = action((n: number) => n, 'act')
  const seen: number[] = []
  act.subscribe((n) => {
    seen.push(n)
    if (n === 1) throw new Error('callback')
  })
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {})

  try {
    act(1)
    act(2)
    notify()
    expect(consoleError).toHaveBeenCalledTimes(1)
  } finally {
    consoleError.mockRestore()
    consoleLog.mockRestore()
  }

  expect(seen).toEqual([1, 2])
})

test('calls of one batch are delivered without a computation between them', () => {
  const from = atom(0, 'from')
  const to = atom(1, 'to')
  const edit = action((target: typeof from, value: number) => {
    return { target, value }
  }, 'edit')
  const ranges: string[] = []
  computed(() => {
    ranges.push(`${from()}-${to()}`)
  }, 'range').subscribe()
  edit.subscribe(({ target, value }) => target.set(value))

  edit(from, 3)
  edit(to, 5)
  notify()

  expect(ranges).toEqual(['0-1', '3-5'])
})

test('a call made by an effect joins the batch that waits for delivery', () => {
  const act = action((n: number) => n, 'act')
  const value = atom(0, 'value')
  const trigger = atom(false, 'trigger')
  act.subscribe((n) => value.set(n))
  const seen: number[] = []
  computed(() => {
    seen.push(value())
  }, 'observer').subscribe()
  effect(() => {
    if (trigger()) act(2)
  })
  notify()

  act(1)
  trigger.set(true)
  notify()

  expect(seen).toEqual([0, 2])
})

test('a failed call does not move the waiting batch before an unsubscribe', () => {
  const act = action((n: number) => {
    if (n === 3) throw new Error('fail')
    return n
  }, 'act')
  const start = action(() => {}, 'start')
  const trigger = atom(false, 'trigger')
  start.subscribe(() => {
    expect(() => act(3)).toThrow('fail')
  })
  const removed = subscribe(act)
  trigger.subscribe((value) => {
    if (value) removed.unsubscribe()
  })
  effect(() => {
    if (trigger()) act(2)
  })
  notify()

  start()
  act(1)
  trigger.set(true)
  notify()

  expect(removed).not.toHaveBeenCalled()
})

test('a subscriber receives the call records that a middleware replaced', () => {
  const act = action((value: string) => value, 'act').extend(
    withMiddleware(() => (next, value) => {
      const calls = next(value)
      const last = calls.length - 1
      return calls.map((call, i) =>
        i === last ? call : { ...call, payload: 'hidden' },
      )
    }),
  )
  const trigger = atom(false, 'trigger')
  const seen: string[] = []
  act.subscribe((payload) => seen.push(payload))
  effect(() => {
    if (trigger()) act('new')
  })
  notify()

  act('old')
  trigger.set(true)
  notify()

  expect(seen).toEqual(['hidden', 'new'])
})

test('a call made by a callback does not change the context of the next calls', () => {
  const source = variable<string>('source')
  const act = action((n: number) => n, 'act')
  const nested = action(() => {
    source.set('nested')
    act(3)
  }, 'nested')
  const seen: Array<[number, undefined | string]> = []
  act.subscribe((n) => {
    if (n === 1) nested()
    seen.push([n, source.get()])
  })

  act(1)
  act(2)
  notify()

  expect(seen).toEqual([
    [1, undefined],
    [2, undefined],
    [3, 'nested'],
  ])
})

test('a call made by a callback waits for the calls of other actions', () => {
  const first = action((n: number) => n, 'first')
  const second = action(() => {}, 'second')
  const log: Array<number | string> = []
  first.subscribe((n) => {
    log.push(n)
    if (n === 1) {
      second()
      first(3)
    }
  })
  second.subscribe(() => log.push('second'))

  first(1)
  first(2)
  notify()

  expect(log).toEqual([1, 2, 'second', 3])
})

test('a throwing callback does not repeat a call in the next batch', () => {
  const act = action((n: number) => n, 'act').extend(
    withMiddleware(() => (next, n) => {
      if (n === 1) next(0)
      return next(n)
    }),
  )
  const seen: number[] = []
  act.subscribe((n) => {
    seen.push(n)
    if (n < 2) throw new Error('callback')
  })
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
  const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {})

  try {
    act(1)
    notify()
    act(2)
    notify()
    expect(consoleError).toHaveBeenCalledTimes(1)
  } finally {
    consoleError.mockRestore()
    consoleLog.mockRestore()
  }

  expect(seen).toEqual([0, 2])
})

test('a new subscriber does not receive the calls before it', () => {
  const act = action((n: number) => n, 'act')
  const removed = subscribe(act)

  act(1)
  removed.unsubscribe()
  const sub = subscribe(act)
  act(2)
  notify()

  expect(removed).not.toHaveBeenCalled()
  expect(sub.mock.calls).toEqual([[2, [2]]])
})

test('a subscriber added by an abort handler receives the next calls', () => {
  const seen: number[] = []
  const load: Action<[number], number> = action((n: number) => {
    if (n === 1) {
      abortVar.subscribe(() => {
        load.subscribe((payload) => seen.push(payload))
        load(3)
      })
    }
    return n
  }, 'load').extend(withAbort())

  load(1)
  notify()
  load(2)
  notify()

  expect(seen).toEqual([3, 2])
})

test('a subscriber does not keep a delivered payload', async () => {
  setFlagsFromString('--expose-gc')
  const gc: () => void = runInNewContext('gc')
  const act = action((payload: object) => payload, 'act')
  const call = () => {
    const payload = {}
    act(payload)
    return new WeakRef(payload)
  }

  const unsubscribeEarly = act.subscribe(() => {})
  const ref = call()
  // this subscriber has a call in the history from the start
  const unsubscribeLate = act.subscribe(() => {})
  notify()

  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve))
    gc()
  }
  const retained = ref.deref()

  // the subscriptions must be alive during the check
  unsubscribeEarly()
  unsubscribeLate()
  expect(retained).toBe(undefined)
})

test('unsubscribe in a callback cancels the rest of the batch', () => {
  const act = action((n: number) => n, 'act')
  const live = subscribe(act)
  const seen: number[] = []
  const unsubscribe = act.subscribe((n) => {
    seen.push(n)
    unsubscribe()
  })

  act(1)
  act(2)
  notify()

  expect(seen).toEqual([1])
  expect(live).toHaveBeenCalledTimes(2)
})

test('subscribe', () => {
  const sub = subscribe(catalog.page.go)
  expect(sub).toHaveBeenCalledTimes(0)

  catalog.page.go()
  notify()
  expect(sub).toHaveBeenCalledTimes(1)
  expect(sub).toHaveBeenCalledWith(0, [])

  catalog.page.go(1)
  notify()
  expect(sub).toHaveBeenCalledTimes(2)
  expect(sub).toHaveBeenCalledWith(1, [1])
})

action(() => 123).extend(
  withMiddleware(
    () =>
      (next, ...params) =>
        next(...params),
  ),
)

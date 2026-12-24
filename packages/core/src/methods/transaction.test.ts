import { describe, expect, test } from 'test'

import { withAsync } from '../async'
import {
  _read,
  action,
  atom,
  context,
  notify,
  withMiddleware,
  withTap,
} from '../core'
import { withChangeHook } from '../extensions'
import { noop, sleep } from '../utils'
import { isCausedBy, wrap } from '.'
import { reatomTransaction, withRollback, withTransaction } from './transaction'

test('optimistic update with automatic rollback', async () => {
  const like = atom(false, 'like')
    .extend(withRollback())
    .extend((target) => ({
      toggle: action(async () => {
        target.set((state) => !state)
        await wrap(sleep())
        throw new Error('test')
      }, `${target.name}.toggle`).extend(withTransaction()),
    }))

  expect(like()).toBe(false)
  like.toggle()
  expect(like()).toBe(true)

  await wrap(sleep(10))
  expect(like()).toBe(false)
})

test('manual rollback with multiple atoms and outdated rollback', () => {
  const name = atom('', 'name').extend(withRollback())
  const email = atom('', 'email').extend(withRollback())
  const age = atom(0, 'age').extend(withRollback())

  const updateProfile = action(
    (data: { name: string; email: string; age: number }) => {
      name.set(data.name)
      email.set(data.email)
      age.set(data.age)
    },
    'updateProfile',
  ).extend(withTransaction())

  expect(name()).toBe('')
  expect(email()).toBe('')
  expect(age()).toBe(0)

  updateProfile({ name: 'Alice', email: 'alice@example.com', age: 30 })
  expect(name()).toBe('Alice')
  expect(email()).toBe('alice@example.com')
  expect(age()).toBe(30)

  // make one of the rollback outdated
  age.set(31)
  updateProfile.rollback()
  expect(name()).toBe('')
  expect(email()).toBe('')
  expect(age()).toBe(31)
})

test('rollback executes in reverse order (LIFO)', () => {
  const executionOrder: any[] = []

  const first = atom(1, 'first').extend(
    withRollback(),
    withChangeHook(() => executionOrder.push(1)),
  )
  const second = atom(2, 'second').extend(
    withRollback(),
    withChangeHook(() => executionOrder.push(2)),
  )
  const third = atom(3, 'third').extend(
    withRollback(),
    withChangeHook(() => executionOrder.push(3)),
  )

  const updateAll = action(() => {
    first.set(10)
    second.set(20)
    third.set(30)
  }, 'updateAll').extend(withTransaction())

  updateAll()
  notify()
  executionOrder.push('rollback')
  updateAll.rollback()

  expect(first()).toBe(1)
  expect(second()).toBe(2)
  expect(third()).toBe(3)
  notify()
  expect(executionOrder).toEqual([1, 2, 3, 'rollback', 3, 2, 1])
})

test('custom onRollback callback transforms state during rollback', () => {
  const list = atom<string[]>([], 'list').extend(
    withRollback({
      onRollback: ({ beforeState, transactionState, currentState }) => {
        const addedItems = transactionState.filter(
          (item) => !beforeState.includes(item),
        )
        return currentState.filter((item) => !addedItems.includes(item))
      },
    }),
  )

  const addItem = action((item: string) => {
    list.set((items) => [...items, item])
  }, 'addItem').extend(withTransaction())

  list.set(['initial'])
  expect(list()).toEqual(['initial'])

  addItem('optimistic')
  expect(list()).toEqual(['initial', 'optimistic'])

  list.set((items) => [...items, 'concurrent'])
  expect(list()).toEqual(['initial', 'optimistic', 'concurrent'])

  addItem.rollback()
  expect(list()).toEqual(['initial', 'concurrent'])
})

test('synchronous error triggers rollback', () => {
  const state = atom('initial', 'state').extend(withRollback())

  const failingAction = action(() => {
    state.set('changed')
    throw new Error('Sync error')
  }, 'failingAction').extend(withTransaction())

  expect(state()).toBe('initial')

  expect(() => failingAction()).toThrow('Sync error')

  expect(state()).toBe('initial')
})

test('each action call has its own rollback scope', () => {
  const counter = atom(0, 'counter').extend(withRollback())

  const increment = action(() => {
    counter.set((n) => n + 1)
  }, 'increment').extend(withTransaction())

  increment()
  expect(counter()).toBe(1)

  increment()
  expect(counter()).toBe(2)

  increment()
  expect(counter()).toBe(3)

  increment.rollback()
  expect(counter()).toBe(2)
})

test('nested transactions rollback through action cause chain', () => {
  const parentState = atom(0, 'parentState').extend(withRollback())
  const childState = atom(0, 'childState').extend(withRollback())

  const child = action(() => {
    childState.set(2)
  }, 'child').extend(withTransaction())

  const parent = action(() => {
    parentState.set(1)
    child()
  }, 'parent').extend(withTransaction())

  parent()
  expect(parentState()).toBe(1)
  expect(childState()).toBe(2)

  parent.rollback()
  expect(parentState()).toBe(0)
  expect(childState()).toBe(0)
})

test('rollback scope should not leak', async () => {
  const doSome = action(async () => {
    await wrap(sleep())
    throw new Error('test')
  }, 'doSome').extend(withTransaction())

  const counter = atom(0, 'counter').extend(
    withRollback(),
    // hook should preserve the cause, but not leak the rollback
    withChangeHook(doSome),
  )

  counter.set((s) => s + 1)
  expect(counter()).toBe(1)

  await wrap(sleep(10))
  expect(counter()).toBe(1)
  expect(_read(doSome)!.run(() => isCausedBy(counter))).toBe(true)
})

test('shouldRollback filters which errors trigger rollback', () => {
  const counter = atom(0, 'counter').extend(withRollback())

  class ValidationError extends Error {}
  class NetworkError extends Error {}

  const actionWithFilter = action((shouldThrow: 'validation' | 'network') => {
    counter.set((n) => n + 1)
    if (shouldThrow === 'validation') throw new ValidationError()
    if (shouldThrow === 'network') throw new NetworkError()
  }, 'actionWithFilter').extend(
    withTransaction({
      shouldRollback: (error) => error instanceof ValidationError,
    }),
  )

  expect(counter()).toBe(0)

  expect(() => actionWithFilter('validation')).toThrow(ValidationError)
  expect(counter()).toBe(0)

  expect(() => actionWithFilter('network')).toThrow(NetworkError)
  expect(counter()).toBe(1)
})

test('stop clears rollback list without executing', () => {
  const counter = atom(0, 'counter').extend(withRollback())

  const increment = action(() => {
    counter.set((n) => n + 1)
  }, 'increment').extend(withTransaction())

  expect(counter()).toBe(0)

  increment()
  expect(counter()).toBe(1)

  increment.stop()
  increment.rollback()
  expect(counter()).toBe(1)
})

test('rollback survives an action invoked through a subscriber-created wrap', async () => {
  const like = atom(true, 'like').extend(withRollback())
  const toggle = action(async () => {
    like.set((state) => !state)
    await wrap(sleep())
    throw new Error('test')
  }, 'like.toggle').extend(withTransaction())

  // ≈ UI bindings (reatom-react): every state change re-renders, and the render re-creates
  // the click handler via `wrap` INSIDE the subscription callback. Since subscribers run in
  // the atom's live frame, the handler binds to it — so once a rollback becomes the atom's
  // last writer, the next call's writes all satisfy `isCausedBy(transactionVar.rollback)`
  // and withRollback silently skips registering their undos: the queue stays empty and the
  // transaction has nothing to roll back. (The state the click left behind then makes the
  // NEXT call clean again — in the UI this reads as rollback working every other click.)
  let handler!: () => Promise<void>
  const unsubscribe = like.subscribe(() => {
    handler = async () => {
      try {
        await wrap(toggle())
      } catch {
        // the rollback is expected to have restored the state
      }
    }
  })

  await wrap(handler()) // 1st failing toggle → optimistic flip is rolled back
  expect(like()).toBe(true)

  await wrap(handler()) // 2nd failing toggle — must roll back the same way
  expect(like()).toBe(true)

  unsubscribe()
})

test('a repeated rollback() must be a no-op, not an un-rollback', () => {
  const counter = atom(0, 'counter').extend(withRollback())
  const increment = action(() => {
    counter.set((n) => n + 1)
  }, 'increment').extend(withTransaction())

  increment()
  expect(counter()).toBe(1)

  increment.rollback()
  expect(counter()).toBe(0)

  // Without the flush guard in withRollback, the rollback's own write would
  // re-register an "undo of the undo" into the same (already drained) queue —
  // and a repeated rollback() would re-apply the optimistic state.
  increment.rollback()
  expect(counter()).toBe(0)
})

test('stop() inside a call commits that call, not a later one in flight', async () => {
  const draftA = atom('visible', 'draftA').extend(withRollback())
  const draftB = atom('visible', 'draftB').extend(withRollback())

  const hideDraft = action(
    async (draft: typeof draftA, ms: number, shouldFail: boolean) => {
      draft.set('hidden') // optimistic
      await wrap(sleep(ms))
      if (shouldFail) throw new Error('delete failed')
      hideDraft.stop() // success, as in the `withTransaction` docs
    },
    'hideDraft',
  ).extend(withAsync(), withTransaction())

  const first = hideDraft(draftA, 10, false)
  const second = hideDraft(draftB, 30, true) // now the latest call
  await wrap(first) // its stop() must not commit `second`
  await wrap(second.catch(() => {}))

  expect(draftA()).toBe('hidden')
  expect(draftB()).toBe('visible')
})

test('a write in another context does not block rollback', () => {
  const value = atom(0, 'value').extend(withRollback())
  const save = action(() => value.set(1), 'save').extend(withTransaction())
  const other = context.start()

  save()
  other.run(() => value.set(2))
  save.rollback()

  expect([value(), other.run(value)]).toEqual([0, 2])
})

test('rollback after await belongs to the calling transaction', async () => {
  const first = atom(0, 'first').extend(withRollback())
  const second = atom(0, 'second').extend(withRollback())
  const pending = Promise.withResolvers<void>()
  const undo = action(() => save.rollback(), 'undo')
  const save = action(async (target: typeof first, request: Promise<void>) => {
    target.set(1)
    await wrap(request)
    if (target === first) undo()
  }, 'save').extend(withTransaction())

  const one = save(first, Promise.resolve())
  const two = save(second, pending.promise)
  await wrap(one)
  expect([first(), second()]).toEqual([0, 1])

  save.rollback()
  expect([first(), second()]).toEqual([0, 0])
  pending.resolve()
  await wrap(two)
})

test('an external stop commits only the latest call in its own context', () => {
  const first = atom(0, 'first').extend(withRollback())
  const second = atom(0, 'second').extend(withRollback())
  const other = context.start()
  const save = action((target: typeof first): (() => void) => {
    target.set(1)
    return wrap(() => save.rollback())
  }, 'save').extend(withTransaction())

  const undoFirst = save(first)
  save(second)
  other.run(() => save(second))
  save.stop()
  undoFirst()
  save.rollback()
  expect([first(), second(), other.run(second)]).toEqual([0, 1, 1])
  other.run(() => save.rollback())
  expect([first(), second(), other.run(second)]).toEqual([0, 1, 0])
})

test('a subscriber-created external handler rolls back the latest call', () => {
  const first = atom(0, 'first').extend(withRollback())
  const second = atom(0, 'second').extend(withRollback())
  const save = action((target: typeof first) => target.set(1), 'save').extend(
    withTransaction(),
  )
  let undo: () => void
  const off = first.subscribe(() => {
    undo = wrap(() => save.rollback())
  })
  save(first)
  notify()
  save(second)
  undo!()
  expect([first(), second()]).toEqual([1, 0])
  off()
})

test('rollback works in an action that calls itself from its middleware', () => {
  const value = atom(0, 'value').extend(withRollback())
  const save = action(() => value.set(1), 'save').extend(withTransaction())
  let isLoggedIn = false
  const undo = action(() => save.rollback(), 'undo').extend(
    withMiddleware(() => (next) => {
      if (isLoggedIn) return next()
      isLoggedIn = true
      undo()
      return next()
    }),
  )

  save()
  undo()
  expect(value()).toBe(0)
})

describe('overlapping optimistic writes that fail', () => {
  const setup = () => {
    const title = atom('saved', 'title').extend(withRollback())
    const requests: Record<string, (isSaved: boolean) => Promise<void>> = {}
    const save = action(async (value: string) => {
      title.set(value)
      const isSaved = await wrap(
        new Promise<boolean>((resolve) => {
          requests[value] = async (isSaved) => {
            resolve(isSaved)
            await wrap(sleep())
          }
        }),
      )
      if (!isSaved) throw new Error('offline')
    }, 'save').extend(withAsync(), withTransaction())
    const start = (value: string) => void save(value).catch(noop)
    return { title, requests, start }
  }

  test.each([
    ['a', 'b', 'c'],
    ['a', 'c', 'b'],
    ['b', 'a', 'c'],
    ['b', 'c', 'a'],
    ['c', 'a', 'b'],
    ['c', 'b', 'a'],
  ])('restore the saved value in the order %s %s %s', async (...order) => {
    const { title, requests, start } = setup()
    for (const value of ['a', 'b', 'c']) start(value)
    expect(title()).toBe('c')
    for (const value of order) await wrap(requests[value]!(false))
    expect(title()).toBe('saved')
  })

  test('keep the write of the request that succeeds', async () => {
    const { title, requests, start } = setup()
    for (const value of ['a', 'b', 'c']) start(value)
    await wrap(requests.a!(false))
    await wrap(requests.b!(true))
    await wrap(requests.c!(false))
    expect(title()).toBe('b')
  })

  test('a write after a failed one does not restore the first one', async () => {
    const { title, requests, start } = setup()
    start('a')
    start('b')
    await wrap(requests.b!(false))
    expect(title()).toBe('a')
    start('c')
    await wrap(requests.a!(false))
    expect(title()).toBe('c')
    await wrap(requests.c!(false))
    expect(title()).toBe('saved')
  })

  test('restore a value that came from outside in between', async () => {
    const { title, requests, start } = setup()
    start('a')
    title.set('from the server')
    start('b')
    await wrap(requests.a!(false))
    await wrap(requests.b!(false))
    expect(title()).toBe('from the server')
  })

  test('keep the last save when an older one had the same value', async () => {
    const enabled = atom(false, 'enabled').extend(withRollback())
    const answers: Array<(isSaved: boolean) => void> = []
    const toggle = action(async () => {
      enabled.set((state) => !state)
      const isSaved = await wrap(
        new Promise<boolean>((resolve) => answers.push(resolve)),
      )
      if (!isSaved) throw new Error('offline')
    }, 'toggle').extend(withAsync(), withTransaction())
    for (let i = 0; i < 3; i++) toggle().catch(noop)
    expect(enabled()).toBe(true)
    for (const [i, isSaved] of [
      [2, true],
      [0, false],
      [1, false],
    ] as const) {
      answers[i]!(isSaved)
      await wrap(sleep())
    }
    expect(enabled()).toBe(true)
  })

  test('a value from the server that equals a failed one', async () => {
    const { title, requests, start } = setup()
    start('a')
    title.set('x')
    title.set('a')
    start('b')
    await wrap(requests.a!(false))
    await wrap(requests.b!(false))
    expect(title()).toBe('a')
  })

  test('a custom strategy gets the states of its own write', async () => {
    const calls: Array<[number, number, number]> = []
    const count = atom(0, 'count').extend(
      withRollback({
        onRollback: ({ beforeState, transactionState, currentState }) => {
          calls.push([beforeState, transactionState, currentState])
          return currentState - (transactionState - beforeState)
        },
      }),
    )
    const answers: Array<() => void> = []
    const add = action(async (value: number) => {
      count.set((state) => state + value)
      await wrap(new Promise<void>((resolve) => answers.push(resolve)))
      throw new Error('offline')
    }, 'add').extend(withAsync(), withTransaction())
    add(1).catch(noop)
    add(2).catch(noop)
    for (const answer of answers) {
      answer()
      await wrap(sleep())
    }
    expect(calls).toEqual([
      [0, 1, 3],
      [1, 3, 2],
    ])
    expect(count()).toBe(0)
  })

  test('two transaction scopes on one atom', () => {
    const [first, second] = [
      reatomTransaction({ name: 'first' }),
      reatomTransaction({ name: 'second' }),
    ]
    const count = atom(0, 'count').extend(
      first.withRollback(),
      second.withRollback(),
    )
    const one = action(() => count.set(1), 'one').extend(
      first.withTransaction(),
    )
    const two = action(() => count.set(2), 'two').extend(
      second.withTransaction(),
    )
    one()
    two()
    two.rollback()
    expect(count()).toBe(1)
    one.rollback()
    expect(count()).toBe(0)

    one()
    two()
    one.rollback()
    expect(count()).toBe(2)
    two.rollback()
    expect(count()).toBe(0)
  })

  test('a custom strategy of one scope does not stop the default one', () => {
    const [first, second] = [
      reatomTransaction({ name: 'first' }),
      reatomTransaction({ name: 'second' }),
    ]
    const count = atom(0, 'count').extend(
      first.withRollback({ onRollback: ({ currentState }) => currentState }),
      second.withRollback(),
    )
    const one = action(() => count.set(1), 'one').extend(
      first.withTransaction(),
    )
    const two = action(() => count.set(2), 'two').extend(
      second.withTransaction(),
    )
    one()
    two()
    one.rollback()
    expect(count()).toBe(2)
    two.rollback()
    expect(count()).toBe(1)
  })

  test('a custom strategy of one scope restores the write of another', () => {
    const [first, second] = [
      reatomTransaction({ name: 'first' }),
      reatomTransaction({ name: 'second' }),
    ]
    const count = atom(0, 'count').extend(
      first.withRollback(),
      second.withRollback({ onRollback: ({ beforeState }) => beforeState }),
    )
    const one = action(() => count.set(1), 'one').extend(
      first.withTransaction(),
    )
    const two = action(() => count.set(2), 'two').extend(
      second.withTransaction(),
    )
    one()
    two()
    two.rollback()
    expect(count()).toBe(1)
    one.rollback()
    expect(count()).toBe(0)
  })

  test('a rollback that throws does not stop the next one', () => {
    let isBroken = false
    const count = atom(0, 'count').extend(
      withRollback(),
      withTap(() => {
        if (!isBroken) return
        isBroken = false
        throw new Error('tap')
      }),
    )
    const one = action(() => count.set(1), 'one').extend(withTransaction())
    const two = action(() => count.set(2), 'two').extend(withTransaction())
    one()
    two()
    isBroken = true
    expect(() => two.rollback()).toThrow('tap')
    one.rollback()
    expect(count()).toBe(0)
  })

  test('do not mix two contexts', async () => {
    const { title, requests, start } = setup()
    const [first, second] = [context.start(), context.start()]
    first.run(() => start('a'))
    second.run(() => start('b'))
    await wrap(requests.a!(false))
    expect(second.run(title)).toBe('b')
    await wrap(requests.b!(false))
    expect(first.run(title)).toBe('saved')
    expect(second.run(title)).toBe('saved')
  })
})

test('a failed later call restores the saved value after an own rollback', async () => {
  const value = atom('saved', 'value').extend(withRollback())
  const save = action(
    async (next: string, request: Promise<void>, shouldRollback: boolean) => {
      value.set(next)
      await wrap(request)
      if (shouldRollback) save.rollback()
      throw new Error('fail')
    },
    'save',
  ).extend(withTransaction())
  const first = Promise.withResolvers<void>()
  const second = Promise.withResolvers<void>()

  const one = save('one', first.promise, true).catch(noop)
  const two = save('two', second.promise, false).catch(noop)
  expect(value()).toBe('two')

  first.resolve()
  await wrap(one)
  expect(value()).toBe('two')

  second.resolve()
  await wrap(two)
  expect(value()).toBe('saved')
})

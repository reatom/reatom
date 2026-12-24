import {
  action,
  atom,
  context,
  withCallHook,
  withChangeHook,
  wrap,
} from '@reatom/core'
import * as devalue from 'devalue'
import { describe, expect, test, vi } from 'vitest'

import {
  connect,
  connectTab,
  receive,
  recorded,
  Refusal,
  type ServerRecord,
  share,
  type SyncRequest,
  uid,
} from './index.ts'
import { browser } from './schedules.ts'

type Todo = { id: string; text: string; day: string; done?: boolean }

const setup = (options: { check?: boolean; codec?: typeof devalue } = {}) => {
  const todos = atom<Todo[]>([], 'todos')
  const focus = atom('', 'focus')
  const hook = vi.fn()
  todos.extend(withChangeHook(hook))
  const add = action((text: string) => {
    const id = uid('todo')
    const day = recorded('today', () => today)
    todos.set((list) => [...list, { id, text, day }])
    focus.set(id)
    return id
  }, 'add')
  const edit = action((id: string, patch: Partial<Todo>) => {
    if (!todos().some((todo) => todo.id === id)) throw new Refusal('It is gone')
    todos.set((list) =>
      list.map((todo) => (todo.id === id ? { ...todo, ...patch } : todo)),
    )
  }, 'edit')
  const remove = action((id: string) => {
    todos.set((list) => list.filter((todo) => todo.id !== id))
  }, 'remove')
  const addTwo = action((a: string, b: string) => [add(a), add(b)], 'addTwo')
  const shared = share(
    { atoms: { todos }, actions: { add, edit, remove, addTwo }, ...options },
    'todos',
  )
  const told = vi.fn()
  shared.refused.extend(
    withCallHook((_, [{ name, reason }]) => told(name, reason)),
  )

  let record: ServerRecord | null = null
  let requests: SyncRequest[] = []
  const network = { online: true, loseAnswer: false, failAfterFork: false }
  const open = () => {
    const frame = context.start()
    const sync = frame.run(() =>
      connect(shared, async (request) => {
        if (!network.online) throw new Error('offline')
        requests.push(request)
        const was = today
        today = 'the server day'
        const result = receive(shared, record, request)
        today = was
        record = result.record
        if (network.loseAnswer) throw new Error('lost')
        return result.answer
      }),
    )
    return { run: <T>(cb: () => T) => frame.run(cb), sync }
  }
  const server = () =>
    (options.codec ?? JSON).parse(record!.state).todos as Todo[]
  return {
    todos,
    focus,
    hook,
    told,
    add,
    edit,
    remove,
    addTwo,
    shared,
    network,
    open,
    server,
    requests,
    restore: (older: ServerRecord) => (record = older),
    record: () => record!,
  }
}

let today = 'the device day'
const settled = () => new Promise((resolve) => setTimeout(resolve))

test('a call runs at once, returns its result and reaches the other client', async () => {
  const t = setup()
  const [ann, bob] = [t.open(), t.open()]
  const id = ann.run(() => t.add('milk'))
  expect(ann.run(t.todos)).toEqual([
    { id, text: 'milk', day: 'the device day' },
  ])
  await settled()
  await bob.run(() => bob.sync())
  expect(bob.run(t.todos)).toEqual(ann.run(t.todos))
  expect(t.server()).toEqual(ann.run(t.todos))
  // Focus is not shared: it stays with the person who added.
  expect(ann.run(t.focus)).toBe(id)
  expect(bob.run(t.focus)).toBe('')
})

test('a nested shared action is a part of one command', async () => {
  const t = setup()
  const ann = t.open()
  const ids = ann.run(() => t.addTwo('a', 'b'))
  expect(ann.run(t.shared.journal).pending).toHaveLength(1)
  await settled()
  expect(t.server().map((todo) => todo.id)).toEqual(ids)
})

test('the answer has no state when the client already knows it', async () => {
  const t = setup()
  const ann = t.open()
  await settled()
  const spy = vi.fn()
  ann.run(() => t.todos.subscribe(spy))
  ann.run(() => t.add('milk'))
  await settled()
  // The first value and the edit, nothing after the answer.
  expect(spy).toHaveBeenCalledTimes(2)
  expect(ann.run(t.shared.journal)).toMatchObject({ pending: [], revision: 1 })
})

test('edits made offline wait, survive a restart and run on the newer state', async () => {
  const t = setup()
  const [ann, bob] = [t.open(), t.open()]
  await settled()
  t.network.online = false
  const id = ann.run(() => t.add('milk'))
  ann.run(() => t.edit(id, { done: true }))
  await settled()
  expect(ann.run(() => ann.sync.error())?.message).toBe('offline')

  t.network.online = true
  bob.run(() => t.add('bread'))
  await settled()

  const saved = JSON.stringify(ann.run(t.shared.journal))
  const frame = context.start()
  frame.run(() => t.shared.journal.set(JSON.parse(saved)))
  frame.run(() =>
    connect(t.shared, async () => {
      throw new Error('offline')
    }),
  )
  expect(frame.run(t.todos)).toEqual(ann.run(t.todos))

  await ann.run(() => ann.sync())
  expect(ann.run(t.todos).map((todo) => todo.text)).toEqual(['bread', 'milk'])
  expect(t.server()).toEqual(ann.run(t.todos))
})

describe('a refused command', () => {
  test('is dropped alone, and the ones around it stay', async () => {
    const t = setup()
    const [ann, bob] = [t.open(), t.open()]
    const id = ann.run(() => t.add('milk'))
    await settled()
    await bob.run(() => bob.sync())
    t.network.online = false
    bob.run(() => {
      t.add('before')
      t.edit(id, { done: true })
      t.add('after')
    })
    await settled()
    t.network.online = true
    ann.run(() => t.remove(id))
    await settled()
    await bob.run(() => bob.sync())
    await settled()
    expect(bob.run(t.todos).map((todo) => todo.text)).toEqual([
      'before',
      'after',
    ])
    expect(t.server()).toEqual(bob.run(t.todos))
    expect(t.told.mock.calls).toEqual([['edit', 'It is gone']])
  })

  test('is told again when the answer was lost, and only once', async () => {
    const t = setup()
    const [ann, bob] = [t.open(), t.open()]
    const id = ann.run(() => t.add('milk'))
    await settled()
    await bob.run(() => bob.sync())
    ann.run(() => t.remove(id))
    await settled()
    t.network.loseAnswer = true
    bob.run(() => t.edit(id, { done: true }))
    await settled()
    expect(t.told).not.toHaveBeenCalled()
    t.network.loseAnswer = false
    await bob.run(() => bob.sync())
    await bob.run(() => bob.sync())
    bob.run(() => t.add('bread'))
    await settled()
    expect(t.told).toHaveBeenCalledTimes(1)
    expect(bob.run(t.shared.journal).pending).toEqual([])
  })

  test('on this device leaves no trace and is not sent', () => {
    const t = setup()
    const ann = t.open()
    expect(() => ann.run(() => t.edit('nothing', {}))).toThrow('It is gone')
    expect(ann.run(t.shared.journal).pending).toEqual([])
  })

  test('by a rule of the server hides unexpected errors', () => {
    const t = setup()
    const onError = vi.fn()
    const request = (name: string): SyncRequest => ({
      client: 'c',
      after: null,
      commands: [{ id: '1', name, params: '["x",null]', inputs: {} }],
      revision: 0,
      digest: '',
    })
    const refuse = receive(t.shared, null, request('add'), {
      allow: () => {
        throw new Refusal('Read only')
      },
      onError,
    })
    expect(refuse.answer).toMatchObject({ refused: [{ reason: 'Read only' }] })
    expect(onError).not.toHaveBeenCalled()
    const crash = receive(t.shared, null, request('edit'), {
      allow: () => {
        throw new Error('secret path')
      },
      onError,
    })
    expect(crash.answer).toMatchObject({ refused: [{ reason: 'Failed' }] })
    expect(onError).toHaveBeenCalledTimes(1)
  })
})

test('a lost answer does not run a command twice', async () => {
  const t = setup()
  const ann = t.open()
  await settled()
  t.network.loseAnswer = true
  ann.run(() => t.add('milk'))
  await settled()
  t.network.loseAnswer = false
  ann.run(() => t.add('bread'))
  await settled()
  expect(t.server().map((todo) => todo.text)).toEqual(['milk', 'bread'])
})

describe('one journal in two running clients', () => {
  test('goes on in a chain of its own, and nothing is lost', async () => {
    const t = setup()
    const ann = t.open()
    ann.run(() => t.add('milk'))
    await settled()
    const saved = ann.run(t.shared.journal)
    const copy = t.open()
    await settled()
    copy.run(() => t.shared.journal.set(saved))
    ann.run(() => t.add('bread'))
    await settled()
    copy.run(() => t.add('eggs'))
    await settled()
    expect(t.server().map((todo) => todo.text)).toEqual([
      'milk',
      'bread',
      'eggs',
    ])
    expect(copy.run(t.todos)).toEqual(t.server())
    expect(t.told).not.toHaveBeenCalled()
  })

  test('goes on by itself when nothing waits', async () => {
    const t = setup()
    const ann = t.open()
    ann.run(() => t.add('milk'))
    await settled()
    const saved = ann.run(t.shared.journal)
    ann.run(() => t.add('bread'))
    await settled()
    const copy = t.open()
    await settled()
    copy.run(() => t.shared.journal.set(saved))
    await copy.run(() => copy.sync())
    expect(copy.run(t.todos)).toEqual(ann.run(t.todos))
  })
})

test('a server with an older record is told apart: only what it may have run is in doubt', async () => {
  const t = setup()
  const ann = t.open()
  ann.run(() => t.add('milk'))
  await settled()
  const backup = t.record()
  ann.run(() => t.add('bread'))
  await settled()
  t.network.loseAnswer = true
  ann.run(() => t.add('eggs'))
  await settled()
  t.network.loseAnswer = false
  t.restore(backup)
  ann.run(() => t.add('salt'))
  await settled()
  expect(t.told.mock.calls).toEqual([['add', 'It may be saved or not']])
  expect(t.server().map((todo) => todo.text)).toEqual(['milk', 'salt'])
  expect(ann.run(t.todos)).toEqual(t.server())
  expect(ann.run(t.shared.journal).pending).toEqual([])
})

describe('an upgrade of the server', () => {
  const version = (actions: 'old' | 'new' | 'new with old names') => {
    const count = atom(10, 'count')
    const calls: [string, string, unknown][] = []
    const takeOut = action(({ amount }: { amount: number }) => {
      count.set((n) => n - amount)
    }, 'takeOut')
    // Before the upgrade it was the action itself, after it a translation.
    const take = action((amount: number) => takeOut({ amount }), 'take')
    const put = action(() => count.set((n) => n + 1), 'put')
    const shared = share({
      atoms: { count },
      actions:
        actions === 'old'
          ? { take, put }
          : actions === 'new'
            ? { takeOut, put }
            : { takeOut, take, put },
    })
    shared.refused.extend(
      withCallHook((_, [{ name, cause, params }]) => {
        calls.push([name, cause, params[0]])
      }),
    )
    return { count, take, put, shared, calls }
  }
  /** An old tab with edits meets the server `next`. */
  const meet = async (next: ReturnType<typeof version>, lost = false) => {
    const tab = version('old')
    const server = {
      version: tab,
      record: null as ServerRecord | null,
      lose: lost,
      online: lost,
    }
    const errors: string[] = []
    const frame = context.start()
    const sync = frame.run(() =>
      connect(tab.shared, async (request) => {
        if (!server.online) throw new Error('offline')
        const result = receive(server.version.shared, server.record, request, {
          onError: (error) => errors.push(`${error}`),
        })
        server.record = result.record
        if (server.lose) throw new Error('lost')
        return result.answer
      }),
    )
    frame.run(() => {
      tab.put()
      tab.take(3)
      tab.put()
    })
    await settled()
    Object.assign(server, { version: next, online: true, lose: false })
    await frame.run(() => sync())
    return {
      tab,
      errors,
      shown: frame.run(tab.count),
      saved: JSON.parse(server.record!.state).count,
      pending: frame.run(tab.shared.journal).pending.length,
    }
  }

  test('refuses the unknown action alone and says which one it was', async () => {
    const { tab, ...rest } = await meet(version('new'))
    expect(rest).toEqual({
      shown: 12,
      saved: 12,
      pending: 0,
      errors: ['Error: Unknown action "take"'],
    })
    expect(tab.calls).toEqual([['take', 'unknown', 3]])
  })

  test('runs an old name that is kept as an action', async () => {
    const { tab, ...rest } = await meet(version('new with old names'))
    expect(rest).toEqual({ shown: 9, saved: 9, pending: 0, errors: [] })
    expect(tab.calls).toEqual([])
  })

  test('does not refuse what ran before it, when only the answer was lost', async () => {
    const { tab, ...rest } = await meet(version('new'), true)
    expect(rest).toEqual({ shown: 9, saved: 9, pending: 0, errors: [] })
    expect(tab.calls).toEqual([])
  })

  test('one action can have two names', () => {
    const count = atom(0, 'count')
    const inc = action(() => count.set((n) => n + 1), 'inc')
    const shared = share({ atoms: { count }, actions: { inc, plus: inc } })
    context.start(() => {
      inc()
      expect(count()).toBe(1)
      expect(shared.journal().pending).toHaveLength(1)
    })
  })
})

describe('tabs of one person', () => {
  const setupTabs = () => {
    const t = setup()
    const device = browser()
    let forked = false
    const open = async (key = 'ann') => {
      const page = device.tab()
      let closed = false
      const frame = context.start()
      const connect = (name = key) =>
        frame.run(() =>
          connectTab(
            t.shared,
            async (request) => {
              if (closed) return new Promise<never>(() => {})
              if (!t.network.online) throw new Error('offline')
              if (forked) {
                forked = t.network.failAfterFork = false
                throw new Error('lost')
              }
              const result = receive(t.shared, t.record(), request)
              t.restore(result.record)
              if (result.answer.fork) forked = t.network.failAfterFork
              return result.answer
            },
            name,
            page,
          ),
        )
      const sync = await connect()
      return {
        connect,
        run: <T>(cb: () => T) => frame.run(cb),
        sync,
        close: () => {
          closed = true
          page.close()
        },
      }
    }
    const saved = () => t.server().map((todo) => todo.text)
    return { ...t, open, device, saved }
  }

  test('both edited offline: both edits arrive', async () => {
    const t = setupTabs()
    const [one, two] = [await t.open(), await t.open()]
    await settled()
    t.network.online = false
    one.run(() => t.add('milk'))
    two.run(() => t.add('bread'))
    await settled()
    t.network.online = true
    await one.run(() => one.sync())
    await two.run(() => two.sync())
    await one.run(() => one.sync())
    expect(t.saved()).toEqual(['milk', 'bread'])
    expect(one.run(t.todos)).toEqual(two.run(t.todos))
    expect(t.told).not.toHaveBeenCalled()
  })

  test('a tab that lives finishes what a closed one left', async () => {
    const t = setupTabs()
    const [one, two] = [await t.open(), await t.open()]
    await settled()
    t.network.online = false
    two.run(() => t.add('bread'))
    await settled()
    two.close()
    t.network.online = true
    await one.run(() => one.sync())
    await settled()
    expect(t.saved()).toEqual(['bread'])
    expect(t.device.journals()).toHaveLength(1)
  })

  test('it tells what the server refused of a closed one, in its own page', async () => {
    const t = setupTabs()
    const [one, two] = [await t.open(), await t.open()]
    const id = one.run(() => t.add('milk'))
    await settled()
    await two.run(() => two.sync())
    t.network.online = false
    two.run(() => t.edit(id, { done: true }))
    await settled()
    two.close()
    t.network.online = true
    const told = vi.fn()
    one.run(() => t.shared.refused.subscribe(told))
    told.mockClear()
    one.run(() => t.remove(id))
    await settled()
    await settled()
    expect(told).toHaveBeenCalledTimes(1)
    expect(told.mock.calls[0]![0]).toMatchObject({
      name: 'edit',
      cause: 'rule',
    })
  })

  test('an edit is kept before its call returns', async () => {
    const t = setupTabs()
    const one = await t.open()
    await settled()
    t.network.online = false
    one.run(() => t.add('milk'))
    one.close()
    expect(t.device.journals()[0]!.pending).toHaveLength(1)
  })

  test('stop hands the edits over, and later ones throw', async () => {
    const t = setupTabs()
    const one = await t.open()
    await settled()
    t.network.online = false
    one.run(() => t.add('milk'))
    one.sync.stop()
    expect(one.run(t.todos)).toEqual([])
    expect(() => one.run(() => t.add('bread'))).toThrow('stopped')
    t.network.online = true
    await t.open()
    await settled()
    expect(t.saved()).toEqual(['milk'])
  })

  test('an edit that cannot be kept throws and is undone', async () => {
    const t = setupTabs()
    const one = await t.open()
    await settled()
    t.device.full.is = true
    expect(() => one.run(() => t.add('milk'))).toThrow('storage is full')
    expect(one.run(t.todos)).toEqual([])
    expect(one.run(t.shared.journal).pending).toEqual([])
    t.device.full.is = false
    one.run(() => t.add('bread'))
    await settled()
    expect(t.saved()).toEqual(['bread'])
  })

  test('a tab that cannot start holds no journal', async () => {
    const t = setupTabs()
    const one = await t.open()
    await settled()
    t.network.online = false
    one.run(() => t.add('milk'))
    one.close()
    t.device.full.is = true
    await expect(t.open()).rejects.toThrow('storage is full')
    t.device.full.is = false
    t.network.online = true
    await t.open()
    await settled()
    expect(t.saved()).toEqual(['milk'])
  })

  test('a journal of another key is never touched', async () => {
    const t = setupTabs()
    const other = await t.open('ann:other')
    await settled()
    t.network.online = false
    other.run(() => t.add('secret'))
    other.close()
    t.network.online = true
    const ann = await t.open('ann')
    await ann.run(() => ann.sync())
    await settled()
    expect(t.saved()).toEqual([])
    expect(t.device.journals().some((it) => it.pending.length)).toBe(true)
  })

  test('a stopped tab neither finishes a journal nor removes it', async () => {
    const t = setupTabs()
    const [one, two] = [await t.open(), await t.open()]
    await settled()
    t.network.online = false
    two.run(() => t.add('bread'))
    two.close()
    t.network.online = true
    void one.run(() => one.sync())
    // The leftover's request is under way when the page stops.
    await Promise.resolve()
    one.sync.stop()
    await settled()
    expect(t.device.journals().flatMap((it) => it.pending)).toHaveLength(1)
    await t.open()
    await settled()
    expect(t.saved()).toEqual(['bread'])
  })

  test('a leftover whose chain is lost tells each edit once', async () => {
    const t = setupTabs()
    const [one, two] = [await t.open(), await t.open()]
    two.run(() => t.add('salt'))
    await settled()
    const id = two.run(t.todos)[0]!.id
    t.network.online = false
    two.run(() => t.edit(id, { text: 'A' }))
    await settled()
    two.run(() => t.edit(id, { text: 'B' }))
    two.close()
    // The server forgets everybody, and the new chain fails at first.
    t.restore({ revision: 0, state: t.record().state, clients: {} })
    t.network.failAfterFork = true
    t.network.online = true
    await one.run(() => one.sync())
    await settled()
    await one.run(() => one.sync())
    await settled()
    expect(t.told.mock.calls).toEqual([['edit', 'It may be saved or not']])
    expect(t.server()[0]!.text).toBe('B')
  })

  test('a start that failed can be repeated, and tells an edit once', async () => {
    const t = setupTabs()
    const [one, two] = [await t.open(), await t.open()]
    const id = one.run(() => t.add('milk'))
    await settled()
    await two.run(() => two.sync())
    t.network.online = false
    two.run(() => t.edit(id, { done: true }))
    two.close()
    one.sync.stop()
    t.device.full.is = true
    await expect(one.connect()).rejects.toThrow('storage is full')
    t.device.full.is = false
    // Somebody else removed the item meanwhile.
    t.restore({ ...t.record(), revision: 9, state: '{"todos":[]}' })
    t.network.online = true
    const sync = await one.connect()
    await settled()
    await one.run(() => sync())
    await settled()
    expect(t.told).toHaveBeenCalledTimes(1)
  })

  test('the next person in the same page sees nothing of the last one', async () => {
    const t = setupTabs()
    const page = await t.open('ann')
    page.run(() => t.add('secret'))
    await settled()
    page.sync.stop()
    t.network.online = false
    await page.connect('bob')
    expect(page.run(t.todos)).toEqual([])
  })

  test('a page connects once at a time', async () => {
    const t = setupTabs()
    const page = await t.open()
    await expect(page.connect()).rejects.toThrow('already connected')
    page.sync.stop()
    const both = await Promise.allSettled([page.connect(), page.connect()])
    expect(both.map(({ status }) => status)).toEqual(['fulfilled', 'rejected'])
  })

  test('without storage the page can go on with connect', async () => {
    const t = setupTabs()
    const page = await t.open()
    page.sync.stop()
    t.device.broken.is = true
    await expect(page.connect()).rejects.toThrow('no storage')
    expect(() => page.run(() => t.add('milk'))).not.toThrow()
  })

  test('the last tab was closed offline: the next one shows and sends its edit', async () => {
    const t = setupTabs()
    const one = await t.open()
    await settled()
    t.network.online = false
    one.run(() => t.add('milk'))
    await settled()
    one.close()
    const next = await t.open()
    expect(next.run(t.todos).map((todo) => todo.text)).toEqual(['milk'])
    t.network.online = true
    await next.run(() => next.sync())
    expect(t.saved()).toEqual(['milk'])
  })
})

test('hooks run for the shown state only, not in a replay', async () => {
  const t = setup()
  const [ann, bob] = [t.open(), t.open()]
  await settled()
  t.network.online = false
  ann.run(() => t.add('milk'))
  await settled()
  t.network.online = true
  bob.run(() => t.add('bread'))
  await settled()
  t.hook.mockClear()
  await ann.run(() => ann.sync())
  await settled()
  // The server and the client both ran `add` again. Ann's screen changed once.
  expect(t.hook).toHaveBeenCalledTimes(1)
})

test('a write outside a shared action throws and breaks nothing', async () => {
  const t = setup()
  const ann = t.open()
  ann.run(() => t.add('milk'))
  expect(() => ann.run(() => t.todos.set([]))).toThrow(
    'write it in a shared action',
  )
  expect(ann.run(t.todos)).toHaveLength(1)
})

test('an asynchronous action is rejected, also for its late writes', async () => {
  const list = atom<string[]>([], 'list')
  const late = vi.fn()
  const add = action(async (text: string) => {
    list.set((all) => [...all, text])
    await wrap(Promise.resolve())
    try {
      list.set((all) => [...all, 'late'])
    } catch (error) {
      late(error)
    }
  }, 'add')
  const shared = share({ atoms: { list }, actions: { add } })
  const frame = context.start()
  expect(() => frame.run(() => add('a'))).toThrow('must be synchronous')
  await settled()
  expect(late).toHaveBeenCalledTimes(1)
  expect(frame.run(list)).toEqual([])
  expect(frame.run(shared.journal).pending).toEqual([])
})

describe('check', () => {
  const bad = (read: () => unknown) => {
    const list = atom<unknown[]>([], 'list')
    const add = action(() => list.set((all) => [...all, read()]), 'add')
    share({ atoms: { list }, actions: { add }, check: true })
    return () =>
      context.start(() => {
        try {
          add()
        } finally {
          expect(list().length).toBeLessThan(2)
        }
      })
  }
  const local = atom('en', 'local')

  test.each([
    ['a random value', () => Math.random()],
    ['the clock', () => Date.now()],
    ['the date', () => new Date().getDate() + new Date().getFullYear() * 100],
  ])('finds %s', (_name, read) => {
    expect(bad(read)).toThrow('another result')
    expect(bad(() => recorded('it', read))).not.toThrow()
  })

  test('finds a local atom', () => {
    const run = (read: () => unknown) => {
      const list = atom<unknown[]>([], 'list')
      const add = action(() => list.set((all) => [...all, read()]), 'add')
      share({ atoms: { list }, actions: { add }, check: true })
      return context.start(() => {
        local.set('ru')
        add()
      })
    }
    expect(() => run(local)).toThrow('another result')
    expect(() => run(() => recorded('language', local))).not.toThrow()
  })

  test('leaves the clock as it was', () => {
    const Before = Date
    expect(bad(() => Date.now())).toThrow()
    expect(Date).toBe(Before)
  })
})

describe('arguments', () => {
  test('arrive in the action as they will arrive on the server', () => {
    const t = setup()
    const ann = t.open()
    const id = ann.run(() => t.add('milk'))
    ann.run(() => t.edit(id, { done: true }))
    // JSON drops the key, so the field stays here too, not only on the server.
    ann.run(() => t.edit(id, { done: undefined }))
    expect(ann.run(t.todos)[0]!.done).toBe(true)
    expect(() => ann.run(() => t.add(undefined as any))).toThrow('cannot carry')
    expect(() => ann.run(() => t.edit(id, (() => {}) as any))).toThrow(
      'cannot carry',
    )
  })

  test('can use another codec', async () => {
    const t = setup({ codec: devalue })
    const ann = t.open()
    const id = ann.run(() => t.add('milk'))
    ann.run(() => t.edit(id, { done: true }))
    ann.run(() => t.edit(id, { done: undefined }))
    await settled()
    expect(ann.run(t.todos)[0]).toHaveProperty('done', undefined)
    expect(t.server()[0]).toHaveProperty('done', undefined)
  })
})

test('the server rejects a malformed request, and stores nothing', () => {
  const t = setup()
  const request = (command: object): any => ({
    client: 'c',
    after: null,
    commands: [
      {
        id: '1',
        name: 'add',
        params: '["x"]',
        inputs: { today: '"day"' },
        ...command,
      },
    ],
    revision: 0,
    digest: '',
  })
  expect(receive(t.shared, null, request({})).record.revision).toBe(1)
  for (const command of [
    { name: 1 },
    { id: 1 },
    { params: [] },
    { inputs: null },
    { inputs: { today: 1 } },
  ]) {
    expect(() => receive(t.shared, null, request(command))).toThrow('Malformed')
  }
  // Not an action of the list, whatever the object inherits.
  expect(
    receive(t.shared, null, request({ name: 'constructor' })).answer,
  ).toMatchObject({ refused: [{ cause: 'unknown' }] })
})

describe('found in review', () => {
  const counter = () => {
    const count = atom(0, 'count')
    const inc = action(() => count.set((n) => n + 1), 'inc')
    const shared = share({ atoms: { count }, actions: { inc } })
    let record: ServerRecord | null = null
    const serve = (request: SyncRequest, options = {}) => {
      const result = receive(shared, record, request, options)
      record = result.record
      return result.answer
    }
    return {
      count,
      inc,
      shared,
      serve,
      server: () => JSON.parse(record!.state).count,
    }
  }

  test('a late answer to a stopped connection changes nothing', async () => {
    const t = counter()
    const frame = context.start()
    const late: (() => void)[] = []
    const first = frame.run(() =>
      connect(t.shared, (request) => {
        const answer = t.serve(request)
        return new Promise((resolve) => late.push(() => resolve(answer)))
      }),
    )
    late.shift()!()
    await settled()
    frame.run(() => t.inc())
    await settled()
    first.stop()
    let online = true
    const second = frame.run(() =>
      connect(t.shared, async (request) => {
        if (!online) throw new Error('offline')
        return t.serve(request)
      }),
    )
    await settled()
    online = false
    frame.run(() => t.inc())
    await settled()
    late.shift()!()
    await settled()
    expect(frame.run(t.shared.journal).pending).toHaveLength(1)
    online = true
    await frame.run(() => second())
    expect([frame.run(t.count), t.server()]).toEqual([2, 2])
  })

  test('an id belongs to its name, whatever branch the server takes', async () => {
    type Part = { id: string; kind: string; text: string }
    const parts = atom<Part[]>([], 'parts')
    const put = (kind: string) => {
      const id = uid(kind)
      parts.set((list) => [...list, { id, kind, text: '' }])
      return id
    }
    const add = action(() => {
      if (!parts().length) put('header')
      const row = put('row')
      put('footer')
      return row
    }, 'add')
    const edit = action((id: string, text: string) => {
      parts.set((list) => list.map((p) => (p.id === id ? { ...p, text } : p)))
    }, 'edit')
    const shared = share({
      atoms: { parts },
      actions: { add, edit },
      check: true,
    })
    let record: ServerRecord | null = null
    const [ann, bob] = [context.start(), context.start()]
    bob.run(() => add())
    ann.run(() => edit(add(), 'mine'))
    for (const frame of [bob, ann]) {
      const { client, pending } = frame.run(shared.journal)
      record = receive(shared, record, {
        client,
        after: null,
        commands: pending,
        revision: 0,
        digest: '',
      }).record
    }
    const edited = (JSON.parse(record!.state).parts as Part[]).filter(
      (p) => p.text,
    )
    expect(edited.map((p) => p.kind)).toEqual(['row'])
  })

  test('an asynchronous rule stops the exchange, it does not accept', () => {
    const t = counter()
    const request = {
      client: 'c',
      after: null,
      revision: 0,
      digest: '',
      commands: [
        { id: '1', name: 'inc', params: '[]', inputs: { today: '"day"' } },
      ],
    }
    expect(() =>
      t.serve(request, {
        allow: async () => {
          throw new Refusal('no')
        },
      }),
    ).toThrow('must be synchronous')
    expect(t.serve(request)).toMatchObject({ revision: 1 })
  })

  test('an action cannot write or call into another shared state', () => {
    const [a, b] = [counter(), counter()]
    const both = action(() => b.inc(), 'both')
    const write = action(() => b.count.set(5), 'write')
    share({ atoms: { x: atom(0, 'x') }, actions: { both, write } })
    context.start(() => {
      expect(() => both()).toThrow('another shared state')
      expect(() => write()).toThrow('write it in a shared action')
      expect(b.count()).toBe(0)
      a.inc()
    })
  })

  test('a value that was not recorded is not made up in a replay', () => {
    const n = atom(3, 'n')
    const clear = action(() => {
      if (recorded('seen', n) !== n()) throw new Refusal('It changed')
      n.set(0)
    }, 'clear')
    const shared = share({ atoms: { n }, actions: { clear } })
    const onError = vi.fn()
    const { answer } = receive(
      shared,
      null,
      {
        client: 'c',
        after: null,
        revision: 0,
        digest: '',
        commands: [{ id: '1', name: 'clear', params: '[]', inputs: {} }],
      },
      { onError },
    )
    expect(answer).toMatchObject({ refused: [{ reason: 'Failed' }] })
    expect(String(onError.mock.calls[0]![0])).toContain(
      '"seen" is not recorded',
    )
  })

  test('a command made in a refusal hook is sent', async () => {
    const t = counter()
    let refuse = true
    t.shared.refused.extend(withCallHook(() => void t.inc()))
    const frame = context.start()
    frame.run(() =>
      connect(t.shared, async (request) =>
        t.serve(request, {
          allow: () => {
            if (refuse) {
              refuse = false
              throw new Refusal('once')
            }
          },
        }),
      ),
    )
    await settled()
    frame.run(() => t.inc())
    await settled()
    await settled()
    expect(frame.run(t.shared.journal).pending).toEqual([])
    expect(t.server()).toBe(1)
  })

  test('a call of sync during a failing exchange tries again', async () => {
    const t = counter()
    const frame = context.start()
    let fail = () => {}
    let calls = 0
    const sync = frame.run(() =>
      connect(t.shared, (request) =>
        calls++
          ? Promise.resolve(t.serve(request))
          : new Promise(
              (_, reject) => (fail = () => reject(new Error('down'))),
            ),
      ),
    )
    const again = frame.run(() => sync())
    fail()
    await again
    expect(calls).toBe(2)
  })

  test('the server runs where queueMicrotask does not exist', () => {
    const t = counter()
    const was = globalThis.queueMicrotask
    // @ts-expect-error
    delete globalThis.queueMicrotask
    try {
      expect(
        t.serve({
          client: 'c',
          after: null,
          revision: 0,
          digest: '',
          commands: [{ id: '1', name: 'inc', params: '[]', inputs: {} }],
        }),
      ).toMatchObject({ revision: 1, refused: [] })
    } finally {
      globalThis.queueMicrotask = was
    }
  })

  test('a stopped connection sends nothing, also not what was queued', async () => {
    const t = counter()
    const frame = context.start()
    const sizes: number[] = []
    let release = () => {}
    const sync = frame.run(() =>
      connect(t.shared, async (request) => {
        sizes.push(request.commands.length)
        await new Promise<void>((resolve) => (release = resolve))
        return t.serve(request)
      }),
    )
    frame.run(() => t.inc())
    await settled()
    sync.stop()
    frame.run(() => t.inc())
    release()
    await settled()
    expect(sizes).toEqual([0])
    expect(frame.run(t.shared.journal).pending).toHaveLength(2)
  })

  test('two names never give one id', () => {
    const ids = atom<string[]>([], 'ids')
    const add = action(() => {
      ids.set([uid('row'), uid('row'), uid('row-2'), uid('row-1')])
    }, 'add')
    share({ atoms: { ids }, actions: { add } })
    context.start(() => {
      add()
      expect(new Set(ids()).size).toBe(4)
    })
  })

  test('a nested asynchronous action is rejected too', () => {
    const n = atom(0, 'n')
    const child = action(async () => void n.set(1), 'child')
    const parent = action(() => void child(), 'parent')
    share({ atoms: { n }, actions: { child, parent } })
    context.start(() => {
      expect(() => parent()).toThrow('"child" must be synchronous')
      expect(n()).toBe(0)
    })
  })

  test('LIMIT: a server that forgets a client can run its first command twice', () => {
    const t = counter()
    const request = {
      client: 'c',
      after: null,
      revision: 0,
      digest: '',
      commands: [{ id: '1', name: 'inc', params: '[]', inputs: {} }],
    }
    const first = receive(t.shared, null, request).record
    // The answer got lost, and the state was kept without the client's entry.
    const again = receive(t.shared, { ...first, clients: {} }, request)
    expect(JSON.parse(again.record.state)).toEqual({ count: 2 })
    // With the entry it is recognised.
    expect(receive(t.shared, first, request).record).toEqual(first)
  })
})

test('the effect of a command can be compared with the effect that was seen', async () => {
  // Joins a line to the one above it. The other client moved the line meanwhile.
  const lines = atom(['A', 'B', 'C'], 'lines')
  const join = action((line: string) => {
    const at = lines().indexOf(line)
    const above = lines()[at - 1]
    if (recorded(`above ${line}`, () => above) !== above) {
      throw new Refusal('The line moved')
    }
    lines.set((all) =>
      all.flatMap((l, i) => (i === at ? [] : i === at - 1 ? [l + line] : [l])),
    )
  }, 'join')
  const move = action((line: string, to: number) => {
    lines.set((all) => all.filter((l) => l !== line).toSpliced(to, 0, line))
  }, 'move')
  const shared = share({ atoms: { lines }, actions: { join, move } })
  const [ann, bob] = [context.start(), context.start()]
  ann.run(() => move('B', 2))
  bob.run(() => join('B'))
  expect(bob.run(lines)).toEqual(['AB', 'C'])
  let record: ServerRecord | null = null
  const answers = [ann, bob].map((frame) => {
    const { client, pending } = frame.run(shared.journal)
    const result = receive(shared, record, {
      client,
      after: null,
      commands: pending,
      revision: 0,
      digest: '',
    })
    record = result.record
    return result.answer
  })
  expect(JSON.parse(record!.state).lines).toEqual(['A', 'C', 'B'])
  expect(answers[1]).toMatchObject({ refused: [{ reason: 'The line moved' }] })
})

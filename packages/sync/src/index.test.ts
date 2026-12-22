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
  receive,
  recorded,
  Refusal,
  type ServerRecord,
  share,
  type SyncRequest,
  uid,
} from './index.ts'

type Todo = { id: string; text: string; day: string; done?: boolean }

const setup = (options: { check?: boolean; codec?: typeof devalue } = {}) => {
  const todos = atom<Todo[]>([], 'todos')
  const focus = atom('', 'focus')
  const hook = vi.fn()
  todos.extend(withChangeHook(hook))
  const add = action((text: string) => {
    const id = uid()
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
  shared.refused.extend(withCallHook((reason, [name]) => told(name, reason)))

  let record: ServerRecord | null = null
  let requests: SyncRequest[] = []
  const network = { online: true, loseAnswer: false }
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
  test('stops the second chain and keeps its commands until it is discarded', async () => {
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
    await copy.run(() => {
      t.add('eggs')
      return expect(copy.sync()).rejects.toThrow('cannot tell')
    })
    expect(copy.run(t.shared.journal).pending).toHaveLength(1)
    copy.run(() => t.shared.discard())
    await copy.run(() => copy.sync())
    expect(copy.run(t.todos)).toEqual(ann.run(t.todos))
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

test('the server rejects what it does not know, and stores nothing', () => {
  const t = setup()
  const request = (command: object): any => ({
    client: 'c',
    after: null,
    commands: [
      { id: '1', name: 'add', params: '["x"]', inputs: {}, ...command },
    ],
    revision: 0,
    digest: '',
  })
  expect(receive(t.shared, null, request({})).record.revision).toBe(1)
  for (const command of [
    { name: 'constructor' },
    { name: 'later' },
    { id: 1 },
    { params: [] },
    { inputs: null },
    { inputs: { today: 1 } },
  ]) {
    expect(() => receive(t.shared, null, request(command))).toThrow('Malformed')
  }
})

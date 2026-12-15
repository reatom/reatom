import { describe, expect, subscribe, test, vi } from 'test'

import { atom, computed, isAtom, isConnected, notify } from '../../core'
import { withChangeHook } from '../../extensions'
import { deatomize, isCausedBy } from '../../methods'
import { createMemStorage, reatomPersist } from '../../persist'
import { getListNext, getListPrev, reatomListMap } from './index'
import { linksOf } from './linkedList'
import type { LinkedList, LLNode } from './reatomLinkedList'
import { changesSince, reatomLinkedList, toArray } from './reatomLinkedList'

const validateIntegrity = <T extends LLNode>(
  head: T | null,
  state: LinkedList<T>,
) => {
  let prev = null
  let current = head
  while (current) {
    if (getListPrev(state, current) !== prev) {
      throw new Error(
        'Linked list integrity violation: incorrect LL_PREV pointer',
      )
    }
    prev = current
    current = getListNext(state, current)
  }
}

test('should respect initState, create and remove elements properly', () => {
  const list = reatomLinkedList({
    create: (n: number) => atom(n),
    initState: [atom(1), atom(2)],
  })

  const last = list.create(3)
  expect(list.array().map((v) => v())).toEqual([1, 2, 3])
  list.remove(last)
  expect(deatomize(list.array)).toEqual([1, 2])

  list.remove(last)
  expect(deatomize(list.array)).toEqual([1, 2])

  list.remove(list.find((n) => n() === 1)!)
  expect(deatomize(list.array)).toEqual([2])

  list.remove(list.find((n) => n() === 2)!)
  expect(deatomize(list.array)).toEqual([])

  expect(() => {
    list.remove(list.find((n) => n() === 2)!)
  }).toThrow('The passed data is not a linked list node.')
})

test('should swap elements', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const { array } = reatomListMap(list, ({ n }) => ({ n }))
  const track = subscribe(computed(() => array().map(({ n }) => n)))
  const one = list.create(1)
  const two = list.create(2)
  const three = list.create(3)
  const four = list.create(4)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 2, 3, 4])

  list.swap(four, two)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 4, 3, 2])

  list.swap(two, four)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 2, 3, 4])

  list.swap(three, four)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 2, 4, 3])

  list.swap(four, three)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 2, 3, 4])

  list.remove(two)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 3, 4])

  list.remove(three)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 4])

  list.swap(four, one)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([4, 1])

  list.swap(four, one)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([1, 4])

  list.remove(one)
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([4])

  list.clear()
  notify()
  expect(deatomize(list.array)).toEqual([])
})

test('should move elements', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const one = list.create(1)
  // @ts-expect-error
  const two = list.create(2)
  // @ts-expect-error
  const three = list.create(3)
  const four = list.create(4)
  const track = subscribe(list.array)

  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([1, 2, 3, 4])

  list.move(one, four)
  notify()
  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([2, 3, 4, 1])
  expect(track).toBeCalledTimes(2)

  list.move(one, four)
  notify()
  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([2, 3, 4, 1])
  expect(track).toBeCalledTimes(2)

  list.move(one, null)
  notify()
  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([1, 2, 3, 4])
})

test('should respect node keys even if it is an atom', () => {
  const list = reatomLinkedList({
    create: (id: string) => ({ id: atom(id) }),
    key: 'id',
    initState: [{ id: atom('1') }, { id: atom('2') }],
  })
  const track = subscribe(computed(() => [...list.map().keys()]))

  expect(track.mock.lastCall?.[0]).toEqual(['1', '2'])

  list.map().get('1')?.id.set('0')
  notify()
  expect(track.mock.lastCall?.[0]).toEqual(['0', '2'])
})

test('should track cause for sequential mutations and chain them in one tick', () => {
  const callCause = vi.fn(() =>
    isCausedBy(list.create) ? 'create' : 'unknown',
  )

  const list = reatomLinkedList(() => ({})).extend(withChangeHook(callCause))
  const before = list()

  list.create()
  const middle = list()
  list.create()
  expect(changesSince(before.version, list())).toHaveLength(2)

  notify()
  expect(callCause).toReturnWith('create')
  expect(middle.changes).toEqual([])
  expect(changesSince(before.version, list())).toBeNull()
})

test('should find nodes from the live state across sequential mutations', () => {
  const list = reatomLinkedList((id: string) => ({ id }))
  const a = list.create('a')
  const b = list.create('b')

  list.remove(a)
  expect(list.find((node) => node.id === 'b')).toBe(b)
  expect(list.find((node) => node === a)).toBeNull()

  list.clear()
  const c = list.create('c')
  expect(list.find((node) => node === c)).toBe(c)
  expect(list.find((node) => node === b)).toBeNull()

  expect(list.array().map(({ id }) => id)).toEqual(['c'])
})

test('should track the list for a computed calling find', () => {
  const list = reatomLinkedList((id: string) => ({ id }))
  const a = list.create('a')
  const hasA = computed(() => list.find((node) => node.id === 'a') !== null)

  const track = subscribe(hasA)
  expect(track).toHaveBeenLastCalledWith(true)

  list.remove(a)
  notify()
  expect(track).toHaveBeenLastCalledWith(false)
})

test('should remove a single node', () => {
  const list = reatomLinkedList((n: number) => ({ n }))

  const node = list.create(1)
  notify()
  expect(getListPrev(list, node)).toBeNull()
  expect(getListNext(list, node)).toBeNull()
  expect(list().size).toBe(1)

  list.remove(node)
  notify()
  expect(list.array()).toEqual([])
  expect(list().size).toBe(0)

  list.remove(node)
  notify()
  expect(list.array()).toEqual([])
  expect(list().size).toBe(0)
})

test('should respect initSnapshot for initializing', () => {
  const list = reatomLinkedList({
    create: (id: string) => ({ id: atom(id) }),
    key: 'id',
    initSnapshot: [['1'], ['2']],
  })
  const track = subscribe(computed(() => [...list.map().keys()]))

  expect(track.mock.lastCall?.[0]).toEqual(['1', '2'])

  list.map().get('1')?.id.set('0')
  notify()
  expect(track.mock.lastCall?.[0]).toEqual(['0', '2'])
})

test('should accept array as initState', () => {
  const list = reatomLinkedList([atom(1), atom(2)])

  expect(list.array().every(isAtom)).toBeTruthy()

  list.create(atom(3))
  notify()
  expect(list.array().every(isAtom)).toBeTruthy()
  expect(list.array().length).toBe(3)
})

test('should accept only initState and key optionally', () => {
  const list = reatomLinkedList({
    initState: [{ id: atom('1') }, { id: atom('2') }],
    key: 'id',
  })

  const keys = computed(() => [...list.map().keys()])
  const track = subscribe(keys)

  expect(track).toBeCalledWith(['1', '2'])
  expect(isConnected(list.map().get('1')!.id)).toBe(true)

  list.map().get('1')!.id.set('0')
  notify()
  expect(deatomize(list)).toStrictEqual([{ id: '0' }, { id: '2' }])
  expect(keys()).toStrictEqual(['0', '2'])
  expect(track).toBeCalledWith(['0', '2'])
})

test('should maintain linked list integrity after moves', () => {
  const list = reatomLinkedList((n: number) => ({ n }))

  const one = list.create(1)
  const two = list.create(2)
  const three = list.create(3)
  const four = list.create(4)
  notify()

  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([1, 2, 3, 4])

  list.move(one, two)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([2, 1, 3, 4])

  list.move(four, null)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([4, 2, 1, 3])

  list.move(one, three)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([4, 2, 3, 1])

  list.move(four, one)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([2, 3, 1, 4])

  list.move(one, null)
  list.move(two, one)
  list.move(three, two)
  list.move(four, three)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([1, 2, 3, 4])
})

test('should maintain linked list integrity after swaps', () => {
  const list = reatomLinkedList((n: number) => ({ n }))

  const one = list.create(1)
  const two = list.create(2)
  const three = list.create(3)
  const four = list.create(4)
  notify()

  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([1, 2, 3, 4])

  list.swap(one, two)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([2, 1, 3, 4])

  list.swap(one, two)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([1, 2, 3, 4])

  list.swap(one, three)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([3, 2, 1, 4])

  list.swap(one, four)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([3, 2, 4, 1])

  list.swap(three, one)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([1, 2, 4, 3])

  list.swap(four, two)
  notify()
  validateIntegrity(list().head, list())
  expect(list.array().map(({ n }) => n)).toEqual([1, 4, 2, 3])
})

test('should create many items at once', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const track = subscribe(list.array)

  const nodes = list.createMany([[1], [2], [3], [4]])
  notify()

  expect(nodes.length).toBe(4)
  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([1, 2, 3, 4])
  expect(list().size).toBe(4)
  expect(list().changes).toEqual([{ kind: 'insert', nodes, after: null }])
})

test('should remove many items at once', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const track = subscribe(list.array)

  const nodes = list.createMany([[1], [2], [3], [4]])
  notify()
  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([1, 2, 3, 4])

  const removedCount = list.removeMany([nodes[1]!, nodes[3]!])
  notify()

  expect(removedCount).toBe(2)
  expect(track.mock.lastCall?.[0].map(({ n }) => n)).toEqual([1, 3])
  expect(list().size).toBe(2)
  expect(list().changes).toEqual([
    { kind: 'remove', nodes: [nodes[1], nodes[3]] },
  ])
})

test('should handle removeMany with already removed nodes', () => {
  const list = reatomLinkedList((n: number) => ({ n }))

  const nodes = list.createMany([[1], [2], [3]])
  notify()

  list.remove(nodes[1]!)
  notify()

  const removedCount = list.removeMany([nodes[0]!, nodes[1]!, nodes[2]!])
  notify()

  expect(removedCount).toBe(2)
  expect(list.array().map(({ n }) => n)).toEqual([])
  expect(list().size).toBe(0)
})

test('should track createMany and removeMany with reatomListMap', () => {
  const list = reatomLinkedList((n: number) => ({ n }))
  const mapped = reatomListMap(list, ({ n }) => ({ doubled: n * 2 }))
  const track = subscribe(
    computed(() => mapped.array().map(({ doubled }) => doubled)),
  )

  list.createMany([[1], [2], [3]])
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([2, 4, 6])
  expect(mapped().changes.map(({ kind }) => kind)).toEqual(['insert'])

  const nodes = list.array()
  list.removeMany([nodes[0]!, nodes[2]!])
  notify()
  expect(track.mock.lastCall?.[0]).toEqual([4])
  expect(mapped().changes.map(({ kind }) => kind)).toEqual(['remove'])
})

test('should keep changes payload readable synchronously after a follow-up update', () => {
  const list = reatomLinkedList((n: number) => ({ n }))

  list.createMany([[1], [2]])
  const state = list()

  list.create(3)

  const change = state.changes[0]!
  expect(change.kind === 'insert' && change.nodes.map(({ n }) => n)).toEqual([
    1, 2,
  ])

  notify()
  expect(state.changes).toEqual([])
})

test('should keep changes payload intact for a subscriber doing a re-entrant update', () => {
  const list = reatomLinkedList((n: number) => ({ n }))

  // Mirror consumer: incrementally applies `state.changes` to an external
  // structure — the same contract as jsx `walkLinkedList` and `reatomListMap`.
  const mirror = new Set<number>()
  list.subscribe((state) => {
    // A "capped list" invariant: react to overflow with a re-entrant update
    // before syncing the notification payload.
    if (state.size > 2) {
      list.remove(state.head!)
    }

    for (const change of state.changes) {
      if (change.kind === 'insert') {
        for (const node of change.nodes) mirror.add(node.n)
      } else if (change.kind === 'remove') {
        for (const node of change.nodes) mirror.delete(node.n)
      }
    }
  })

  list.createMany([[1], [2], [3]])
  notify()

  expect(list.array().map(({ n }) => n)).toEqual([2, 3])
  expect([...mirror]).toEqual([2, 3])
})

test('should allow using element from one list in another list via list-specific symbols', () => {
  const listA = reatomLinkedList((n: number) => ({ n }))
  const listB = reatomLinkedList((n: number) => ({ n }))

  const nodeInA = listA.create(1)
  listA.create(2)
  notify()

  listB.create(nodeInA.n)
  listB.insertMany([nodeInA], null)
  expect(getListNext(listA, nodeInA)?.n).toBe(2)
  expect(getListNext(listB, nodeInA)?.n).toBe(1)
  listB.clear()

  const nodeInB = listB.create(10)
  listB.create(20)
  listB.create(30)
  notify()

  expect(listB.array().map(({ n }) => n)).toEqual([10, 20, 30])

  const prevInB = getListPrev(listB, nodeInB)
  expect(prevInB).toBeNull()

  const nextInB = getListNext(listB, nodeInB)
  expect(nextInB?.n).toBe(20)

  expect(nodeInA).not.toBe(nodeInB)
})

describe('serialization / deserialization', () => {
  test('should serialize atom nodes to JSON as plain array', () => {
    const name = 'linkedListSerialization'

    const list = reatomLinkedList(
      {
        create: (n: number) => atom(n, `${name}.list#${n}`),
        initState: [atom(1), atom(2)],
      },
      `${name}.list`,
    )

    expect(JSON.parse(JSON.stringify(list))).toEqual([1, 2])
  })

  test('should persist and restore linked list via mem storage', () => {
    const name = 'linkedListPersist'

    const persistStorage = createMemStorage({ name })
    const withPersist = reatomPersist(persistStorage)

    const key = `${name}.list`

    persistStorage.snapshotAtom.set({
      [key]: {
        data: [1, 2, 3],
        id: 0,
        timestamp: Date.now(),
        to: Date.now() + 10000,
        version: 0,
      },
    })

    const list = reatomLinkedList(
      (n: number) => atom(n, `${name}.list#${n}`),
      key,
    ).extend(
      withPersist({
        key,
        toSnapshot: (state) => deatomize(toArray(state)),
      }),
    )

    expect(deatomize(list)).toEqual([1, 2, 3])

    list.create(4)
    expect(deatomize(list)).toEqual([1, 2, 3, 4])

    expect(persistStorage.snapshotAtom()[key]?.data).toEqual([1, 2, 3, 4])
  })
})

describe('replacement and empty commits', () => {
  test('nodes of a replaced list are no longer members', () => {
    const list = reatomLinkedList((n: number) => ({ n }))
    const [a, b, c] = list.createMany([[1], [2], [3]])
    list.set(list.initiateFromState([{ n: 4 }]))

    expect(list.has(a!)).toBe(false)
    expect(list.has(b!)).toBe(false)
    expect(list.has(c!)).toBe(false)
    expect(list.remove(b!)).toBe(false)
    expect(list().size).toBe(1)
    expect(list.array().map(({ n }) => n)).toEqual([4])

    // the dropped nodes can join the list again
    list.insertMany([b!], null)
    expect(list.array().map(({ n }) => n)).toEqual([2, 4])
  })

  test('replacement does not walk the new state and fromJSON rejects current members', () => {
    const cache = new Map<number, { n: number }>()
    const list = reatomLinkedList((n: number) => {
      let node = cache.get(n)
      if (!node) {
        node = { n }
        cache.set(n, node)
      }
      return node
    })
    list.createMany([[1], [2]])

    const next = list.initiateFromState([{ n: 10 }, { n: 11 }])
    const head = next.head!
    const headNext = getListNext(list, head)
    let reads = 0
    Object.defineProperty(head, linksOf(list()).LL_NEXT, {
      configurable: true,
      get() {
        reads++
        return headNext
      },
    })
    try {
      list.set(next)
      expect(reads).toBe(0)
    } finally {
      Object.defineProperty(head, linksOf(list()).LL_NEXT, {
        configurable: true,
        writable: true,
        value: headNext,
      })
    }

    const current = list()
    const [existing] = list.createMany([[3]])
    expect(existing).toBe(cache.get(3))
    expect(() => list.fromJSON?.([3], list())).toThrow('already')
    expect(list().size).toBe(current.size + 1)
  })

  test('no-op mutations keep the committed state', () => {
    const list = reatomLinkedList((n: number) => ({ n }))
    const a = list.create(1)
    const state = list()
    const cb = vi.fn()
    const un = list.subscribe(cb)
    cb.mockClear()

    list.move(a, null)
    list.removeMany([])
    notify()

    expect(list()).toBe(state)
    expect(cb).not.toHaveBeenCalled()
    un()
  })
})

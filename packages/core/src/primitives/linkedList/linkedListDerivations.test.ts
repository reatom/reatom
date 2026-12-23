import { describe, expect, subscribe, test, vi } from 'test'

import type { Atom } from '../../core'
import { atom, computed, context, notify } from '../../core'
import { deatomize, wrap } from '../../methods'
import { sleep } from '../../utils'
import { getLinkedListOrder } from './compareListNodes'
import {
  changesSince,
  compareListNodes,
  getListNext,
  getListPrev,
  reatomLinkedList,
  reatomListFilter,
  reatomListMap,
  reatomListReduce,
  reatomListView,
  reatomListVirtual,
  toArray,
} from './index'

const ids = (rows: { id: number }[]) => rows.map((row) => row.id)

describe('linked list derivations', () => {
  test('positional runs are copied, validated and preserve identity', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'runs')
    const [a, b, c, d] = list.createMany([[1], [2], [3], [4]])
    const run = [{ id: 5 }, { id: 6 }]
    const inserted = list.insertMany(run, a!)
    run.reverse()
    expect(ids(list.array())).toEqual([1, 5, 6, 2, 3, 4])
    expect(list().changes[0]).toMatchObject({ kind: 'insert', nodes: inserted })
    list.moveMany([b!, c!], null)
    expect(ids(list.array())).toEqual([2, 3, 1, 5, 6, 4])
    expect(list.array()[0]).toBe(b)
    expect(() => list.moveMany([b!, d!], a!)).toThrow('contiguous')
    expect(() => list.moveMany([b!, c!], c!)).toThrow('Invalid')
    expect(() => list.insertMany([a!], null)).toThrow('already')
    expect(ids(list.array())).toEqual([2, 3, 1, 5, 6, 4])
  })

  test('moveMany only writes the boundaries in root and mapped lists', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const [a, b, c, d, e] = list.createMany([[1], [2], [3], [4], [5]])
    const mapped = reatomListMap(list, (row) => ({ id: row.id }))
    const middle = mapped.array()[2]!
    Object.freeze(c!)
    Object.freeze(middle)
    list.moveMany([b!, c!, d!], e!)
    expect(ids(mapped.array())).toEqual([1, 5, 2, 3, 4])
    list.moveMany([b!, c!, d!], null)
    expect(ids(mapped.array())).toEqual([2, 3, 4, 1, 5])
    expect(getListNext(list, d!)).toBe(a)
    expect(getListPrev(mapped, middle)?.id).toBe(2)
    expect(getListNext(mapped, middle)?.id).toBe(4)
    expect(list()).not.toHaveProperty('LL_NEXT')
  })

  for (const method of ['createMany', 'insertMany'] as const) {
    test(
      method + ' validates before linking and isolates the returned array',
      () => {
        const list = reatomLinkedList((row: { id: number }) => row)
        const first = list.create({ id: 1 })
        const mapped = reatomListMap(list, (row) => ({ id: row.id }))
        mapped()
        const insert = (rows: { id: number }[]) =>
          method === 'createMany'
            ? list.createMany(rows.map((row) => [row]))
            : list.insertMany(rows, first)
        const row = { id: 2 }
        expect(() => insert([row, row])).toThrow('already')
        expect(getListNext(list, first)).toBeNull()
        insert([row, { id: 3 }]).reverse()
        expect(ids(mapped.array())).toEqual([1, 2, 3])
      },
    )
  }

  test('moveMany copies a single-node run so mutating the input is ignored', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'moveManyCopy')
    const [a, b, c] = list.createMany([[1], [2], [3]])
    const run = [b!]
    list.moveMany(run, null)
    run[0] = a!
    expect(ids(list.array())).toEqual([2, 1, 3])
    expect(list().changes[0]).toMatchObject({ kind: 'move', nodes: [b] })
  })

  test('unsubscribing a filter unlinks its chain so source can drop removed nodes', async () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'filterLeak.source')
    const [a, b, c] = list.createMany([[1], [2], [3]])
    const visible = reatomListFilter(list, () => true, 'filterLeak.visible')
    const watch = subscribe(visible)
    await wrap(sleep())
    expect(getListNext(visible, a!)).toBe(b)
    const detached = visible()
    watch.unsubscribe()
    await wrap(sleep())
    expect(getListNext(detached, a!)).toBeNull()
    expect(getListPrev(detached, b!)).toBeNull()
    expect(getListNext(detached, b!)).toBeNull()
    expect(ids(visible.array())).toEqual([1, 2, 3])
    list.remove(b!)
    expect(getListNext(list, a!)).toBe(c)
    expect(ids(visible.array())).toEqual([1, 3])
  })

  test('rows of a filter survive when their view closes and opens again', async () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'reopen.source')
    list.createMany([[1], [2], [3]])
    const visible = reatomListFilter(list, (row) => row.id !== 2)
    const rows = reatomListMap(visible, (row) => ({ id: row.id }))
    const [first, last] = rows.array()

    subscribe(rows).unsubscribe()
    await wrap(sleep())

    // Not `rows.array()`: a chain with a cycle would never end.
    const { head, tail, size } = rows()
    expect([head, tail, size]).toEqual([first, last, 2])
    expect(getListNext(rows, first!)).toBe(last)
    expect(getListNext(rows, last!)).toBeNull()
  })

  test('a closed filter does not hold removed nodes in its changes', async () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'closed.source')
    const visible = reatomListFilter(list, () => true)
    const view = subscribe(visible)
    list.createMany([[1], [2]])
    await wrap(sleep())
    const closed = visible()
    expect(closed.changes).toHaveLength(1)

    view.unsubscribe()
    await wrap(sleep())
    expect(closed.changes).toEqual([])
  })

  test('a new view of a filter does not continue the changes of the closed one', async () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'replace.source')
    list.createMany([[1], [2]])
    const visible = reatomListFilter(list, () => true)
    const closed = subscribe(visible)
    await wrap(sleep())

    closed.unsubscribe()
    subscribe(visible)
    const { version } = visible()
    await wrap(sleep())

    expect(ids(visible.array())).toEqual([1, 2])
    expect(changesSince(version, visible())).toBeNull()
  })

  test('filter edits keep the models mapped before and after the filter', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'source')
    list.createMany([[1], [2], [3]])
    const minimum = atom(0, 'minimum')
    // Per-row state is mapped before the filter: hiding a row keeps it.
    const allocate = vi.fn((row: { id: number }) => ({
      id: row.id,
      open: atom(false, `row#${row.id}.open`),
    }))
    const state = reatomListMap(list, allocate, 'state')
    const visible = reatomListFilter(
      state,
      computed(() => {
        const min = minimum()
        return (row: { id: number }) => row.id >= min
      }, 'predicate'),
      'visible',
    )
    // A map after the filter reuses its model when a row is shown again.
    const render = vi.fn((row: { id: number; open: Atom<boolean> }) => ({
      row,
    }))
    const rendered = reatomListMap(visible, render, 'rendered')
    const final = reatomListFilter(
      rendered,
      (view) => view.row.id % 2 === 1,
      'odd',
    )
    const keep = subscribe(final.array)
    const first = final.array()[0]!
    first.row.open.set(true)
    minimum.set(2)
    notify()
    expect(final.array().map((view) => view.row.id)).toEqual([3])
    minimum.set(0)
    notify()
    expect(final.array()[0]).toBe(first)
    expect(first.row.open()).toBe(true)
    expect(allocate).toHaveBeenCalledTimes(3)
    expect(render).toHaveBeenCalledTimes(3)
    expect(visible.has(state.array()[0]!)).toBe(true)
    keep.unsubscribe()
  })

  test('a failed map update keeps the models of its members', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one] = source.createMany([[1], [2]])
    let isBroken = false
    const mapped = reatomListMap(source, (row) => {
      if (isBroken && row.id === 3) throw new Error('broken')
      return { id: row.id }
    })
    const models = mapped.array()
    isBroken = true
    source.clear()
    source.insertMany([one!], null)
    source.create(3)
    expect(() => mapped()).toThrow('broken')
    isBroken = false
    source.clear()
    source.insertMany([one!], null)
    source.create(3)
    expect(mapped.array().map(({ id }) => id)).toEqual([1, 3])
    expect(mapped.array()[0]).toBe(models[0])
  })

  test('lazy map reconciles skipped versions without reallocating survivors', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'lazy')
    const [a, b] = list.createMany([[1], [2]])
    const create = vi.fn((row: { id: number }) => ({ id: row.id }))
    const mapped = reatomListMap(list, create, 'lazy.map')
    const original = mapped.array()
    list.remove(a!)
    list.create(3)
    list.move(b!, null)
    expect(ids(mapped.array())).toEqual([2, 3])
    expect(mapped.array()[0]).toBe(original[1])
    expect(create).toHaveBeenCalledTimes(3)
  })

  test('basket updates replace only the changed line and unsubscribe removed items', () => {
    const basket = reatomLinkedList((price: number, quantity: number) => ({
      price: atom(price),
      quantity: atom(quantity),
    }))
    const [a, b, c] = basket.createMany([
      [200, 1],
      [300, 2],
      [400, 1],
    ])
    const line = vi.fn(
      (row: NonNullable<typeof a>) => row.price() * row.quantity(),
    )
    const total = reatomListReduce(basket, line)
    const watch = subscribe(total)
    expect(total()).toBe(1200)
    expect(line).toHaveBeenCalledTimes(3)
    line.mockClear()
    a!.quantity.set(3)
    notify()
    expect(total()).toBe(1600)
    expect(line.mock.calls).toEqual([[a]])
    line.mockClear()
    basket.moveMany([a!, b!], c!)
    basket.swap(c!, a!)
    expect(total()).toBe(1600)
    expect(line).not.toHaveBeenCalled()
    basket.remove(a!)
    notify()
    a!.price.set(999)
    notify()
    expect(line).not.toHaveBeenCalled()
    expect(total()).toBe(1000)
    b!.quantity.set(0)
    c!.price.set(500)
    expect(total()).toBe(500)
    basket.clear()
    expect(total()).toBe(0)
    watch.unsubscribe()
  })

  test('a sum recovers when a non-finite value changes or leaves', () => {
    const list = reatomLinkedList((value: number) => ({ value: atom(value) }))
    const [a, b] = list.createMany([[5], [NaN]])
    const total = reatomListReduce(list, (row) => row.value())
    expect(total()).toBeNaN()
    b!.value.set(3)
    expect(total()).toBe(8)
    a!.value.set(Infinity)
    expect(total()).toBe(Infinity)
    list.remove(a!)
    expect(total()).toBe(3)
  })

  test('cleanup sees the saved value before replacement, including skipped edits', () => {
    const list = reatomLinkedList((n: number) => ({ value: atom(n) }))
    const log: string[] = []
    const total = reatomListReduce(list, (row) => row.value(), {
      initial: 0,
      add: (sum, n) => {
        log.push('+' + n)
        return sum + n
      },
      remove: (sum, n) => {
        log.push('-' + n)
        return sum - n
      },
    })
    expect(total()).toBe(0)
    const [a, b] = list.createMany([[1], [2]])
    expect(total()).toBe(3)
    a!.value.set(5)
    expect(total()).toBe(7)
    expect(log).toEqual(['+1', '+2', '-1', '+5'])
    list.remove(b!)
    notify()
    b!.value.set(10)
    list.create(3)
    notify()
    expect(total()).toBe(8)
    expect(log.slice(4)).toEqual(['-2', '+3'])
    list.clear()
    expect(total()).toBe(0)
    expect(log.slice(6)).toEqual(['-5', '-3'])
  })

  test('comparison survives inserts, exhausted gaps and moves', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'order')
    const [a, b] = list.createMany([[1], [2]])
    expect(compareListNodes(list, a!, b!)).toBe(-1)
    for (let i = 3; i < 70; i++) {
      const [node] = list.insertMany([{ id: i }], a!)
      expect(compareListNodes(list, a!, node!)).toBe(-1)
      expect(compareListNodes(list, node!, b!)).toBe(-1)
    }
    list.move(b!, null)
    expect(compareListNodes(list, a!, b!)).toBe(1)
    list.remove(b!)
    expect(() => compareListNodes(list, b!, a!)).toThrow('present')
  })

  test('comparison handles runs larger than the function argument limit', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'largeRun')
    const a = list.create(0),
      b = list.create(1)
    expect(compareListNodes(list, a, b)).toBe(-1)
    const nodes = Array.from({ length: 140_000 }, (_, index) => ({
      id: index + 2,
    }))
    const inserted = list.insertMany(nodes, b)
    expect(compareListNodes(list, a, inserted.at(-1)!)).toBe(-1)
    expect(compareListNodes(list, inserted[0]!, inserted.at(-1)!)).toBe(-1)
  })

  test('comparison agrees with the index through random multi-change commits', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'orderOracle')
    type Node = ReturnType<typeof list.create>
    let next = 0,
      seed = 2024
    const random = (max: number) =>
      (seed = (seed * 1664525 + 1013904223) >>> 0) % max
    // `find` walks the in-progress order inside a batch.
    const current = () => {
      const nodes: Node[] = []
      list.find((node) => (nodes.push(node), false))
      return nodes
    }
    list.createMany(Array.from({ length: 6 }, () => [next++]))
    for (let commit = 0; commit < 200; commit++) {
      for (let step = random(3); step >= 0; step--) {
        const nodes = current()
        const pick = () => nodes[random(nodes.length)]!
        const operation = nodes.length < 3 ? 0 : random(6)
        if (operation === 0) list.create(next++)
        else if (operation === 1)
          list.insertMany([{ id: next++ }, { id: next++ }], pick())
        else if (operation === 2) list.swap(pick(), pick())
        else if (operation === 3) {
          const node = pick(),
            after = pick()
          list.move(node, after === node ? null : after)
        } else if (operation === 4) list.remove(pick())
        else {
          const from = random(nodes.length - 1)
          list.moveMany(nodes.slice(from, from + 2), null)
        }
      }
      notify()
      const nodes = list.array()
      expect(nodes).toEqual(current())
      for (let i = 1; i < nodes.length; i++) {
        expect(compareListNodes(list, nodes[i - 1]!, nodes[i]!)).toBe(-1)
        expect(compareListNodes(list, nodes[i]!, nodes[0]!)).toBe(1)
      }
    }
  })

  test('removeMany counts a repeated node once', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const [a, b] = list.createMany([[1], [2], [3]])
    expect(list.removeMany([a!, a!, b!])).toBe(2)
    expect(list().size).toBe(1)
    expect(ids(list.array())).toEqual([3])
  })

  test('a copy of a mapped node gets its own model', () => {
    const list = reatomLinkedList((row: { id: number }) => row, 'copies')
    const models = reatomListMap(list, (row) => ({ row }))
    const first = list.create({ id: 1 })
    expect(models.array().map(({ row }) => row)).toEqual([first])
    // The copy carries the hidden fields of the original, its model too.
    const copy = list.create({ ...first, id: 2 })
    expect(copy).not.toBe(first)
    expect(ids(list.array())).toEqual([1, 2])
    expect(models.array().map(({ row }) => row)).toEqual([first, copy])
    const [firstModel, copyModel] = models.array()
    list.remove(first)
    list.insertMany([first], copy)
    expect(models.array()).toEqual([copyModel, firstModel])
  })

  test('shared node objects across contexts are rejected before relinking', () => {
    const node = { id: 1 }
    const list = reatomLinkedList([node], 'scoped')
    expect(list().size).toBe(1)
    expect(() => context.start(() => list())).toThrow('shared across contexts')
    expect(list().head).toBe(node)
  })

  test('chained window reads live state across same-tick mutations', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'chainedWindow')
    const mapped = reatomListMap(
      reatomListFilter(list, () => true),
      (row) => ({
        id: row.id,
      }),
    )
    const offset = atom(0)
    const view = reatomListView(mapped, { offset, limit: atom(2) })
    list.createMany([[1], [2], [3]])
    expect(ids([...view().items])).toEqual([1, 2])
    list.create(4)
    offset.set(1)
    expect(ids([...view().items])).toEqual([2, 3])
  })

  test('mixed positional commits replay their own old order through hidden anchors', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'mixed')
    const [a, hidden, b, c] = source.createMany([[1], [2], [3], [5]])
    const predicate = vi.fn((row: { id: number }) => row.id % 2 === 1)
    const visible = reatomListFilter(source, predicate)
    const mapped = reatomListMap(visible, (row) => ({ id: row.id }))
    const watch = subscribe(mapped.array)
    predicate.mockClear()
    source.insertMany([{ id: 7 }, { id: 8 }, { id: 9 }], hidden!)
    source.remove(hidden!)
    source.moveMany([b!, c!], a!)
    source.swap(a!, c!)
    notify()
    expect(ids(mapped.array())).toEqual(
      ids(source.array()).filter((id) => id % 2 === 1),
    )
    expect(predicate).toHaveBeenCalledTimes(3)
    watch.unsubscribe()
  })

  test('random mixed commits agree with an independent array projection', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'oracle')
    let next = 0,
      seed = 12345
    const random = (max: number) =>
      (seed = (seed * 1664525 + 1013904223) >>> 0) % max
    const visible = reatomListFilter(source, (row) => row.id % 3 !== 0)
    const mapped = reatomListMap(visible, (row) => ({ id: row.id }))
    const watch = subscribe(mapped.array)
    let reference: ReturnType<typeof source.array> = []
    for (let commit = 0; commit < 150; commit++) {
      for (let step = 0; step < 4; step++) {
        const operation = random(5)
        if (!reference.length || operation === 0) {
          const at = random(reference.length + 1)
          const nodes = source.insertMany(
            [{ id: next++ }, { id: next++ }],
            reference[at - 1] ?? null,
          )
          reference.splice(at, 0, ...nodes)
        } else if (operation === 1) {
          const at = random(reference.length)
          source.remove(reference[at]!)
          reference.splice(at, 1)
        } else if (operation === 2) {
          const a = random(reference.length),
            b = random(reference.length)
          source.swap(reference[a]!, reference[b]!)
          ;[reference[a], reference[b]] = [reference[b]!, reference[a]!]
        } else if (operation === 3) {
          const from = random(reference.length)
          const nodes = reference.splice(
            from,
            Math.min(2, reference.length - from),
          )
          const at = random(reference.length + 1)
          source.moveMany(nodes, reference[at - 1] ?? null)
          reference.splice(at, 0, ...nodes)
        } else {
          const created = source.create(next++)
          reference.push(created)
        }
      }
      notify()
      expect(source.array()).toEqual(reference)
      expect(ids(mapped.array())).toEqual(
        ids(reference).filter((id) => id % 3 !== 0),
      )
      let previous = null
      for (const node of visible.array()) {
        expect(getListPrev(visible, node)).toBe(previous)
        expect(visible.has(node)).toBe(true)
        if (previous) expect(compareListNodes(visible, previous, node)).toBe(-1)
        previous = node
      }
    }
    watch.unsubscribe()
  })

  test('predicate changes emit membership transitions without moving survivors', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'membership')
    source.createMany([[1], [2], [3], [4], [5]])
    const mode = atom(0)
    const visible = reatomListFilter(
      source,
      computed(() => {
        const value = mode()
        return (row: { id: number }) => value === 0 || row.id % 2 === 1
      }),
    )
    const watch = subscribe(visible)
    mode.set(1)
    expect(visible().changes.map((change) => change.kind)).toEqual(['remove'])
    mode.set(0)
    expect(visible().changes.map((change) => change.kind)).toEqual([
      'insert',
      'insert',
    ])
    watch.unsubscribe()
  })

  test('a replayed clear keeps returning models and a replacement rebuilds', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'epochs')
    const visible = reatomListFilter(source, () => true)
    const allocate = vi.fn((row: { id: number }) => ({ id: row.id }))
    const mapped = reatomListMap(visible, allocate)
    const reduced = reatomListReduce(mapped, (row) => row.id)
    const first = source.create(1)
    const original = mapped.array()[0]
    expect(reduced()).toBe(1)
    source.clear()
    expect(reduced()).toBe(0)
    source.insertMany([first], null)
    expect(mapped.array()[0]).toBe(original)
    expect(reduced()).toBe(1)
    expect(allocate).toHaveBeenCalledTimes(1)
    source.set(source.initiateFromState([{ id: 2 }]))
    expect(ids(mapped.array())).toEqual([2])
    expect(reduced()).toBe(2)
    source.set(source.initiateFromState([{ id: 3 }]))
    expect(ids(mapped.array())).toEqual([3])
    expect(reduced()).toBe(3)
  })

  test('failed factory leaves the list untouched', () => {
    let fail = false
    const source = reatomLinkedList((id: number) => {
      if (fail && id === 3) throw new Error('factory')
      return { id }
    })
    source.create(1)
    const before = source()
    fail = true
    expect(() => source.createMany([[2], [3]])).toThrow('factory')
    expect(source()).toBe(before)
    expect(ids(source.array())).toEqual([1])
  })

  test('foreign context membership is false and fresh nodes remain independent', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [a, b] = source.createMany([[1], [2]])
    const visible = reatomListFilter(source, () => true)
    visible()
    context.start(() => {
      const [c, d] = source.createMany([[3], [4]])
      expect(source.has(a!)).toBe(false)
      expect(visible.has(b!)).toBe(false)
      expect(compareListNodes(source, c!, d!)).toBe(-1)
      expect(() => source.move(a!, null)).toThrow()
    })
    expect(ids(source.array())).toEqual([1, 2])
    expect(compareListNodes(source, a!, b!)).toBe(-1)
  })

  test('failed derivations restore output links and recover on the next source change', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.create(1)
    let fail = false
    let attempts = 0
    const mapped = reatomListMap(source, (row) => {
      if (row.id === 2) attempts++
      if (fail && row.id === 3) throw new Error('mapper')
      return { id: row.id }
    })
    const before = mapped()
    source.create(2)
    source.create(3)
    fail = true
    expect(() => mapped()).toThrow('mapper')
    expect(ids(toArray(before))).toEqual([1])
    fail = false
    source.create(4)
    expect(ids(mapped.array())).toEqual([1, 2, 3, 4])
    expect(attempts).toBe(2)
  })

  test('derived sources are readonly and work with readonly consumers', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const visible = reatomListFilter(source, () => true)
    const mapped = reatomListMap(visible, (row) => ({ value: atom(row.id) }))
    source.create(1)
    expect(deatomize(mapped)).toEqual([{ value: 1 }])
    reatomListVirtual(visible, { itemSize: 26 })
  })

  test('positional edits use the correct window fallback and clamp after clear', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.createMany(Array.from({ length: 40 }, (_, id) => [id]))
    const offset = atom(17)
    const view = reatomListView(source, { offset, limit: atom(5) })
    const check = () =>
      expect(view().items).toEqual(source.array().slice(offset(), offset() + 5))
    check()
    source.insertMany([{ id: 40 }, { id: 41 }], null)
    check()
    const run = source.array().slice(15, 19)
    source.moveMany(run, null)
    check()
    source.swap(source.array()[0]!, source.array()[30]!)
    check()
    source.clear()
    expect(view()).toEqual({ items: [], offset: 0, size: 0 })
  })

  test('failed predicate rebuild restores its shadow order before recovery', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.createMany([[1], [2], [3]])
    const mode = atom(0)
    const visible = reatomListFilter(
      source,
      computed(() => {
        const value = mode()
        return (row: { id: number }) => {
          if (value === 1 && row.id === 2) throw new Error('predicate')
          return value === 0 || row.id !== 2
        }
      }),
    )
    const before = visible()
    mode.set(1)
    expect(() => visible()).toThrow('predicate')
    expect(ids(toArray(before))).toEqual([1, 2, 3])
    mode.set(2)
    expect(ids(visible.array())).toEqual([1, 3])
    source.insertMany([{ id: 4 }], source.array()[1]!)
    expect(ids(visible.array())).toEqual([1, 4, 3])
  })

  test('reduction tracks conditional reads, recovers from throws and isolates contexts', () => {
    const source = reatomLinkedList({
      create: (id: number) => ({ id }),
      initSnapshot: [[1]],
    })
    const enabled = atom(true)
    const offset = atom(0)
    const fail = atom(false)
    const reduced = reatomListReduce(
      source,
      (row) => {
        if (fail()) throw new Error('reducer')
        return row.id + (enabled() ? offset() : 0)
      },
      {
        initial: { sum: 0 },
        add: (prev, value) => ({ sum: prev.sum + value }),
        remove: (prev, value) => ({ sum: prev.sum - value }),
      },
    )
    const first = reduced()
    offset.set(1)
    expect(reduced().sum).toBe(2)
    enabled.set(false)
    const disabled = reduced()
    offset.set(2)
    expect(reduced()).toBe(disabled)
    source.create(2)
    expect(reduced().sum).toBe(3)
    expect(first.sum).toBe(1)
    fail.set(true)
    expect(() => reduced()).toThrow('reducer')
    fail.set(false)
    expect(reduced().sum).toBe(3)
    context.start(() => {
      expect(reduced().sum).toBe(1)
      expect(reduced()).not.toBe(first)
    })
    expect(reduced().sum).toBe(3)
  })

  test('a clear keeps the cached model of an origin returning in the same tick', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one] = source.createMany([[1], [2]])
    const onClear = vi.fn((state: { size: number }) => state.size)
    const mapped = reatomListMap(source, (row) => ({ id: row.id }), { onClear })
    const before = mapped.array()
    source.clear()
    source.insertMany([one!], null)
    expect(mapped().changes.map(({ kind }) => kind)).toEqual([
      'clear',
      'insert',
    ])
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(onClear).toHaveReturnedWith(2)
    expect(ids(mapped.array())).toEqual([1])
    expect(mapped.array()[0]).toBe(before[0])
  })

  test('a missed clear across ticks reconciles the membership and keeps returning models', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one, two] = source.createMany([[1], [2]])
    const onClear = vi.fn(),
      onRemove = vi.fn()
    const mapped = reatomListMap(source, (row) => ({ id: row.id }), {
      onClear,
      onRemove,
    })
    const [first] = mapped.array()
    source.clear()
    notify()
    source.insertMany([one!], null)
    expect(mapped.array()).toEqual([first])
    expect(onClear).not.toHaveBeenCalled()
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove.mock.lastCall?.[1]).toBe(two)
  })

  test('a derived list that did not change keeps its state', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.create(2)
    const even = reatomListFilter(source, (row) => row.id % 2 === 0)
    const mapped = reatomListMap(even, (row) => ({ id: row.id }))
    const view = reatomListView(mapped, { offset: atom(0), limit: atom(5) })
    const sum = reatomListReduce(even, (row) => row.id)
    const track = subscribe(view)
    const before = { even: even(), mapped: mapped(), sum: sum() }
    source.createMany([[1], [3]])
    notify()
    expect(even()).toBe(before.even)
    expect(mapped()).toBe(before.mapped)
    expect(sum()).toBe(before.sum)
    expect(track).toHaveBeenCalledTimes(1)
    // The kept state is still the base of the next change.
    source.create(4)
    expect(changesSince(before.even.version, even())).toEqual([
      { kind: 'insert', nodes: [source.array()[3]], after: source.array()[0] },
    ])
    expect(changesSince(before.mapped.version, mapped())).toHaveLength(1)
    expect(sum()).toBe(6)
    track.unsubscribe()
  })

  test('changesSince chains same-tick commits and detects cross-tick skips or replacements', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const first = list()
    expect(changesSince(first.version, first)).toEqual([])
    expect(changesSince(undefined, first)).toBeNull()
    const [a] = list.createMany([[1]])
    const second = list()
    expect(changesSince(first.version, second)).toEqual([
      { kind: 'insert', nodes: [a], after: null },
    ])
    const b = list.create(2)
    expect(changesSince(first.version, list())).toEqual([
      { kind: 'insert', nodes: [a], after: null },
      { kind: 'insert', nodes: [b], after: a },
    ])
    notify()
    list.create(3)
    expect(changesSince(first.version, list())).toBeNull()
    list.set(list.initiateFromState([{ id: 4 }]))
    expect(changesSince(second.version, list())).toBeNull()
  })

  test('initiateFromState rejects members of the current list', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const [a, b, c] = list.createMany([[1], [2], [3]])
    for (const node of [a!, b!, c!])
      expect(() => list.initiateFromState([node])).toThrow('already')
    list.remove(a!)
    expect(ids(toArray(list.initiateFromState([a!])))).toEqual([1])
    expect(ids(list.array())).toEqual([2, 3])
    const d = list.create(4)
    expect(() => list.initiateFromState([d])).toThrow('already')
    expect(ids(list.array())).toEqual([2, 3, 4])
  })

  test('mapping hooks describe membership and a returning origin keeps its model', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one, two] = source.createMany([[1], [2]])
    const onCreate = vi.fn(),
      onRemove = vi.fn(),
      onClear = vi.fn()
    const mapped = reatomListMap(source, (row) => ({ id: row.id }), {
      onCreate,
      onRemove,
      onClear,
    })
    const first = mapped.array()[0]!
    source.remove(one!)
    mapped()
    source.insertMany([one!], two!)
    expect(mapped.array()[1]).toBe(first)
    // The returning model is reported as created again.
    expect(onCreate).toHaveBeenCalledTimes(3)
    expect(onCreate).toHaveBeenLastCalledWith(first)
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove).toHaveBeenCalledWith(first, one)
    expect(onClear).not.toHaveBeenCalled()

    // Within one tick a remove and an insert keep the model, like a move.
    const kept = mapped.array()[1]!
    source.remove(one!)
    source.insertMany([one!], null)
    expect(mapped.array()[0]).toBe(kept)
    source.create(3)
    source.create(4)
    mapped()
    expect(onClear).not.toHaveBeenCalled()
    source.clear()
    mapped()
    expect(onClear).toHaveBeenCalledTimes(1)
    // A cleared origin added back keeps its model too.
    source.insertMany([one!], null)
    expect(mapped.array()[0]).toBe(kept)
  })

  test('a map keeps its models to itself, not on the origins', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one] = source.createMany([[1], [2]])
    const before = Object.getOwnPropertySymbols(one!).length
    // Short-lived maps, e.g. one per component mount, over long-lived origins.
    const first = reatomListMap(source, (row) => ({ id: row.id }))
    const second = reatomListMap(source, (row) => ({ id: row.id }))
    const model = first.array()[0]!
    expect(second.array()[0]).not.toBe(model)
    // Nothing is written to the origin, so it can't keep a dead map's models.
    expect(Object.getOwnPropertySymbols(one!)).toHaveLength(before)
    for (const key of Object.getOwnPropertySymbols(one!))
      expect((one as any)[key]).not.toBe(model)
    // A copy of an origin is a different origin.
    source.remove(one!)
    source.insertMany([{ ...one! }], null)
    expect(first.array()[0]).not.toBe(model)
  })

  test('filter handles multi-op same-tick commits, swap fast-path, hidden moves, re-inserts and clear', () => {
    type Row = { id: number; active: boolean }
    const source = reatomLinkedList(
      (id: number, active: boolean): Row => ({ id, active }),
      'filterBatch',
    )
    const [n1, n2, n3, n4, n5] = source.createMany([
      [1, true],
      [2, false],
      [3, true],
      [4, false],
      [5, true],
    ])
    let shouldThrow = false
    const predicate = vi.fn((row: Row) => {
      if (shouldThrow && row.id === 99) throw new Error('boom')
      return row.active
    })
    const visible = reatomListFilter(source, predicate, 'filterBatch.visible')
    const watch = subscribe(visible)
    expect(ids(visible.array())).toEqual([1, 3, 5])

    // Single-op visible swap keeps O(1) swap change without calling predicate.
    predicate.mockClear()
    source.swap(n1!, n5!)
    notify()
    expect(visible().changes).toEqual([{ kind: 'swap', a: n1, b: n5 }])
    expect(ids(visible.array())).toEqual([5, 3, 1])
    expect(predicate).not.toHaveBeenCalled()

    // Swapping two hidden nodes keeps state and skips predicate.
    const beforeHiddenSwap = visible()
    source.swap(n2!, n4!)
    notify()
    expect(visible()).toBe(beforeHiddenSwap)
    expect(predicate).not.toHaveBeenCalled()

    // Multi-op same-tick commit: move/swap hidden nodes, remove & re-insert
    // visible nodes with changed/unchanged predicate results, and insert new nodes.
    source.move(n2!, null)
    source.swap(n4!, n3!)
    n5!.active = false
    source.remove(n5!)
    source.insertMany([n5!], n4!)
    source.remove(n1!)
    source.insertMany([n1!], n3!)
    const n6 = source.create(6, true)
    const n7 = source.create(7, false)
    notify()
    const expected = source.array().filter((row) => row.active)
    expect(visible.array()).toEqual(expected)
    expect(predicate).toHaveBeenCalledTimes(4)
    expect(predicate.mock.calls.map(([row]) => row)).toEqual(
      expect.arrayContaining([n5!, n1!, n6, n7]),
    )
    expect(predicate).not.toHaveBeenCalledWith(n2!)
    expect(predicate).not.toHaveBeenCalledWith(n4!)
    expect(predicate).not.toHaveBeenCalledWith(n3!)

    // Same-tick clear + subsequent inserts emits clear then insert.
    predicate.mockClear()
    source.clear()
    source.createMany([
      [8, false],
      [9, true],
      [10, true],
    ])
    notify()
    expect(visible().changes.map((c) => c.kind)).toEqual(['clear', 'insert'])
    expect(ids(visible.array())).toEqual([9, 10])

    // Clear on an already-empty filter emits only insert.
    source.clear()
    notify()
    expect(visible().size).toBe(0)
    source.clear()
    source.create(11, true)
    notify()
    expect(visible().changes.map((c) => c.kind)).toEqual(['insert'])
    expect(ids(visible.array())).toEqual([11])

    // Throwing predicate during incremental batch leaves prior state intact.
    const beforeThrow = visible()
    watch.unsubscribe()
    shouldThrow = true
    source.create(99, true)
    expect(() => visible()).toThrow('boom')
    expect(ids(toArray(beforeThrow))).toEqual([11])
    shouldThrow = false
    source.create(12, true)
    expect(ids(visible.array())).toEqual([11, 99, 12])
  })

  test('repeated head prepends maintain order without full-list relabeling', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'prependOrder')
    list.create(0)
    const order = getLinkedListOrder(list)
    const initialLabels = order().labels

    for (let i = 1; i <= 300; i++) {
      list.insertMany([{ id: -i }], null)
      expect(order().labels).toBe(initialLabels)
    }
    list.insertMany([{ id: -302 }, { id: -301 }], null)
    expect(order().labels).toBe(initialLabels)

    const nodes = list.array()
    expect(initialLabels.get(nodes[0]!)!).toBeLessThan(0)
    for (let i = 1; i < nodes.length; i++) {
      expect(compareListNodes(list, nodes[i - 1]!, nodes[i]!)).toBe(-1)
    }
  })

  test('lazy order retains labels of removed nodes while compare rejects them', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'lazyOrder')
    const [a, b, c, d] = list.createMany([[1], [2], [3], [4]])
    const order = getLinkedListOrder(list)
    expect(getLinkedListOrder(list)).toBe(order)

    const initialLabels = order().labels
    expect(compareListNodes(list, a!, d!)).toBe(-1)

    list.removeMany([a!, c!])
    const afterRemove = order().labels
    expect(afterRemove).toBe(initialLabels)
    expect(afterRemove.get(a!)!).toBeLessThan(afterRemove.get(b!)!)
    expect(afterRemove.get(b!)!).toBeLessThan(afterRemove.get(c!)!)
    expect(afterRemove.get(c!)!).toBeLessThan(afterRemove.get(d!)!)
    expect(() => compareListNodes(list, a!, b!)).toThrow('present')
    expect(() => compareListNodes(list, c!, d!)).toThrow('present')

    // Re-inserting a removed node updates its label to its new position.
    list.insertMany([a!], d!)
    expect(order().labels.get(a!)!).toBeGreaterThan(order().labels.get(d!)!)
    expect(compareListNodes(list, d!, a!)).toBe(-1)
  })

  test('reatomListMap with cache: false creates fresh models when origins leave and return', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'noCache')
    const [one, two, three] = source.createMany([[1], [2], [3]])
    const allocate = vi.fn((row: { id: number }) => ({ id: row.id }))
    const mapped = reatomListMap(source, allocate, { cache: false })

    const [m1, m2] = mapped.array()
    expect(allocate).toHaveBeenCalledTimes(3)

    // Remove and re-insert across commits creates a fresh model.
    source.remove(one!)
    mapped()
    source.insertMany([one!], null)
    const m1Fresh = mapped.array()[0]!
    expect(m1Fresh).not.toBe(m1)
    expect(mapped.array()[1]).toBe(m2)

    // Remove and re-insert within the same tick creates a fresh model.
    source.remove(one!)
    source.insertMany([one!], null)
    const m1Batch = mapped.array()[0]!
    expect(m1Batch).not.toBe(m1Fresh)

    // Clear and re-insert within the same tick creates a fresh model.
    source.clear()
    source.insertMany([one!, two!], null)
    expect(mapped.array()[0]).not.toBe(m1Batch)
    expect(mapped.array()[1]).not.toBe(m2)

    // Clear and re-insert across commits creates a fresh model.
    const beforeClear = mapped.array()[0]!
    source.clear()
    mapped()
    source.insertMany([one!, two!, three!], null)
    const afterClear = mapped.array()
    expect(afterClear[0]).not.toBe(beforeClear)

    // Missed versions reconcile: survivors keep models, dropped ones are evicted.
    const survivorTwo = afterClear[1]!
    const droppedThree = afterClear[2]!
    source.remove(one!)
    notify()
    source.remove(three!)
    expect(mapped.array()).toEqual([survivorTwo])
    source.insertMany([three!], two!)
    expect(mapped.array()[0]).toBe(survivorTwo)
    expect(mapped.array()[1]).not.toBe(droppedThree)

    // Filter toggle with cache: false creates a fresh model when shown again.
    const showAll = atom(true)
    const visible = reatomListFilter(
      source,
      computed(() => {
        const all = showAll()
        return (row: { id: number }) => all || row.id !== 2
      }),
    )
    const viewMapped = reatomListMap(visible, (row) => ({ id: row.id }), {
      cache: false,
    })
    const initialViewTwo = viewMapped.array()[0]!
    showAll.set(false)
    expect(ids(viewMapped.array())).toEqual([3])
    showAll.set(true)
    expect(ids(viewMapped.array())).toEqual([2, 3])
    expect(viewMapped.array()[0]).not.toBe(initialViewTwo)
  })

  test('float53 order bisection survives 45 repeated inserts without relabeling', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'float53Order')
    const [a, b] = list.createMany([[1], [2]])
    const order = getLinkedListOrder(list)
    const initialLabels = order().labels
    for (let i = 0; i < 45; i++) {
      const [node] = list.insertMany([{ id: i + 3 }], a!)
      expect(compareListNodes(list, a!, node!)).toBe(-1)
      expect(compareListNodes(list, node!, b!)).toBe(-1)
    }
    expect(order().labels).toBe(initialLabels)
  })

  test('reatomListMap on a window preserves distinct nodes for duplicate items', () => {
    const shared = { id: 1 }
    const other = { id: 2 }
    const third = { id: 3 }
    const items = atom([shared, shared, other], 'dupItems')
    let renders = 0
    const rendered = reatomListMap(
      reatomListView(items, { offset: atom(0), limit: atom(Infinity) }),
      (item) => ({ id: item.id, seq: ++renders }),
      'dupRendered',
    )
    const initial = rendered.array()
    expect(initial).toHaveLength(3)
    expect(initial[0]).not.toBe(initial[1])
    expect(renders).toBe(3)

    items.set([shared, shared, other, third])
    const afterAppend = rendered.array()
    expect(afterAppend[0]).toBe(initial[0])
    expect(afterAppend[1]).toBe(initial[1])
    expect(afterAppend[2]).toBe(initial[2])
    expect(afterAppend[3]!.id).toBe(3)
    expect(renders).toBe(4)

    items.set([shared, other, third])
    const afterDrop = rendered.array()
    expect(afterDrop[0]).toBe(initial[0])
    expect(afterDrop[1]).toBe(initial[2])
    expect(afterDrop[2]).toBe(afterAppend[3])
    expect(renders).toBe(4)
  })

  test('per-tick commit chain handles re-entrant subscriber updates cleanly', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'reentrant')
    const mapped = reatomListMap(
      list,
      (row) => ({ id: row.id }),
      'reentrant.map',
    )
    let triggered = false
    const unsubList = list.subscribe((state) => {
      if (!triggered && state.size === 2) {
        triggered = true
        list.create(3)
      }
    })
    const seen: number[][] = []
    const unsubMap = mapped.subscribe((state) => {
      seen.push(ids(toArray(state)))
    })
    list.create(1)
    const afterFirst = list()
    list.create(2)
    notify()
    expect(ids(list.array())).toEqual([1, 2, 3])
    expect(ids(mapped.array())).toEqual([1, 2, 3])
    expect(seen.at(-1)).toEqual([1, 2, 3])
    expect(afterFirst.changes).toEqual([])
    expect(changesSince(afterFirst.version, list())).toBeNull()
    unsubMap()
    unsubList()
  })
})

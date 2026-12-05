import { describe, expect, subscribe, test, vi } from 'test'

import type { Atom } from '../core'
import { atom, computed, context, notify } from '../core'
import { deatomize, reatomFilter, reatomReduce } from '../methods'
import {
  _getLinkedListOrder,
  changesSince,
  reatomLinkedList,
  reatomView,
  reatomVirtual,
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

  test('failed nested batch restores every touched link and version', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'atomic')
    const [a, b, c] = list.createMany([[1], [2], [3]])
    const before = list()
    expect(() =>
      list.batch(() => {
        list.move(c!, null)
        list.remove(a!)
        list.insertMany([{ id: 4 }], b!)
        throw new Error('cancel')
      }),
    ).toThrow('cancel')
    expect(list()).toBe(before)
    expect(ids(toArray(list()))).toEqual([1, 2, 3])
    expect(a![list.LL_PREV]).toBeNull()
    expect(c![list.LL_NEXT]).toBeNull()
    list.create(5)
    expect(ids(list.array())).toEqual([1, 2, 3, 5])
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
    const state = list.reatomMap(allocate, 'state')
    const visible = reatomFilter(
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
    const rendered = visible.reatomMap(render, 'rendered')
    const final = reatomFilter(rendered, (view) => view.row.id % 2 === 1, 'odd')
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
    const mapped = source.reatomMap((row) => {
      if (isBroken && row.id === 3) throw new Error('broken')
      return { id: row.id }
    })
    const models = mapped.array()
    isBroken = true
    source.batch(() => {
      source.clear()
      source.insertMany([one!], null)
      source.create(3)
    })
    expect(() => mapped()).toThrow('broken')
    isBroken = false
    source.batch(() => {
      source.clear()
      source.insertMany([one!], null)
      source.create(3)
    })
    // The failed update put back the model it had dropped with the clear, so
    // the map, which never applied a clear, reconciles and keeps it.
    expect(mapped.array().map(({ id }) => id)).toEqual([1, 3])
    expect(mapped.array()[0]).toBe(models[0])
  })

  test('lazy map reconciles skipped versions without reallocating survivors', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'lazy')
    const [a, b] = list.createMany([[1], [2]])
    const create = vi.fn((row: { id: number }) => ({ id: row.id }))
    const mapped = list.reatomMap(create, 'lazy.map')
    const original = mapped.array()
    list.remove(a!)
    list.create(3)
    list.move(b!, null)
    expect(ids(mapped.array())).toEqual([2, 3])
    expect(mapped.array()[0]).toBe(original[1])
    expect(create).toHaveBeenCalledTimes(3)
  })

  test('pure reduction replays a commit and rebuilds after missed versions', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'reduce')
    const total = (rows: readonly { id: number }[]) =>
      rows.reduce((n, row) => n + row.id, 0)
    const apply = vi.fn((sum: number, change: any) => {
      if (change.kind === 'insert') return sum + total(change.nodes)
      if (change.kind === 'remove') return sum - total(change.nodes)
      return sum
    })
    const rebuild = vi.fn(
      (_previous: number | undefined, state: ReturnType<typeof list>) =>
        toArray(state).reduce((n, row) => n + row.id, 0),
    )
    const sum = reatomReduce(list, { init: () => 0, apply, rebuild }, 'sum')
    const watch = subscribe(sum)
    list.create(2)
    notify()
    const old = sum()
    list.create(3)
    notify()
    expect(sum().state).toBe(5)
    expect(old.state).toBe(2)
    expect(apply).toHaveBeenCalledTimes(2)
    watch.unsubscribe()
    list.create(4)
    list.create(5)
    expect(sum().state).toBe(14)
    expect(rebuild).toHaveBeenCalledTimes(2)
  })

  test('comparison survives inserts, exhausted gaps and moves', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'order')
    const [a, b] = list.createMany([[1], [2]])
    expect(list.compare(a!, b!)).toBe(-1)
    for (let i = 3; i < 70; i++) {
      const [node] = list.insertMany([{ id: i }], a!)
      expect(list.compare(a!, node!)).toBe(-1)
      expect(list.compare(node!, b!)).toBe(-1)
    }
    list.move(b!, null)
    expect(list.compare(a!, b!)).toBe(1)
    list.remove(b!)
    expect(() => list.compare(b!, a!)).toThrow('present')
  })

  test('comparison handles runs larger than the function argument limit', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'largeRun')
    const a = list.create(0),
      b = list.create(1)
    expect(list.compare(a, b)).toBe(-1)
    const nodes = Array.from({ length: 140_000 }, (_, index) => ({
      id: index + 2,
    }))
    const inserted = list.insertMany(nodes, b)
    expect(list.compare(a, inserted.at(-1)!)).toBe(-1)
    expect(list.compare(inserted[0]!, inserted.at(-1)!)).toBe(-1)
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
      list.batch(() => {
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
      })
      const nodes = list.array()
      expect(nodes).toEqual(current())
      for (let i = 1; i < nodes.length; i++) {
        expect(list.compare(nodes[i - 1]!, nodes[i]!)).toBe(-1)
        expect(list.compare(nodes[i]!, nodes[0]!)).toBe(1)
      }
    }
  })

  test('removeMany counts a repeated node once and a failed batch leaves its created node unlinked', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const [a, b, c] = list.createMany([[1], [2], [3]])
    expect(list.removeMany([a!, a!, b!])).toBe(2)
    expect(list().size).toBe(1)
    expect(ids(list.array())).toEqual([3])

    let created: { id: number } | undefined
    expect(() =>
      list.batch(() => {
        created = list.create(4)
        list.remove(c!)
        throw new Error('cancel')
      }),
    ).toThrow('cancel')
    expect(ids(list.array())).toEqual([3])
    expect(created![list.LL_NEXT]).toBeNull()
    expect(list.insertMany([created!], c!)).toEqual([created])
    expect(ids(list.array())).toEqual([3, 4])
  })

  test('a failed batch of random operations restores the links', () => {
    let seed = 7
    const random = (max: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return (seed >>> 12) % max
    }
    const list = reatomLinkedList((id: number) => ({ id }), 'undo')
    const visible = reatomFilter(list, (node) => node.id % 3 !== 0)
    list.createMany(Array.from({ length: 12 }, (_, id) => [id]))
    let nextId = 12

    for (let round = 0; round < 60; round++) {
      const before = list.array()
      const beforeVisible = visible.array()
      expect(() =>
        list.batch(() => {
          // The batch is not committed yet, so the test follows its order.
          let nodes = before.slice()
          for (let step = 0; step < 6; step++) {
            const pick = () => nodes[random(nodes.length)]!
            const kind = nodes.length < 3 ? 0 : random(8)
            if (kind === 0) {
              nodes.push(...list.createMany([[nextId++], [nextId++]]))
            } else if (kind === 1) {
              const after = pick()
              const [node] = list.insertMany([{ id: nextId++ }], after)
              nodes.splice(nodes.indexOf(after) + 1, 0, node!)
            } else if (kind === 2 || kind === 3) {
              const removed = kind === 2 ? [pick()] : [pick(), pick()]
              list.removeMany(removed)
              nodes = nodes.filter((node) => !removed.includes(node))
            } else if (kind === 4) {
              const a = pick()
              const b = pick()
              list.swap(a, b)
              const indexA = nodes.indexOf(a)
              nodes[nodes.indexOf(b)] = a
              nodes[indexA] = b
            } else if (kind === 5) {
              const node = pick()
              list.move(node, null)
              nodes = [node, ...nodes.filter((other) => other !== node)]
            } else if (kind === 6) {
              list.moveMany(nodes.slice(0, 2), nodes.at(-1)!)
              nodes = [...nodes.slice(2), ...nodes.slice(0, 2)]
            } else {
              list.clear()
              nodes = []
            }
          }
          throw new Error('cancel')
        }),
      ).toThrow('cancel')

      const after = list.array()
      expect(after).toEqual(before)
      // The links agree with the order in both directions.
      const state = list()
      expect(state.head).toBe(after[0] ?? null)
      expect(state.tail).toBe(after.at(-1) ?? null)
      after.forEach((node, index) => {
        expect(node[list.LL_PREV]).toBe(after[index - 1] ?? null)
        expect(node[list.LL_NEXT]).toBe(after[index + 1] ?? null)
      })
      expect(visible.array()).toEqual(beforeVisible)

      // Commit something, so every round starts from another order.
      list.swap(after[random(after.length)]!, after[random(after.length)]!)
      list.create(nextId++)
      expect(ids(visible.array())).toEqual(
        ids(list.array()).filter((id) => id % 3 !== 0),
      )
    }
  })

  test('a copy of a mapped node gets its own model', () => {
    const list = reatomLinkedList((row: { id: number }) => row, 'copies')
    const models = list.reatomMap((row) => ({ row }))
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

  test('chained window rejects recomputation inside an in-progress batch', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'batchGuard')
    const mapped = reatomFilter(list, () => true).reatomMap((row) => ({
      id: row.id,
    }))
    const view = reatomView(mapped, { offset: atom(0), limit: atom(10) })
    expect(() =>
      list.batch(() => {
        list.create(1)
        view()
      }),
    ).toThrow('batch')
    expect(list().size).toBe(0)
  })

  test('window lens edits preserve the batching guard through cached derivations', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.createMany([[1], [2], [3]])
    const rows = reatomFilter(source, () => true).reatomMap((row) => ({
      id: row.id,
    }))
    const offset = atom(0)
    const view = reatomView(rows, { offset, limit: atom(2) })
    expect(ids([...view().items])).toEqual([1, 2])
    expect(() =>
      source.batch(() => {
        source.create(4)
        offset.set(1)
        view()
      }),
    ).toThrow('batch')
    expect(ids(source.array())).toEqual([1, 2, 3])
    source.create(5)
    expect(ids([...view().items])).toEqual([2, 3])
  })

  test('mixed positional commits replay their own old order through hidden anchors', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'mixed')
    const [a, hidden, b, c] = source.createMany([[1], [2], [3], [5]])
    const predicate = vi.fn((row: { id: number }) => row.id % 2 === 1)
    const visible = reatomFilter(source, predicate)
    const mapped = visible.reatomMap((row) => ({ id: row.id }))
    const watch = subscribe(mapped.array)
    predicate.mockClear()
    source.batch(() => {
      source.insertMany([{ id: 7 }, { id: 8 }, { id: 9 }], hidden!)
      source.remove(hidden!)
      source.moveMany([b!, c!], a!)
      source.swap(a!, c!)
    })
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
    const visible = reatomFilter(source, (row) => row.id % 3 !== 0)
    const mapped = visible.reatomMap((row) => ({ id: row.id }))
    const watch = subscribe(mapped.array)
    let reference: ReturnType<typeof source.array> = []
    for (let commit = 0; commit < 150; commit++) {
      source.batch(() => {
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
      })
      notify()
      expect(source.array()).toEqual(reference)
      expect(ids(mapped.array())).toEqual(
        ids(reference).filter((id) => id % 3 !== 0),
      )
      let previous = null
      for (const node of visible.array()) {
        expect(node[visible.LL_PREV]).toBe(previous)
        expect(visible.has(node)).toBe(true)
        if (previous) expect(visible.compare(previous, node)).toBe(-1)
        previous = node
      }
    }
    watch.unsubscribe()
  })

  test('predicate changes emit membership transitions without moving survivors', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'membership')
    source.createMany([[1], [2], [3], [4], [5]])
    const mode = atom(0)
    const visible = reatomFilter(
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
    const visible = reatomFilter(source, () => true)
    const allocate = vi.fn((row: { id: number }) => ({ id: row.id }))
    const mapped = visible.reatomMap(allocate)
    const reduced = reatomReduce(mapped, {
      init: () => 0,
      apply: (sum, change) =>
        change.kind === 'insert'
          ? change.nodes.reduce((sum, row) => sum + row.id, sum)
          : change.kind === 'remove'
            ? change.nodes.reduce((sum, row) => sum - row.id, sum)
            : change.kind === 'clear'
              ? 0
              : sum,
      rebuild: (_previous, state) =>
        toArray(state).reduce((sum, row) => sum + row.id, 0),
    })
    const first = source.create(1)
    const original = mapped.array()[0]
    expect(reduced().state).toBe(1)
    source.clear()
    expect(reduced().state).toBe(0)
    source.insertMany([first], null)
    expect(mapped.array()[0]).toBe(original)
    expect(reduced().state).toBe(1)
    expect(allocate).toHaveBeenCalledTimes(1)
    source.set(source.initiateFromState([{ id: 2 }]))
    expect(ids(mapped.array())).toEqual([2])
    expect(reduced().state).toBe(2)
    source.set(source.initiateFromState([{ id: 3 }]))
    expect(ids(mapped.array())).toEqual([3])
    expect(reduced().state).toBe(3)
  })

  test('failed factory and independent nested list commits leave valid links', () => {
    let fail = false
    const source = reatomLinkedList((id: number) => {
      if (fail && id === 3) throw new Error('factory')
      return { id }
    })
    const other = reatomLinkedList((id: number) => ({ id }))
    source.create(1)
    const before = source()
    fail = true
    expect(() => source.createMany([[2], [3]])).toThrow('factory')
    expect(source()).toBe(before)
    expect(ids(source.array())).toEqual([1])
    expect(() =>
      source.batch(() => {
        try {
          source.createMany([[2], [3]])
        } catch {
          /* the joined batch must still abort */
        }
        source.create(4)
      }),
    ).toThrow('factory')
    expect(source()).toBe(before)
    expect(ids(source.array())).toEqual([1])
    expect(() =>
      source.batch(() => {
        source.create(4)
        other.createMany([[5], [6]])
        throw new Error('outer')
      }),
    ).toThrow('outer')
    expect(ids(source.array())).toEqual([1])
    expect(ids(other.array())).toEqual([5, 6])
  })

  test('foreign context membership is false and fresh nodes remain independent', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [a, b] = source.createMany([[1], [2]])
    const visible = reatomFilter(source, () => true)
    visible()
    context.start(() => {
      const [c, d] = source.createMany([[3], [4]])
      expect(source.has(a!)).toBe(false)
      expect(visible.has(b!)).toBe(false)
      expect(source.compare(c!, d!)).toBe(-1)
      expect(() => source.move(a!, null)).toThrow()
    })
    expect(ids(source.array())).toEqual([1, 2])
    expect(source.compare(a!, b!)).toBe(-1)
  })

  test('failed derivations restore output links and recover on the next source change', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.create(1)
    let fail = false
    const mapped = source.reatomMap((row) => {
      if (fail && row.id === 3) throw new Error('mapper')
      return { id: row.id }
    })
    const before = mapped()
    source.createMany([[2], [3]])
    fail = true
    expect(() => mapped()).toThrow('mapper')
    expect(ids(toArray(before))).toEqual([1])
    fail = false
    source.create(4)
    expect(ids(mapped.array())).toEqual([1, 2, 3, 4])
  })

  test('derived sources are readonly and work with readonly consumers', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const visible = reatomFilter(source, () => true)
    const mapped = visible.reatomMap((row) => ({ value: atom(row.id) }))
    source.create(1)
    expect(deatomize(mapped)).toEqual([{ value: 1 }])
    reatomVirtual(visible, { itemSize: 26 })
  })

  test('positional edits use the correct window fallback and clamp after clear', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.createMany(Array.from({ length: 40 }, (_, id) => [id]))
    const offset = atom(17)
    const view = reatomView(source, { offset, limit: atom(5) })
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
    const visible = reatomFilter(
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

  test('reducer callbacks are untracked, context-local and recover without mutating old results', () => {
    const source = reatomLinkedList({
      create: (id: number) => ({ id }),
      initSnapshot: [[1]],
    })
    const incidental = atom(0)
    const init = vi.fn(() => ({ sum: 0 }))
    let fail = false
    const reduced = reatomReduce(source, {
      init,
      apply: (previous, change) => {
        incidental()
        if (fail) throw new Error('reducer')
        return {
          sum:
            previous.sum + (change.kind === 'insert' ? change.nodes[0]!.id : 0),
        }
      },
      rebuild: (_, state) => ({
        sum: toArray(state).reduce((sum, row) => sum + row.id, 0),
      }),
    })
    const first = reduced()
    incidental.set(1)
    expect(reduced()).toBe(first)
    source.create(2)
    expect(reduced().state.sum).toBe(3)
    expect(first.state.sum).toBe(1)
    const good = reduced()
    source.create(3)
    fail = true
    expect(() => reduced()).toThrow('reducer')
    expect(good.state.sum).toBe(3)
    source.create(4)
    fail = false
    expect(reduced().state.sum).toBe(10)
    context.start(() => {
      expect(reduced().state.sum).toBe(1)
      expect(reduced().state).not.toBe(first.state)
    })
    expect(init).toHaveBeenCalledTimes(2)
  })

  test('a clear keeps the cached model of an origin returning in the same commit', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one] = source.createMany([[1], [2]])
    const onClear = vi.fn((state: { size: number }) => state.size)
    const mapped = source.reatomMap((row) => ({ id: row.id }), { onClear })
    const before = mapped.array()
    source.batch(() => {
      source.clear()
      source.insertMany([one!], null)
    })
    expect(mapped().changes.map(({ kind }) => kind)).toEqual([
      'clear',
      'insert',
    ])
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(onClear).toHaveReturnedWith(2)
    expect(ids(mapped.array())).toEqual([1])
    expect(mapped.array()[0]).toBe(before[0])
  })

  test('a missed clear reconciles the membership and keeps returning models', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one, two] = source.createMany([[1], [2]])
    const onClear = vi.fn(),
      onRemove = vi.fn()
    const mapped = source.reatomMap((row) => ({ id: row.id }), {
      onClear,
      onRemove,
    })
    const [first] = mapped.array()
    source.clear()
    source.insertMany([one!], null)
    expect(mapped.array()).toEqual([first])
    expect(onClear).not.toHaveBeenCalled()
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(onRemove.mock.lastCall?.[1]).toBe(two)
  })

  test('a derived list that did not change keeps its state', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.create(2)
    const even = reatomFilter(source, (row) => row.id % 2 === 0)
    const mapped = even.reatomMap((row) => ({ id: row.id }))
    const view = reatomView(mapped, { offset: atom(0), limit: atom(5) })
    const sum = reatomReduce(even, {
      init: () => 0,
      apply: (sum, change) =>
        change.kind === 'insert'
          ? change.nodes.reduce((sum, row) => sum + row.id, sum)
          : sum,
      rebuild: (_, state) => toArray(state).reduce((n, row) => n + row.id, 0),
    })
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
    expect(sum().state).toBe(6)
    track.unsubscribe()
  })

  test('changesSince tells the next commit from a skipped or replaced one', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const first = list()
    expect(changesSince(first.version, first)).toEqual([])
    expect(changesSince(undefined, first)).toBeNull()
    const [a] = list.createMany([[1]])
    const second = list()
    expect(changesSince(first.version, second)).toEqual([
      { kind: 'insert', nodes: [a], after: null },
    ])
    list.create(2)
    expect(changesSince(first.version, list())).toBeNull()
    list.set(list.initiateFromState([{ id: 3 }]))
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
    list.batch(() => {
      const d = list.create(4)
      expect(() => list.initiateFromState([d])).toThrow('already')
    })
    expect(ids(list.array())).toEqual([2, 3, 4])
  })

  test('mapping hooks describe membership and a returning origin keeps its model', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    const [one, two] = source.createMany([[1], [2]])
    const onCreate = vi.fn(),
      onRemove = vi.fn(),
      onClear = vi.fn()
    const mapped = source.reatomMap((row) => ({ id: row.id }), {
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

    // Within one commit a remove and an insert keep the model, like a move.
    const kept = mapped.array()[1]!
    source.batch(() => {
      source.remove(one!)
      source.insertMany([one!], null)
    })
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
    const first = source.reatomMap((row) => ({ id: row.id }))
    const second = source.reatomMap((row) => ({ id: row.id }))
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

  test('a failed map update does not cache the models it made', () => {
    const source = reatomLinkedList((id: number) => ({ id }))
    source.create(1)
    let isBroken = true
    const allocate = vi.fn((row: { id: number }) => {
      if (isBroken && row.id === 3) throw new Error('broken')
      return { id: row.id }
    })
    const mapped = source.reatomMap(allocate)
    mapped()
    const two = source.create(2)
    source.create(3)
    expect(() => mapped()).toThrow('broken')
    isBroken = false
    source.create(4)
    expect(ids(mapped.array())).toEqual([1, 2, 3, 4])
    // The model made for `two` by the failed update was not kept.
    expect(allocate).toHaveBeenCalledTimes(6)
    expect(allocate).toHaveBeenNthCalledWith(4, two)
  })

  test('filter handles multi-op batches, swap fast-path, hidden moves, re-inserts and clear', () => {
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
    const visible = reatomFilter(source, predicate, 'filterBatch.visible')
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

    // Multi-op batch: move/swap hidden nodes, remove & re-insert visible nodes
    // with changed/unchanged predicate results, and insert new nodes.
    let n6: ReturnType<typeof source.create>
    let n7: ReturnType<typeof source.create>
    source.batch(() => {
      source.move(n2!, null)
      source.swap(n4!, n3!)
      n5!.active = false
      source.remove(n5!)
      source.insertMany([n5!], n4!)
      source.remove(n1!)
      source.insertMany([n1!], n3!)
      n6 = source.create(6, true)
      n7 = source.create(7, false)
    })
    notify()
    const expected = source.array().filter((row) => row.active)
    expect(visible.array()).toEqual(expected)
    expect(predicate).toHaveBeenCalledTimes(4)
    expect(predicate.mock.calls.map(([row]) => row)).toEqual(
      expect.arrayContaining([n5!, n1!, n6!, n7!]),
    )
    expect(predicate).not.toHaveBeenCalledWith(n2!)
    expect(predicate).not.toHaveBeenCalledWith(n4!)
    expect(predicate).not.toHaveBeenCalledWith(n3!)

    // Batch with clear + subsequent inserts emits clear then insert.
    predicate.mockClear()
    source.batch(() => {
      source.clear()
      source.createMany([
        [8, false],
        [9, true],
        [10, true],
      ])
    })
    notify()
    expect(visible().changes.map((c) => c.kind)).toEqual(['clear', 'insert'])
    expect(ids(visible.array())).toEqual([9, 10])

    // Clear on an already-empty filter emits only insert.
    source.clear()
    notify()
    expect(visible().size).toBe(0)
    source.batch(() => {
      source.clear()
      source.create(11, true)
    })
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
    const order = _getLinkedListOrder(list)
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
      expect(list.compare(nodes[i - 1]!, nodes[i]!)).toBe(-1)
    }
  })

  test('lazy order retains labels of removed nodes while compare rejects them', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'lazyOrder')
    const [a, b, c, d] = list.createMany([[1], [2], [3], [4]])
    const order = _getLinkedListOrder(list)
    expect(_getLinkedListOrder(list)).toBe(order)

    const initialLabels = order().labels
    expect(list.compare(a!, d!)).toBe(-1)

    list.removeMany([a!, c!])
    const afterRemove = order().labels
    expect(afterRemove).toBe(initialLabels)
    expect(afterRemove.get(a!)!).toBeLessThan(afterRemove.get(b!)!)
    expect(afterRemove.get(b!)!).toBeLessThan(afterRemove.get(c!)!)
    expect(afterRemove.get(c!)!).toBeLessThan(afterRemove.get(d!)!)
    expect(() => list.compare(a!, b!)).toThrow('present')
    expect(() => list.compare(c!, d!)).toThrow('present')

    // Re-inserting a removed node updates its label to its new position.
    list.insertMany([a!], d!)
    expect(order().labels.get(a!)!).toBeGreaterThan(order().labels.get(d!)!)
    expect(list.compare(d!, a!)).toBe(-1)
  })

  test('reatomMap with cache: false creates fresh models when origins leave and return', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'noCache')
    const [one, two, three] = source.createMany([[1], [2], [3]])
    const allocate = vi.fn((row: { id: number }) => ({ id: row.id }))
    const mapped = source.reatomMap(allocate, { cache: false })

    const [m1, m2] = mapped.array()
    expect(allocate).toHaveBeenCalledTimes(3)

    // Remove and re-insert across commits creates a fresh model.
    source.remove(one!)
    mapped()
    source.insertMany([one!], null)
    const m1Fresh = mapped.array()[0]!
    expect(m1Fresh).not.toBe(m1)
    expect(mapped.array()[1]).toBe(m2)

    // Remove and re-insert within the same batch creates a fresh model.
    source.batch(() => {
      source.remove(one!)
      source.insertMany([one!], null)
    })
    const m1Batch = mapped.array()[0]!
    expect(m1Batch).not.toBe(m1Fresh)

    // Clear and re-insert within the same batch creates a fresh model.
    source.batch(() => {
      source.clear()
      source.insertMany([one!, two!], null)
    })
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
    source.remove(three!)
    expect(mapped.array()).toEqual([survivorTwo])
    source.insertMany([three!], two!)
    expect(mapped.array()[0]).toBe(survivorTwo)
    expect(mapped.array()[1]).not.toBe(droppedThree)

    // Filter toggle with cache: false creates a fresh model when shown again.
    const showAll = atom(true)
    const visible = reatomFilter(
      source,
      computed(() => {
        const all = showAll()
        return (row: { id: number }) => all || row.id !== 2
      }),
    )
    const viewMapped = visible.reatomMap((row) => ({ id: row.id }), {
      cache: false,
    })
    const initialViewTwo = viewMapped.array()[0]!
    showAll.set(false)
    expect(ids(viewMapped.array())).toEqual([3])
    showAll.set(true)
    expect(ids(viewMapped.array())).toEqual([2, 3])
    expect(viewMapped.array()[0]).not.toBe(initialViewTwo)
  })

  test('reatomMap with cache: false rolls back cache mutations on throw', () => {
    const source = reatomLinkedList((id: number) => ({ id }), 'noCacheRollback')
    const [one, two] = source.createMany([[1], [2]])
    let failOn3 = false
    const mapped = source.reatomMap(
      (row) => {
        if (failOn3 && row.id === 3) throw new Error('broken')
        return { id: row.id }
      },
      { cache: false },
    )
    const [m1, m2] = mapped.array()

    // Failed clear + insert keeps prior models intact.
    failOn3 = true
    source.batch(() => {
      source.clear()
      source.insertMany([one!], null)
      source.create(3)
    })
    expect(() => mapped()).toThrow('broken')
    failOn3 = false
    source.insertMany([two!], one!)
    // Missed version reconciles against prior committed state, keeping m1 and m2.
    expect(mapped.array()[0]).toBe(m1)
    expect(mapped.array()[1]).toBe(m2)

    // Failed remove + insert restores evicted model on rollback.
    failOn3 = true
    source.batch(() => {
      source.remove(one!)
      source.create(3)
    })
    expect(() => mapped()).toThrow('broken')
    failOn3 = false
    source.insertMany([one!], null)
    expect(mapped.array()[0]).toBe(m1)
    expect(mapped.array()[1]).toBe(m2)
  })
})

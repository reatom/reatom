import { describe, expect, subscribe, test } from 'test'

import { atom, computed, context, notify } from '../../core'
import { withConnectHook } from '../../extensions'
import { wrap } from '../../methods'
import { reatomIndexPagination, withPagination } from '../pagination/index'
import { getListNext, reatomListFilter, reatomListMap } from './index'
import { linksOf } from './linkedList'
import { reatomLinkedList } from './reatomLinkedList'
import { reatomListVirtual } from './reatomListVirtual'

interface Row {
  id: number
  size?: number
}

const createRows = (count: number): Array<Row> =>
  Array.from({ length: count }, (_, id) => ({ id }))

const setup = (
  count: number,
  options: { viewportSize?: number; overscan?: number } = {},
) => {
  const rows = atom(createRows(count), 'rows')
  const virtual = reatomListVirtual(
    rows,
    { itemSize: 10, viewportSize: 30, overscan: 0, ...options },
    'virtual',
  )
  const ids = () => virtual.items().map(({ id }) => id)
  return { rows, virtual, ids }
}

describe('window', () => {
  test('renders the items that intersect the viewport', () => {
    const { virtual, ids } = setup(100)
    expect(ids()).toEqual([0, 1, 2])
    virtual.scrollTo(25)
    expect(ids()).toEqual([2, 3, 4, 5])
    expect(virtual().offset).toBe(2)
    expect(virtual().size).toBe(100)
  })

  test('overscan adds items on both sides', () => {
    const { virtual, ids } = setup(100, { overscan: 2 })
    virtual.scrollTo(50)
    expect(ids()).toEqual([3, 4, 5, 6, 7, 8, 9])
    virtual.scrollTo(0)
    expect(ids()).toEqual([0, 1, 2, 3, 4])
  })

  test('padding and total size stand in for the hidden items', () => {
    const { virtual } = setup(100)
    virtual.scrollTo(25)
    expect(virtual.totalSize()).toBe(1000)
    expect(virtual.padding()).toEqual({ before: 20, after: 940 })
  })

  test('sticky inset is the rendered overflow of the viewport', () => {
    const { virtual } = setup(100, { overscan: 1 })
    expect(virtual.stickyInset()).toBe(-10)
    virtual.scrollTo(50)
    expect(virtual.stickyInset()).toBe(-20)
    const { virtual: short } = setup(2)
    expect(short.stickyInset()).toBe(0)
  })

  test('the viewport size drives the window', () => {
    const { virtual, ids } = setup(100, { viewportSize: 0 })
    expect(ids()).toEqual([])
    virtual.viewportSize.set(20)
    expect(ids()).toEqual([0, 1])
  })

  test('the rendered items notify only when they change', () => {
    const { virtual, rows } = setup(10)
    const track = subscribe(virtual.items)
    rows.set([...rows(), { id: 10 }])
    notify()
    expect(track).toHaveBeenCalledTimes(1)
    virtual.scrollTo(10)
    notify()
    expect(track).toHaveBeenCalledTimes(2)
  })
})

describe('scroll offset', () => {
  test('is clamped to the scrollable range', () => {
    const { virtual, rows, ids } = setup(10)
    virtual.scrollTo(-5)
    expect(virtual.scrollOffset()).toBe(0)
    virtual.scrollTo(Infinity)
    expect(virtual.scrollOffset()).toBe(70)
    expect(ids()).toEqual([7, 8, 9])
    rows.set(rows().slice(0, 5))
    expect(virtual.scrollOffset()).toBe(20)
  })

  test('NaN throws with the field and the name', () => {
    const { virtual } = setup(10)
    expect(() => virtual.scrollTo(NaN)).toThrow(
      'The "offset" of the virtual "virtual" should be a number, received "NaN".',
    )
  })

  test('stickToEnd follows new items until a scroll away', () => {
    const { virtual, rows, ids } = setup(5)
    virtual.stickToEnd.set(true)
    expect(ids()).toEqual([2, 3, 4])
    rows.set([...rows(), { id: 5 }, { id: 6 }])
    expect(ids()).toEqual([4, 5, 6])
    virtual.scrollToIndex(0)
    expect(virtual.stickToEnd()).toBe(false)
    expect(ids()).toEqual([0, 1, 2])
  })

  test('turning stickToEnd off keeps the position', () => {
    const { virtual, rows } = setup(5)
    virtual.stickToEnd.set(true)
    rows.set([...rows(), { id: 5 }])
    expect(virtual.scrollOffset()).toBe(30)
    virtual.stickToEnd.set(false)
    expect(virtual.scrollOffset()).toBe(30)
  })

  test('stickToEnd accepts an external atom', () => {
    const following = atom(true)
    const virtual = reatomListVirtual(atom(createRows(10)), {
      itemSize: 10,
      viewportSize: 30,
      stickToEnd: following,
    })
    expect(virtual.stickToEnd).toBe(following)
    expect(virtual.scrollOffset()).toBe(70)
  })
})

describe('scrollToIndex', () => {
  test('aligns like scrollIntoView', () => {
    const { virtual } = setup(100)
    virtual.scrollToIndex(10)
    expect(virtual.scrollOffset()).toBe(100)
    virtual.scrollToIndex(20, 'end')
    expect(virtual.scrollOffset()).toBe(180)
    virtual.scrollToIndex(50, 'center')
    expect(virtual.scrollOffset()).toBe(490)
  })

  test('nearest scrolls the least distance and keeps a visible item', () => {
    const { virtual } = setup(100)
    virtual.scrollTo(100)
    virtual.scrollToIndex(11, 'nearest')
    expect(virtual.scrollOffset()).toBe(100)
    virtual.scrollToIndex(15, 'nearest')
    expect(virtual.scrollOffset()).toBe(130)
    virtual.scrollToIndex(2, 'nearest')
    expect(virtual.scrollOffset()).toBe(20)
  })

  test('clamps the index and the target', () => {
    const { virtual } = setup(10)
    virtual.scrollToIndex(99)
    expect(virtual.scrollOffset()).toBe(70)
    const { virtual: empty } = setup(0)
    empty.scrollToIndex(3)
    expect(empty.scrollOffset()).toBe(0)
  })
})

describe('scrollToItem', () => {
  test('aligns a present array item and ignores a missing item', () => {
    const { rows, virtual } = setup(100)
    virtual.scrollToItem(rows()[10]!)
    expect(virtual.scrollOffset()).toBe(100)
    virtual.scrollToItem(rows()[20]!, 'end')
    expect(virtual.scrollOffset()).toBe(180)
    virtual.scrollToItem(rows()[50]!, 'center')
    expect(virtual.scrollOffset()).toBe(490)

    virtual.scrollTo(100)
    virtual.scrollToItem(rows()[11]!, 'nearest')
    expect(virtual.scrollOffset()).toBe(100)
    virtual.scrollToItem(rows()[15]!, 'nearest')
    expect(virtual.scrollOffset()).toBe(130)
    virtual.scrollToItem(rows()[2]!, 'nearest')
    expect(virtual.scrollOffset()).toBe(20)

    virtual.scrollToItem({ id: 999 })
    expect(virtual.scrollOffset()).toBe(20)
  })

  test('aligns a linked list node, unsets stickToEnd, and ignores removed nodes', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'scrollToItemList')
    const nodes = list.createMany(Array.from({ length: 100 }, (_, id) => [id]))
    const virtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 30,
      overscan: 0,
      stickToEnd: atom(true),
    })
    expect(virtual.scrollOffset()).toBe(970)
    virtual.scrollToItem(nodes[25]!, 'center')
    expect(virtual.stickToEnd()).toBe(false)
    expect(virtual.scrollOffset()).toBe(240)

    const removed = nodes[40]!
    list.remove(removed)
    virtual.scrollToItem(removed, 'start')
    expect(virtual.scrollOffset()).toBe(240)
  })
})

describe('uniform grids', () => {
  test('keeps a restored item in the middle of a row through reflow', () => {
    const columns = atom(5)
    const items = atom(createRows(403))
    const grid = reatomListVirtual(items, {
      columns,
      itemSize: 100,
      viewportSize: 250,
    })
    grid.scrollTo(4007)
    const anchor = grid.captureAnchor()!
    columns.set(3)
    grid.scrollTo(100)
    grid.restoreAnchor(anchor)
    expect(grid.captureAnchor()).toEqual(anchor)
    columns.set(5)
    expect(grid.scrollOffset()).toBe(4007)
    items.set([items()[0]!, ...items()])
    grid.restoreAnchor(anchor)
    expect(grid.captureAnchor()).toEqual({ ...anchor, index: 201 })
  })

  test('keeps an anchor that temporarily moves into the first row', () => {
    const columns = atom(5)
    const grid = reatomListVirtual(atom(createRows(50)), {
      columns,
      itemSize: 100,
      viewportSize: 200,
    })
    grid.scrollTo(100)
    columns.set(6)
    expect(grid.scrollOffset()).toBe(0)
    columns.set(5)
    expect(grid.scrollOffset()).toBe(100)
  })

  test('a fractional pitch keeps exact row boundaries on the correct side', () => {
    const columns = atom(5)
    const itemSize = atom(100)
    const grid = reatomListVirtual(atom(createRows(403)), {
      columns,
      itemSize,
      viewportSize: 220,
      overscan: 0,
    })
    grid.scrollTo(1900)
    const anchor = grid.captureAnchor()
    columns.set(3)
    itemSize.set(110.01)
    expect(grid.captureAnchor()).toEqual(anchor)
    expect(grid().offset).toBe(93)
    grid.scrollTo(31 * 110.01 - 0.001)
    expect(grid().offset).toBe(90)
    grid.scrollTo(0)
    grid.viewportSize.set(49 * 110.01)
    expect(grid.items()).toHaveLength(49 * 3)
  })

  test('keeps an item and its pixel offset through repeated column changes', () => {
    const items = atom(createRows(403))
    const columns = atom(5)
    const height = atom(100)
    const virtual = reatomListVirtual(items, {
      columns,
      itemSize: height,
      viewportSize: 250,
      overscan: 2,
    })
    virtual.scrollTo(4007.5)
    const anchor = virtual.captureAnchor()
    expect(anchor).toEqual({ item: items()[200], index: 200, offset: 7.5 })
    for (const count of [3, 6, 4, 7, 5]) {
      columns.set(count)
      height.set(500 / count)
      expect(virtual.scrollOffset()).toBe(
        Math.floor(200 / count) * height() + 7.5,
      )
      expect(virtual.captureAnchor()).toEqual(anchor)
      expect(virtual().offset % count).toBe(0)
    }
    virtual.scrollToIndex(402)
    expect(virtual.totalSize()).toBe(8100)
    expect(virtual().offset).toBe(380)
    expect(virtual.items()).toEqual(items().slice(380))
    expect(virtual.padding()).toEqual({ before: 7600, after: 0 })
    virtual.restoreAnchor(anchor!)
    expect(virtual.scrollOffset()).toBe(4007.5)
  })

  test('linked grids navigate by item and anchor by identity after a prepend', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const nodes = list.createMany(Array.from({ length: 100 }, (_, id) => [id]))
    const columns = atom(4)
    const virtual = reatomListVirtual(list, {
      columns,
      itemSize: 20,
      viewportSize: 60,
    })
    virtual.scrollToItem(nodes[51]!)
    expect(virtual.scrollOffset()).toBe(240)
    expect(virtual.captureAnchor()!.item).toBe(nodes[48])
    columns.set(5)
    expect(virtual.scrollOffset()).toBe(180)
    list.insertMany([{ id: -2 }, { id: -1 }], null)
    expect(virtual.scrollOffset()).toBe(200)
    expect(virtual.captureAnchor()!.item).toBe(nodes[48])
  })

  test('rejects invalid grid dimensions and nonuniform measurements', () => {
    const items = atom(createRows(10))
    for (const columns of [0, -1, 1.5, Infinity])
      expect(() => reatomListVirtual(items, { columns, itemSize: 10 })).toThrow(
        /columns/,
      )
    const grid = reatomListVirtual(items, { columns: 2, itemSize: 10 })
    expect(() => grid.measure(items()[0]!, 12)).toThrow(/uniform/)
    expect(() =>
      reatomListVirtual(items, { columns: 2, itemSize: () => 10 })(),
    ).toThrow(/uniform/)
  })
})

describe('sizes', () => {
  test('a uniform number atom updates extents, padding and index alignment', () => {
    const rowHeight = atom(26, 'reactiveSize.rowHeight')
    const virtual = reatomListVirtual(atom(createRows(10)), {
      itemSize: rowHeight,
      viewportSize: 52,
      overscan: 0,
    })
    expect(virtual.totalSize()).toBe(260)
    expect(virtual.items().map(({ id }) => id)).toEqual([0, 1])
    expect(virtual.padding()).toEqual({ before: 0, after: 208 })
    rowHeight.set(36)
    expect(virtual.totalSize()).toBe(360)
    expect(virtual.padding()).toEqual({ before: 0, after: 288 })
    virtual.scrollToIndex(4)
    expect(virtual.scrollOffset()).toBe(144)
    expect(virtual.items().map(({ id }) => id)).toEqual([4, 5])
    expect(virtual.padding()).toEqual({ before: 144, after: 144 })
  })

  test('reactive uniform geometry never scans source item slots on append', () => {
    let itemReads = 0
    const observe = (items: Row[]) =>
      new Proxy(items, {
        get(target, key, receiver) {
          if (typeof key === 'string' && /^\d+$/.test(key)) itemReads++
          return Reflect.get(target, key, receiver)
        },
      })
    const initial = createRows(10_000),
      rows = atom(observe(initial), 'arithmetic.rows'),
      rowHeight = atom(26, 'arithmetic.rowHeight')
    const virtual = reatomListVirtual(rows, {
      itemSize: rowHeight,
      viewportSize: 100,
    })
    const watch = subscribe(virtual.totalSize)
    expect(virtual.totalSize()).toBe(260_000)
    rowHeight.set(36)
    notify()
    expect(virtual.totalSize()).toBe(360_000)
    rows.set(observe([...initial, { id: 10_000 }]))
    notify()
    expect(virtual.totalSize()).toBe(360_036)
    virtual.scrollToIndex(9000)
    expect(virtual.scrollOffset()).toBe(324_000)
    expect(itemReads).toBe(0)
    watch.unsubscribe()
  })

  test('zero-argument ordinary callbacks remain per-item estimates', () => {
    const rows = atom(createRows(3)),
      rowHeight = atom(26)
    let estimates = 0
    const itemSize = () => {
      estimates++
      return rowHeight()
    }
    expect(itemSize.length).toBe(0)
    const virtual = reatomListVirtual(rows, { itemSize })
    expect(virtual.totalSize()).toBe(78)
    expect(estimates).toBe(3)
    rowHeight.set(36)
    expect(virtual.totalSize()).toBe(108)
    expect(estimates).toBe(6)
    rows.set([...rows(), { id: 3 }])
    expect(virtual.totalSize()).toBe(144)
    expect(estimates).toBe(10)
  })

  test('reactive uniform sizes validate lazily and recover after invalid values', () => {
    const rowHeight = atom(0, 'invalid.rowHeight')
    const virtual = reatomListVirtual(
      atom(createRows(1)),
      { itemSize: rowHeight },
      'reactive',
    )
    for (const invalid of [0, -1, Infinity, NaN]) {
      rowHeight.set(invalid)
      expect(() => virtual.totalSize()).toThrow(
        `The "itemSize" of the virtual "reactive" should be a positive number, received "${invalid}".`,
      )
    }
    rowHeight.set(26)
    expect(virtual.totalSize()).toBe(26)
  })

  test('uniform size edits preserve measured overrides and update unmeasured defaults', () => {
    const rows = atom(createRows(3)),
      rowHeight = atom(26),
      virtual = reatomListVirtual(rows, { itemSize: rowHeight })
    virtual.measure(rows()[0]!, 26) // Exact estimates are not explicit overrides.
    rowHeight.set(36)
    expect(virtual.totalSize()).toBe(108)
    virtual.measure(rows()[0]!, 40)
    expect(virtual.totalSize()).toBe(112)
    rowHeight.set(26)
    expect(virtual.totalSize()).toBe(92)
    rowHeight.set(36)
    expect(virtual.totalSize()).toBe(112)
    virtual.measure(rows()[0]!, 36)
    expect(virtual.totalSize()).toBe(108)
  })

  test('an itemSize function estimates every item', () => {
    const sizes = [10, 20, 30, 40, 50]
    const rows = atom(sizes.map((size, id): Row => ({ id, size })))
    const virtual = reatomListVirtual(rows, {
      itemSize: (row) => row.size!,
      viewportSize: 25,
      overscan: 0,
    })
    expect(virtual.totalSize()).toBe(150)
    virtual.scrollTo(15)
    expect(virtual.items().map(({ id }) => id)).toEqual([1, 2])
    expect(virtual.padding()).toEqual({ before: 10, after: 90 })
    virtual.scrollToIndex(3)
    expect(virtual.scrollOffset()).toBe(60)
  })

  test('measure corrects the estimate by item identity', () => {
    const { virtual, rows } = setup(10)
    const [first] = rows()
    virtual.measure(first!, 10)
    expect(virtual.totalSize()).toBe(100)
    virtual.measure(first!, 25)
    expect(virtual.totalSize()).toBe(115)
    rows.set([...rows()].reverse())
    expect(virtual.padding().after).toBe(115 - 30)
  })

  test('a size change above the viewport keeps the visible items in place', () => {
    const { virtual, rows, ids } = setup(100, { overscan: 3 })
    virtual.scrollTo(50)
    const visible = ids().slice(3)
    virtual.measure(rows()[2]!, 30)
    expect(virtual.scrollOffset()).toBe(70)
    virtual.measure(rows()[6]!, 30)
    expect(virtual.scrollOffset()).toBe(70)
    expect(ids().slice(3, 6)).toEqual(visible.slice(0, 3))
  })

  test('a measurement outside the rendered window anchors too', () => {
    const { virtual, rows, ids } = setup(100)
    virtual.scrollTo(500)
    const visible = ids()
    virtual.measure(rows()[2]!, 30)
    expect(virtual.scrollOffset()).toBe(520)
    expect(ids()).toEqual(visible)
    virtual.measure(rows()[2]!, 4)
    expect(virtual.scrollOffset()).toBe(494)
    expect(ids()).toEqual(visible)
  })

  test('measurements of rendered items apply incrementally without re-estimating', () => {
    const rows = atom(createRows(5))
    let estimates = 0
    const virtual = reatomListVirtual(rows, {
      viewportSize: 50,
      itemSize: () => {
        estimates++
        return 10
      },
    })
    expect(virtual.totalSize()).toBe(50)
    expect(estimates).toBe(5)
    for (const row of rows().slice(0, 3)) virtual.measure(row, 20)
    expect(virtual.totalSize()).toBe(80)
    expect(estimates).toBe(5)
  })

  test('linked-list appends estimate only the inserted item incrementally', () => {
    const estimated: number[] = []
    const itemSize = (row: Row) => {
      estimated.push(row.id)
      return 10
    }
    const list = reatomLinkedList((id: number) => ({ id }), 'estimated')
    list.createMany([[0], [1], [2]])
    const listVirtual = reatomListVirtual(list, { itemSize, viewportSize: 30 })
    expect(listVirtual.totalSize()).toBe(30)
    estimated.length = 0
    list.create(3)
    expect(listVirtual.totalSize()).toBe(40)
    expect(estimated).toEqual([3])
  })

  test('a measurement anchors through an append and head removal of the same update', () => {
    const { virtual, rows } = setup(100)
    virtual.scrollTo(500)

    rows.set([...rows(), { id: 100 }])
    virtual.measure(rows()[2]!, 30)
    expect(virtual.scrollOffset()).toBe(520)

    virtual.measure(rows()[3]!, 30)
    rows.set([...rows(), { id: 101 }])
    expect(virtual.scrollOffset()).toBe(540)

    // Removing the head (-10) and growing item 4 (+20) keeps item 50 pinned at 550.
    virtual.measure(rows()[4]!, 30)
    rows.set(rows().slice(1))
    expect(virtual.scrollOffset()).toBe(550)

    const list = reatomLinkedList((id: number) => ({ id }), 'anchored')
    const nodes = list.createMany(createRows(100).map(({ id }) => [id]))
    const listVirtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 30,
    })
    listVirtual.scrollTo(500)
    expect(listVirtual.scrollOffset()).toBe(500)
    listVirtual.measure(nodes[2]!, 30)
    list.create(100)
    expect(listVirtual.scrollOffset()).toBe(520)
    list.create(101)
    listVirtual.measure(nodes[3]!, 30)
    expect(listVirtual.scrollOffset()).toBe(540)
  })

  test('a repeated item is patched where it is rendered', () => {
    const repeated: Row = { id: 0 }
    const rows = atom([repeated, ...createRows(20).slice(1), repeated])
    const virtual = reatomListVirtual(rows, {
      itemSize: () => 10,
      viewportSize: 30,
      overscan: 0,
    })
    expect(virtual.totalSize()).toBe(210)
    virtual.measure(repeated, 25)
    virtual.scrollToIndex(20)
    expect(virtual.items().at(-1)).toBe(repeated)
    // The size is known already, but not at this index of the layout.
    virtual.measure(repeated, 25)
    expect(virtual.totalSize()).toBe(240)
    expect(virtual.padding().after).toBe(0)
  })

  test('the patched layout is the same as a rebuilt one', () => {
    let seed = 3
    const random = (max: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff
      return (seed >>> 12) % max
    }
    const itemSize = (row: Row) => 10.1 + (row.id % 4)

    for (const kind of ['array', 'list'] as const) {
      let nextId = 0
      const createRow = (): Row => ({ id: nextId++ })
      const rows = atom(Array.from({ length: 40 }, createRow), `${kind}.rows`)
      const list = reatomLinkedList(rows().slice(), `${kind}.list`)
      const source = kind === 'array' ? rows : list
      const items = (): Row[] => (kind === 'array' ? rows() : list.array())
      const options = { itemSize, viewportSize: 55, overscan: 1 }
      const virtual = reatomListVirtual(source as typeof rows, options)
      const measured = new Map<Row, number>()

      for (let step = 0; step < 300; step++) {
        const current = items()
        const pick = () => current[random(current.length)]!
        const operation = random(10)
        if (operation < 3) {
          const row = createRow()
          if (kind === 'array') rows.set([...current, row])
          else list.create(row)
        } else if (operation === 3 && current.length > 5) {
          const index = random(current.length)
          if (kind === 'array') rows.set(current.toSpliced(index, 1))
          else list.remove(pick() as never)
        } else if (operation === 4) {
          const index = random(current.length)
          if (kind === 'array') {
            rows.set(current.toSpliced(index, 0, createRow()))
          } else list.insertMany([createRow()], pick() as never)
        } else if (operation < 8) {
          // Mostly rendered rows, like a ResizeObserver, sometimes any row.
          const rendered = virtual.items()
          const batch = 1 + random(3)
          for (let i = 0; i < batch; i++) {
            const row =
              rendered.length && random(4)
                ? rendered[random(rendered.length)]!
                : pick()
            const size = 5.3 + random(30)
            measured.set(row, size)
            virtual.measure(row, size)
          }
        } else {
          virtual.scrollTo(random(Math.ceil(virtual.totalSize()) + 20))
        }
        // Not every step is read, so the changes of a few of them meet.
        if (random(3) === 0) continue

        const rebuilt = reatomListVirtual(source as typeof rows, options)
        for (const [row, size] of measured) rebuilt.measure(row, size)
        rebuilt.scrollTo(virtual.scrollOffset())
        expect(virtual.totalSize()).toBeCloseTo(
          items().reduce(
            (total, row) => total + (measured.get(row) ?? itemSize(row)),
            0,
          ),
          10,
        )
        expect(virtual()).toEqual(rebuilt())
        expect(virtual.padding().before).toBeCloseTo(
          rebuilt.padding().before,
          10,
        )
        expect(virtual.padding().after).toBeCloseTo(rebuilt.padding().after, 10)
        expect(virtual.stickyInset()).toBeCloseTo(rebuilt.stickyInset(), 10)
      }
    }
  })

  test('invalid sizes throw', () => {
    expect(() => reatomListVirtual(atom([]), { itemSize: 0 }, 'zero')).toThrow(
      'The "itemSize" of the virtual "zero" should be a positive number, received "0".',
    )
    const { virtual, rows } = setup(3)
    expect(() => virtual.measure(rows()[0]!, -1)).toThrow(
      'The measured size in the virtual "virtual"',
    )
    const broken = reatomListVirtual(
      atom([{ id: 0 }]),
      { itemSize: () => NaN },
      'broken',
    )
    expect(() => broken.totalSize()).toThrow(
      'The size of the item 0 in the virtual "broken"',
    )
  })
})

describe('sources', () => {
  test('a linked list feed that follows its tail', () => {
    const list = reatomLinkedList((id: number) => ({ id }), 'feed')
    list.createMany([[0], [1], [2], [3]])
    const virtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 20,
      overscan: 0,
      stickToEnd: atom(true),
    })
    expect(virtual.items().map(({ id }) => id)).toEqual([2, 3])
    list.createMany([[4], [5]])
    expect(virtual.items().map(({ id }) => id)).toEqual([4, 5])
    expect(virtual.items()[0]).toBe(list.find(({ id }) => id === 4))
  })

  test('same-tick linked list mutations chain cleanly into virtual', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const virtual = reatomListVirtual(
      list,
      { itemSize: 10, viewportSize: 30 },
      'chained',
    )
    list.create(1)
    list.create(2)
    expect(virtual.totalSize()).toBe(20)
    expect(virtual.items().map(({ id }) => id)).toEqual([1, 2])
  })

  test('default name derives from the source', () => {
    const virtual = reatomListVirtual(
      computed(() => [1], 'numbers'),
      {
        itemSize: 1,
      },
    )
    expect(virtual.name).toMatch(/^numbers\.virtual#\d+$/)
  })
})

describe('reatomListMap', () => {
  test('keeps the rendered node of an item while it stays in the window', () => {
    const { virtual } = setup(100)
    let renders = 0
    const rendered = reatomListMap(virtual, (row) => {
      renders++
      return { label: `#${row.id}` }
    })
    const labels = () => rendered.array().map(({ label }) => label)

    const unsubscribe = rendered.subscribe()
    notify()
    expect(labels()).toEqual(['#0', '#1', '#2'])
    const second = rendered.array()[1]

    virtual.scrollTo(10)
    notify()
    expect(labels()).toEqual(['#1', '#2', '#3'])
    expect(rendered.array()[0]).toBe(second)
    expect(renders).toBe(4)

    virtual.scrollTo(500)
    notify()
    expect(labels()).toEqual(['#50', '#51', '#52'])

    unsubscribe()
    // A derived list: it follows the window on read, without an effect.
    virtual.scrollTo(10)
    expect(labels()).toEqual(['#1', '#2', '#3'])
    expect(rendered.array()[0]).not.toBe(second)
    expect(renders).toBe(10)
  })

  test('renders a repeated item once per place', () => {
    const repeated = { id: 0 }
    const other = { id: 1 }
    const items = atom([repeated, repeated, other])
    const virtual = reatomListVirtual(items, {
      itemSize: 10,
      viewportSize: 30,
    })
    const rendered = reatomListMap(virtual, (row) => ({ row }))
    const [a, b, c] = rendered.array()
    expect([a!.row, b!.row, c!.row]).toEqual([repeated, repeated, { id: 1 }])
    expect(a).not.toBe(b)
    items.set([repeated, other, repeated])
    expect(rendered().head).toBe(a)
    expect(rendered().tail).toBe(b)
    expect(getListNext(rendered, a!)).toBe(c)
  })
})

describe('bindScroller acknowledgements', () => {
  const setupBinding = (
    following: boolean | 'default' = true,
    itemSize = atom(20),
    columns = atom(1),
  ) => {
    let frameId = 0
    const frames = new Map<number, FrameRequestCallback>()
    let readViewport = () => {}
    const mocks = {
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        frames.set(++frameId, callback)
        return frameId
      },
      cancelAnimationFrame: (id: number) => {
        frames.delete(id)
      },
      ResizeObserver: class {
        constructor(callback: () => void) {
          readViewport = callback
        }
        observe() {}
        disconnect() {}
      },
    }
    const originals = Object.keys(mocks).map(
      (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    )
    for (const [key] of originals)
      Object.defineProperty(globalThis, key, {
        configurable: true,
        writable: true,
        value: mocks[key as keyof typeof mocks],
      })

    const rows = atom(createRows(100), 'binding.rows')
    const virtual = reatomListVirtual(
      rows,
      {
        itemSize,
        columns,
        overscan: 0,
        stickToEnd:
          following === 'default'
            ? undefined
            : atom(following, 'binding.following'),
      },
      'binding.virtual',
    )
    const scroller = Object.assign(new EventTarget(), {
      style: { overflowAnchor: 'auto' },
      clientHeight: 100,
      scrollHeight: 2000,
      scrollTop: 0,
      scrollLeft: 0,
    })
    let position = 0
    const clamp = (value: number) =>
      Math.max(
        0,
        Math.min(value, scroller.scrollHeight - scroller.clientHeight),
      )
    Object.defineProperty(scroller, 'scrollTop', {
      get: () => (position = clamp(position)),
      set: (value: number) => {
        position = clamp(value)
      },
    })
    const unbind = virtual.bindScroller(scroller as unknown as HTMLElement)
    return {
      rows,
      virtual,
      scroller,
      resize: () => readViewport(),
      scroll: () => scroller.dispatchEvent(new Event('scroll')),
      frame: () => {
        notify()
        const callbacks = [...frames.values()]
        frames.clear()
        for (const callback of callbacks) callback(0)
        notify()
      },
      dispose: () => {
        unbind()
        for (const [key, descriptor] of originals) {
          if (descriptor) Object.defineProperty(globalThis, key, descriptor)
          else Reflect.deleteProperty(globalThis, key)
        }
      },
    }
  }

  test('a delayed own-scroll event after geometry growth does not disable following', () => {
    const binding = setupBinding()
    const { rows, virtual, scroller, frame, scroll, dispose } = binding
    try {
      frame()
      expect(scroller.scrollTop).toBe(1900)
      rows.set([...rows(), { id: 100 }])
      scroller.scrollHeight = 2020
      notify()
      scroll() // Native acknowledgement of our previous 1900px write.
      expect(virtual.stickToEnd()).toBe(true)
      expect(virtual.scrollOffset()).toBe(1920)
      frame()
      expect(scroller.scrollTop).toBe(1920)
    } finally {
      dispose()
    }
  })

  test('a resize preserves a native scroll awaiting event delivery', async () => {
    const height = atom(40)
    const { virtual, scroller, frame, scroll, dispose } = setupBinding(
      false,
      height,
    )
    try {
      scroller.scrollHeight = 4000
      scroller.scrollTop = 3005
      scroll()
      frame()
      scroller.scrollTop = 3205
      height.set(20)
      notify()
      await wrap(Promise.resolve())
      scroll()
      frame()
      expect(virtual.captureAnchor()?.index).toBe(80)
      expect(scroller.scrollTop).toBe(1605)
    } finally {
      dispose()
    }
  })

  test('rebase uses the latest column count even when the prior offset stayed equal', async () => {
    const columns = atom(3)
    const { virtual, scroller, frame, scroll, dispose } = setupBinding(
      false,
      atom(40),
      columns,
    )
    try {
      scroller.scrollTop = 45
      scroll()
      frame()
      columns.set(2)
      notify()
      expect(virtual.scrollOffset()).toBe(45)
      scroller.scrollTop = 85
      columns.set(1)
      notify()
      await wrap(Promise.resolve())
      scroll()
      frame()
      expect(virtual.captureAnchor()?.index).toBe(4)
      expect(scroller.scrollTop).toBe(165)
    } finally {
      dispose()
    }
  })

  test('native clamping during reflow preserves the pending anchor correction', () => {
    const { virtual, scroller, frame, scroll, dispose } = setupBinding(false)
    try {
      scroller.scrollTop = 1800
      scroll()
      virtual.scrollTo(700)
      notify()
      scroller.scrollHeight = 1300
      scroll()
      expect(scroller.scrollTop).toBe(1200)
      expect(virtual.scrollOffset()).toBe(700)
      frame()
      expect(scroller.scrollTop).toBe(700)
    } finally {
      dispose()
    }
  })

  test('a real user scroll wins over a pending follow alignment', () => {
    const { rows, virtual, scroller, frame, scroll, dispose } = setupBinding()
    try {
      frame()
      rows.set([...rows(), { id: 100 }])
      scroller.scrollHeight = 2020
      notify()
      scroller.scrollTop = 1800
      scroll()
      expect(virtual.stickToEnd()).toBe(false)
      expect(virtual.scrollOffset()).toBe(1800)
      frame()
      expect(scroller.scrollTop).toBe(1800)
    } finally {
      dispose()
    }
  })

  test('a native return to the bottom resumes following and pins later appends', () => {
    const { rows, virtual, scroller, frame, scroll, dispose } = setupBinding()
    try {
      frame()
      scroller.scrollTop = 1200
      scroll()
      expect(virtual.stickToEnd()).toBe(false)
      frame()
      scroller.scrollTop = 1900
      scroll()
      expect(virtual.stickToEnd()).toBe(true)
      rows.set([...rows(), { id: 100 }])
      scroller.scrollHeight = 2020
      frame()
      expect(virtual.scrollOffset()).toBe(1920)
      expect(scroller.scrollTop).toBe(1920)
    } finally {
      dispose()
    }
  })

  test('default lists remain paused after native bottom scrolling and append', () => {
    const { rows, virtual, scroller, frame, scroll, dispose } =
      setupBinding('default')
    try {
      frame()
      scroller.scrollTop = 1900
      scroll()
      expect(virtual.stickToEnd()).toBe(false)
      rows.set([...rows(), { id: 100 }])
      scroller.scrollHeight = 2020
      frame()
      expect(virtual.scrollOffset()).toBe(1900)
      expect(scroller.scrollTop).toBe(1900)
      virtual.stickToEnd.set(true)
      frame()
      expect(scroller.scrollTop).toBe(1920)
    } finally {
      dispose()
    }
  })

  test('native bottom detection uses the same one-pixel tolerance in both directions', () => {
    const { virtual, scroller, frame, scroll, dispose } = setupBinding(false)
    try {
      frame()
      scroller.scrollTop = 1898.9
      scroll()
      expect(virtual.stickToEnd()).toBe(false)
      scroller.scrollTop = 1899
      scroll()
      expect(virtual.stickToEnd()).toBe(true)
      frame()
      scroller.scrollTop = 1898.9
      scroll()
      expect(virtual.stickToEnd()).toBe(false)
    } finally {
      dispose()
    }
  })

  test('model navigation to the tail and horizontal events do not enable following', () => {
    const { rows, virtual, scroller, frame, scroll, dispose } =
      setupBinding(false)
    try {
      frame()
      virtual.scrollToIndex(99)
      scroller.scrollLeft = 40
      scroll() // No vertical movement; keep the pending model scroll.
      expect(virtual.scrollOffset()).toBe(1900)
      expect(virtual.stickToEnd()).toBe(false)
      frame()
      scroll() // Acknowledge the model's write to the tail.
      expect(virtual.stickToEnd()).toBe(false)
      scroller.scrollLeft = 80
      scroll()
      expect(virtual.stickToEnd()).toBe(false)
      rows.set([...rows(), { id: 100 }])
      scroller.scrollHeight = 2020
      frame()
      expect(scroller.scrollTop).toBe(1900)
      expect(virtual.stickToEnd()).toBe(false)
    } finally {
      dispose()
    }
  })

  test('an unchanged event does not overwrite a pending programmatic scroll', () => {
    const { virtual, scroller, frame, scroll, dispose } = setupBinding(false)
    try {
      frame()
      virtual.scrollTo(600)
      scroll()
      expect(virtual.scrollOffset()).toBe(600)
      frame()
      expect(scroller.scrollTop).toBe(600)
    } finally {
      dispose()
    }
  })

  test('resize and native clamping preserve following and paused positions', () => {
    const { rows, virtual, scroller, frame, scroll, resize, dispose } =
      setupBinding()
    try {
      frame()
      scroller.clientHeight = 200
      resize()
      scroll()
      frame()
      expect(virtual.stickToEnd()).toBe(true)
      expect(scroller.scrollTop).toBe(1800)

      scroller.clientHeight = 100
      resize()
      scroll()
      frame()
      expect(virtual.stickToEnd()).toBe(true)
      expect(scroller.scrollTop).toBe(1900)

      virtual.scrollToIndex(45)
      frame()
      expect(virtual.stickToEnd()).toBe(false)
      expect(scroller.scrollTop).toBe(900)
      rows.set(rows().slice(0, 20))
      scroller.scrollHeight = 400
      scroll()
      frame()
      expect(virtual.scrollOffset()).toBe(300)
      rows.set(createRows(100))
      scroller.scrollHeight = 2000
      frame()
      expect(scroller.scrollTop).toBe(300)
      expect(virtual.stickToEnd()).toBe(false)
    } finally {
      dispose()
    }
  })
})

describe('identity and pixel anchors', () => {
  test('capture returns null before mounting and at an empty visible tail range', () => {
    const virtual = reatomListVirtual(atom(['a', 'b', 'c']), {
      itemSize: 10,
      overscan: 0,
    })
    expect(virtual.captureAnchor()).toBe(null)
    virtual.scrollTo(30)
    expect(virtual().items).toEqual([])
    expect(virtual.captureAnchor()).toBe(null)
    virtual.viewportSize.set(10)
    expect(virtual.captureAnchor()).toEqual({ item: 'c', index: 2, offset: 0 })
  })

  test('preserves fractional pixels while the anchored item still contains them', () => {
    const { rows, virtual } = setup(20)
    virtual.scrollTo(59.75)
    const anchor = virtual.captureAnchor()!
    rows.set([{ id: -1 }, ...rows()])
    expect(virtual.scrollOffset()).toBe(69.75)
    virtual.restoreAnchor(anchor)
    expect(virtual.scrollOffset()).toBe(69.75)
  })

  test('pagination tail inserts preserve anchor and view cursors without hidden-prefix walks', async () => {
    const list = reatomLinkedList((row: Row) => row).extend(
      withPagination(
        reatomIndexPagination(1000),
        async ({ position }) => ({
          items: createRows(1000).map(({ id }) => ({
            id: position * 1000 + id,
          })),
          total: 10000000,
        }),
        (row) => row.id,
      ),
    )
    const nodes = await wrap(list.pagination.seek(1000))
    const virtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 30,
    })
    virtual.scrollTo(8005)
    const anchor = virtual.captureAnchor()!
    const first = nodes[0]!
    const next = getListNext(list, first)
    let reads = 0
    Object.defineProperty(first, linksOf(list()).LL_NEXT, {
      configurable: true,
      get() {
        reads++
        return next
      },
    })
    try {
      await wrap(list.pagination.after())
      expect(virtual.scrollOffset()).toBe(8005)
      expect(virtual.captureAnchor()!.item).toBe(anchor.item)
      expect(reads).toBe(0)
    } finally {
      Object.defineProperty(first, linksOf(list()).LL_NEXT, {
        configurable: true,
        writable: true,
        value: next,
      })
    }
    await wrap(list.pagination.before())
    expect(virtual.scrollOffset()).toBe(18005)
    expect(virtual.captureAnchor()!.item).toBe(anchor.item)
  })

  test('shrinking item sizes clamps the anchor to the last pixel of its item', () => {
    const rows = atom(createRows(100))
    const height = atom(36)
    const virtual = reatomListVirtual(rows, {
      itemSize: height,
      viewportSize: 100,
    })
    virtual.scrollTo(50 * 36 + 31)
    const anchor = virtual.captureAnchor()!
    height.set(26)
    expect(virtual.scrollOffset()).toBe(50 * 26 + 25)
    expect(virtual.captureAnchor()!.item).toBe(anchor.item)
    virtual.restoreAnchor(anchor)
    expect(virtual.scrollOffset()).toBe(50 * 26 + 25)
  })

  test('manual capture excludes overscan and restores after reorder or removal', () => {
    const { rows, virtual } = setup(20, { overscan: 3 })
    virtual.scrollTo(55)
    const anchor = virtual.captureAnchor()!
    expect(anchor).toEqual({ item: rows()[5], index: 5, offset: 5 })
    rows.set([rows()[5]!, ...rows().filter((row) => row !== anchor.item)])
    virtual.restoreAnchor(anchor)
    expect(virtual.scrollOffset()).toBe(5)
    rows.set(rows().filter((row) => row !== anchor.item))
    virtual.restoreAnchor(anchor)
    expect(virtual.scrollOffset()).toBe(55)
    rows.set([])
    virtual.restoreAnchor(anchor)
    expect(virtual.captureAnchor()).toBe(null)
  })

  test('built-in anchoring handles array prepend, reorder, latest scroll, and follow priority', () => {
    const { rows, virtual } = setup(20, { overscan: 3 })
    virtual.scrollTo(55)
    const row = virtual.captureAnchor()!.item
    rows.set([{ id: -1 }, { id: -2 }, ...rows()])
    expect(virtual.scrollOffset()).toBe(75)
    expect(virtual.captureAnchor()!.item).toBe(row)
    virtual.scrollTo(105)
    const latest = virtual.captureAnchor()!.item
    rows.set([{ id: -3 }, ...rows()])
    expect(virtual.scrollOffset()).toBe(115)
    expect(virtual.captureAnchor()!.item).toBe(latest)
    rows.set([...rows().slice(3), ...rows().slice(0, 3)])
    expect(virtual.scrollOffset()).toBe(virtual.captureAnchor()!.index * 10 + 5)
    expect(virtual.captureAnchor()!.item).toBe(latest)
    virtual.stickToEnd.set(true)
    rows.set([{ id: -4 }, ...rows()])
    expect(virtual.scrollOffset()).toBe(virtual.totalSize() - 30)
  })

  test('variable measured sizes survive prepend and anchor disappearance', () => {
    const rows = atom(createRows(20))
    const virtual = reatomListVirtual(rows, {
      itemSize: () => 10,
      viewportSize: 30,
    })
    virtual.measure(rows()[0]!, 20)
    virtual.scrollTo(65)
    const anchor = virtual.captureAnchor()!
    const inserted = { id: -1 }
    virtual.measure(inserted, 35)
    rows.set([inserted, ...rows()])
    expect(virtual.scrollOffset()).toBe(100)
    expect(virtual.captureAnchor()!.item).toBe(anchor.item)
    rows.set(rows().filter((row) => row !== anchor.item))
    expect(virtual.captureAnchor()!.index).toBe(anchor.index + 1)
    expect(virtual.scrollOffset()).toBe(100)
  })

  test('explicit navigation after a source edit overrides the old anchor', () => {
    const { rows, virtual } = setup(20)
    virtual.scrollTo(55)
    rows.set([{ id: -1 }, ...rows()])
    virtual.scrollTo(25)
    expect(virtual.scrollOffset()).toBe(25)
  })

  test('uniform linked-list append never walks the hidden prefix', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const nodes = list.createMany(Array.from({ length: 1000 }, (_, id) => [id]))
    const virtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 30,
    })
    virtual.scrollTo(8005)
    const anchor = virtual.captureAnchor()!
    const first = nodes[0]!
    const next = getListNext(list, first)
    let reads = 0
    Object.defineProperty(first, linksOf(list()).LL_NEXT, {
      configurable: true,
      get() {
        reads++
        return next
      },
    })
    list.create(1000)
    expect(virtual.scrollOffset()).toBe(8005)
    expect(virtual.captureAnchor()!.item).toBe(anchor.item)
    expect(reads).toBe(0)
    Object.defineProperty(first, linksOf(list()).LL_NEXT, {
      configurable: true,
      writable: true,
      value: next,
    })
    list.move(nodes[900]!, null)
    expect(virtual.scrollOffset()).toBe(8015)
    expect(virtual.captureAnchor()!.item).toBe(anchor.item)
  })

  test('readonly mapped and filtered sources anchor through insertions', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const nodes = list.createMany(Array.from({ length: 30 }, (_, id) => [id]))
    const source = reatomListMap(
      reatomListFilter(list, (row) => row.id % 2 === 0),
      (row) => ({ id: row.id }),
    )
    const virtual = reatomListVirtual(source, {
      itemSize: 10,
      viewportSize: 30,
    })
    virtual.scrollTo(55)
    const anchor = virtual.captureAnchor()!.item
    list.move(nodes[20]!, null)
    expect(virtual.scrollOffset()).toBe(65)
    expect(virtual.captureAnchor()!.item).toBe(anchor)
  })

  test('anchor state belongs to each context and does not retain subscriptions', () => {
    let connections = 0
    const rows = atom(() => createRows(20)).extend(
      withConnectHook(() => {
        connections++
        return () => {
          connections--
        }
      }),
    )
    const virtual = reatomListVirtual(rows, {
      itemSize: 10,
      viewportSize: 30,
    })
    virtual.scrollTo(55)
    const stop = virtual.items.subscribe(() => {})
    notify()
    expect(connections).toBe(1)
    stop()
    notify()
    expect(connections).toBe(0)
    context.start(() => {
      virtual.scrollTo(105)
      rows.set([{ id: -1 }, ...rows()])
      expect(virtual.scrollOffset()).toBe(115)
    })
    rows.set([{ id: -1 }, { id: -2 }, ...rows()])
    expect(virtual.scrollOffset()).toBe(75)
  })

  test('linked-list head prepend anchors without walking the hidden prefix', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const nodes = list.createMany(Array.from({ length: 1000 }, (_, id) => [id]))
    const virtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 30,
    })
    virtual.scrollTo(8005)
    const anchor = virtual.captureAnchor()!
    const first = nodes[0]!
    const next = getListNext(list, first)
    let reads = 0
    Object.defineProperty(first, linksOf(list()).LL_NEXT, {
      configurable: true,
      get() {
        reads++
        return next
      },
    })
    try {
      list.insertMany(
        Array.from({ length: 20 }, (_, i) => ({ id: -20 + i })) as never,
        null,
      )
      expect(virtual.scrollOffset()).toBe(8205)
      expect(virtual.captureAnchor()!.item).toBe(anchor.item)
      expect(virtual.captureAnchor()!.index).toBe(820)
      expect(reads).toBe(0)
    } finally {
      Object.defineProperty(first, linksOf(list()).LL_NEXT, {
        configurable: true,
        writable: true,
        value: next,
      })
    }
  })

  test('measuring a rendered linked-list item never scans unrendered items', () => {
    const list = reatomLinkedList((id: number) => ({ id }))
    const nodes = list.createMany(Array.from({ length: 1000 }, (_, id) => [id]))
    const virtual = reatomListVirtual(list, {
      itemSize: 10,
      viewportSize: 30,
      overscan: 1,
    })
    virtual.scrollTo(5000)
    const anchor = virtual.captureAnchor()!
    const renderedOverscan = virtual.items()[0]!
    const first = nodes[0]!
    const afterWindow = nodes[900]!
    const firstNext = getListNext(list, first)
    const afterNext = getListNext(list, afterWindow)
    let reads = 0
    Object.defineProperty(first, linksOf(list()).LL_NEXT, {
      configurable: true,
      get() {
        reads++
        return firstNext
      },
    })
    Object.defineProperty(afterWindow, linksOf(list()).LL_NEXT, {
      configurable: true,
      get() {
        reads++
        return afterNext
      },
    })
    try {
      virtual.measure(renderedOverscan, 25)
      expect(virtual.totalSize()).toBe(10015)
      expect(virtual.scrollOffset()).toBe(5015)
      expect(virtual.captureAnchor()!.item).toBe(anchor.item)
      expect(virtual.padding()).toEqual({ before: 4990, after: 4960 })
      expect(reads).toBe(0)
    } finally {
      Object.defineProperty(first, linksOf(list()).LL_NEXT, {
        configurable: true,
        writable: true,
        value: firstNext,
      })
      Object.defineProperty(afterWindow, linksOf(list()).LL_NEXT, {
        configurable: true,
        writable: true,
        value: afterNext,
      })
    }
  })

  test('head prepend anchors scrollOffset even when currently at offset 0', () => {
    const uniformList = reatomLinkedList((id: number) => ({ id }))
    const [firstUniform] = uniformList.createMany(
      Array.from({ length: 100 }, (_, id) => [id]),
    )
    const uniformVirtual = reatomListVirtual(uniformList, {
      itemSize: 26,
      viewportSize: 260,
      overscan: 0,
    })
    expect(uniformVirtual.scrollOffset()).toBe(0)
    expect(uniformVirtual.items()[0]).toBe(firstUniform)

    uniformList.insertMany(
      Array.from({ length: 100 }, (_, i) => ({ id: -100 + i })) as never,
      null,
    )
    expect(uniformVirtual.scrollOffset()).toBe(100 * 26)
    expect(uniformVirtual.items()[0]).toBe(firstUniform)

    const variableList = reatomLinkedList((id: number) => ({ id }))
    const [firstVariable] = variableList.createMany(
      Array.from({ length: 50 }, (_, id) => [id]),
    )
    const variableVirtual = reatomListVirtual(variableList, {
      itemSize: (row) => (row.id < 0 ? 30 : 20),
      viewportSize: 200,
      overscan: 0,
    })
    expect(variableVirtual.scrollOffset()).toBe(0)
    expect(variableVirtual.items()[0]).toBe(firstVariable)

    variableList.insertMany(
      Array.from({ length: 10 }, (_, i) => ({ id: -10 + i })) as never,
      null,
    )
    expect(variableVirtual.scrollOffset()).toBe(10 * 30)
    expect(variableVirtual.items()[0]).toBe(firstVariable)
  })
})

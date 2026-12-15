import type { Action, Atom, AtomLike, Computed } from '../../core'
import {
  action,
  atom,
  computed,
  isAtom,
  named,
  ReatomError,
  top,
} from '../../core'
import { wrap } from '../../methods'
import type { Unsubscribe } from '../../utils'
import type { PageNavigation } from '../pagination/index'
import {
  changesSince,
  containsLL,
  getListNext,
  getListPrev,
  isSameItems,
  isWeak,
  linkedListCursorShift,
  sliceLinkedListWindow,
  walkLinkedListIndex,
} from './linkedList'
import type { LinkedList, LinkedListSource, LLNode } from './reatomLinkedList'
import { isLinkedListAtom } from './reatomLinkedList'
import type { ViewAtom, ViewState } from './reatomListView'

export type VirtualAlign = 'start' | 'center' | 'end' | 'nearest'

export interface VirtualOptions<Item> {
  itemSize: number | AtomLike<number, []> | ((item: Item) => number)
  /** Uniform grids use a flat source. itemSize and overscan describe rows. */
  columns?: number | AtomLike<number, []>
  overscan?: number
  viewportSize?: number
  stickToEnd?: Atom<boolean>
  /** Turn a replacement page on reaching a scroll edge. No fetching on mount. */
  paging?: PageNavigation
}

export interface VirtualPadding {
  before: number
  after: number
}

export interface VirtualAnchor<Item> {
  item: Item
  index: number
  offset: number
}

export interface VirtualAtom<Item> extends ViewAtom<Item> {
  scrollOffset: Computed<number>
  scrollTo: Action<[offset: number], number>
  viewportSize: Atom<number>
  stickToEnd: Atom<boolean>
  totalSize: Computed<number>
  padding: Computed<VirtualPadding>
  stickyInset: Computed<number>
  measure: Action<[item: Item, size: number], void>
  scrollToIndex: Action<[index: number, align?: VirtualAlign], void>
  scrollToItem: Action<[item: Item, align?: VirtualAlign], void>
  captureAnchor: () => VirtualAnchor<Item> | null
  restoreAnchor: Action<[anchor: VirtualAnchor<Item>], void>
  /** Disable viewport observation when the host measures its own insets. */
  bindScroller: (
    scroller: HTMLElement,
    options?: { observeViewport?: boolean },
  ) => Unsubscribe
}

interface MeasuredState {
  objects: WeakMap<object, number>
  primitives: Map<unknown, number>
  hasMeasured: boolean
  pending: Map<unknown, undefined | number>
}

interface CoreState {
  source: unknown
  count: number
  columns: number
  uniformSize: undefined | number
  isReactive: boolean
  request: { offset: number; index?: number; turn?: 'prev' | 'next' }
  turn?: 'prev' | 'next'
  headNode: null | LLNode
  headIndex: number
  windowCount: number
  beforeSize: number
  windowSize: number
  totalSize: number
  scrollOffset: number
  items: ReadonlyArray<unknown>
  windowSizes: ReadonlyArray<number>
  anchorItem: unknown
  anchorIndex: number
  anchorOffset: number
}

const EMPTY: ReadonlyArray<unknown> = /* @__PURE__ */ Object.freeze([])
const EMPTY_SIZES: ReadonlyArray<number> = /* @__PURE__ */ Object.freeze([])
const getMeasured = (ms: MeasuredState, key: unknown) =>
  isWeak(key) ? ms.objects.get(key) : ms.primitives.get(key)
const setMeasured = (ms: MeasuredState, key: unknown, value: number) =>
  isWeak(key) ? ms.objects.set(key, value) : ms.primitives.set(key, value)
const isValidSize = (v: unknown): v is number =>
  typeof v === 'number' && v >= 0 && v !== Infinity
const clampScroll = (offset: number, max: number) =>
  Math.min(Math.max(0, offset), max)
// Division can round an exact boundary down (e.g. 3410.31 / 110.01).
// Compare in pixel space so a genuine subpixel offset stays on its own row.
const rowAt = (offset: number, size: number) => {
  const row = Math.floor(offset / size)
  if ((row + 1) * size <= offset) return row + 1
  return row * size > offset ? row - 1 : row
}
const clampAnchor = (offset: number, size: number) => {
  const pos = Math.max(0, offset)
  return size <= 0 ? 0 : pos < size ? pos : Math.max(0, size - 1)
}
const reuseItems = (
  prev: undefined | ReadonlyArray<unknown>,
  next: ReadonlyArray<unknown>,
) => (prev && isSameItems(prev, next) ? prev : next)

const resolveArrayAnchor = (prev: CoreState, arr: ReadonlyArray<unknown>) => {
  const { anchorIndex } = prev
  const item =
    prev.anchorItem ?? (prev.source as ReadonlyArray<unknown>)[anchorIndex]
  if (anchorIndex < arr.length && arr[anchorIndex] === item) return anchorIndex
  const found = arr.indexOf(item)
  return found >= 0 ? found : Math.min(anchorIndex, arr.length - 1)
}

/**
 * Virtualized rendering state over a sequence driven by scroll geometry,
 * cursor-based incremental windowing, and built-in identity scroll anchoring.
 */
export function reatomListVirtual<Node extends LLNode>(
  source: LinkedListSource<Node>,
  options: VirtualOptions<Node>,
  name?: string,
): VirtualAtom<Node>
export function reatomListVirtual<Item>(
  source: Computed<ReadonlyArray<Item>>,
  options: VirtualOptions<Item>,
  name?: string,
): VirtualAtom<Item>
export function reatomListVirtual(
  source: LinkedListSource | Computed<ReadonlyArray<unknown>>,
  options: VirtualOptions<unknown>,
  name: string = named(`${source.name}.virtual`),
): VirtualAtom<unknown> {
  const { itemSize, overscan: overscanOpt = 1 } = options
  const isUniform = typeof itemSize === 'number' || isAtom(itemSize)
  const isLL = isLinkedListAtom(source)

  const readColumns = () => {
    const value = isAtom(options.columns)
      ? options.columns()
      : (options.columns ?? 1)
    if (!Number.isSafeInteger(value) || value < 1)
      throw new ReatomError(
        `The "columns" of the virtual "${name}" should be a positive integer.`,
      )
    return value
  }
  if (typeof options.columns === 'number') readColumns()

  const readUniform = (): number => {
    const size = isAtom(itemSize) ? itemSize() : itemSize
    if (typeof size !== 'number' || !(size > 0 && size !== Infinity))
      throw new ReatomError(
        `The "itemSize" of the virtual "${name}" should be a positive number, received "${String(size)}".`,
      )
    return size
  }
  if (typeof itemSize === 'number') readUniform()
  if (typeof overscanOpt !== 'number' || !(overscanOpt >= 0))
    throw new ReatomError(
      `The "overscan" of the virtual "${name}" should be a non-negative number, received "${overscanOpt}".`,
    )
  const overscan = Math.floor(overscanOpt)

  const readNum = (value: unknown, field: string): number => {
    if (typeof value !== 'number' || Number.isNaN(value))
      throw new ReatomError(
        `The "${field}" of the virtual "${name}" should be a number, received "${String(value)}".`,
      )
    return value > 0 ? value : 0
  }

  const walk = (
    src: unknown,
    sizeAt: (item: unknown, i: number) => number,
    match: (item: unknown, i: number, start: number, size: number) => boolean,
  ) => {
    let start = 0
    if (isLL) {
      const list = src as LinkedList
      for (
        let node = list.head, i = 0;
        node;
        node = getListNext(list, node), i++
      ) {
        const size = sizeAt(node, i)
        if (match(node, i, start, size)) return { index: i, start, size }
        start += size
      }
      return null
    }
    const arr = src as ReadonlyArray<unknown>
    for (let i = 0; i < arr.length; i++) {
      const size = sizeAt(arr[i], i)
      if (match(arr[i], i, start, size)) return { index: i, start, size }
      start += size
    }
    return null
  }

  const viewportSize = atom(options.viewportSize ?? 0, `${name}.viewportSize`)
  const readViewport = () => readNum(viewportSize(), 'viewportSize')
  const stickToEnd = options.stickToEnd ?? atom(false, `${name}.stickToEnd`)
  const scrollRequest = atom<CoreState['request']>(
    { offset: 0 },
    `${name}._scrollRequest`,
  )
  const measured = atom(
    (): MeasuredState => ({
      objects: new WeakMap(),
      primitives: new Map(),
      hasMeasured: false,
      pending: new Map(),
    }),
    `${name}._measured`,
  )

  const core = computed((prev?: CoreState): CoreState => {
    const src = source()
    const ms = measured()
    const columns = readColumns()
    if (columns > 1 && (!isUniform || ms.hasMeasured))
      throw new ReatomError(
        `Multiple columns in the virtual "${name}" require a uniform itemSize.`,
      )
    const uniform = isUniform ? readUniform() : undefined
    const viewport = readViewport()
    const following = stickToEnd()
    const request = scrollRequest()
    const list = isLL ? (src as LinkedList) : null
    const array = list ? null : (src as ReadonlyArray<unknown>)
    const count = list ? list.size : array!.length
    const explicitNav = !prev || prev.request !== request
    // Keep the old page visible until the resource publishes its replacement.
    const arrived = prev && prev.source !== src ? prev.turn : undefined
    let isReactive = false

    const estimateItem = (item: unknown, index: number) => {
      if (uniform !== undefined) return uniform
      const pubsBefore = top().pubs.length
      const size = (itemSize as (item: unknown) => number)(item)
      if (top().pubs.length > pubsBefore) isReactive = true
      if (!isValidSize(size))
        throw new ReatomError(
          `The size of the item ${index} in the virtual "${name}" should be a non-negative finite number, received "${String(size)}".`,
        )
      return size
    }
    const sizeOf = (item: unknown, index: number) =>
      getMeasured(ms, item) ?? estimateItem(item, index)
    const hasMember = (item: unknown) =>
      isWeak(item) && containsLL(list!, item as LLNode)
    const finish = (fields: Partial<CoreState>): CoreState => {
      ms.pending.clear()
      return {
        source: src,
        count,
        columns,
        uniformSize: uniform,
        isReactive,
        request,
        turn: explicitNav
          ? request.turn
          : prev.source === src
            ? prev.turn
            : undefined,
        headNode: null,
        headIndex: 0,
        windowCount: 0,
        beforeSize: 0,
        windowSize: 0,
        scrollOffset: 0,
        items: EMPTY,
        windowSizes: EMPTY_SIZES,
        anchorItem: undefined,
        anchorIndex: -1,
        anchorOffset: 0,
        ...fields,
        totalSize: Math.max(0, fields.totalSize ?? 0),
      }
    }

    if (count === 0) return finish({})

    const sameSrc = prev?.source === src
    const prevList = list && prev ? (prev.source as LinkedList) : null
    const rel =
      list && prevList && !sameSrc
        ? linkedListCursorShift(prevList, list)
        : null
    const appended = !!rel?.appended
    const prepended = rel?.prepended ?? -1
    const changes =
      list && prevList && !sameSrc ? changesSince(prevList.version, list) : null
    const prevScroll = prev?.scrollOffset ?? 0
    const anchorOn =
      !!prev &&
      !following &&
      !explicitNav &&
      !arrived &&
      prev.anchorIndex >= 0 &&
      (prevScroll > 0 ||
        (prev.columns > 1 && prev.anchorIndex > 0) ||
        (list !== null && prepended > 0))
    const pickScroll = (fallback: number, max: number) => {
      if (arrived && !explicitNav) return arrived === 'next' ? 0 : max
      return clampScroll(
        following ? max : explicitNav ? request.offset : fallback,
        max,
      )
    }

    if (uniform !== undefined && !ms.hasMeasured) {
      const rowCount = Math.ceil(count / columns)
      const totalSize = rowCount * uniform
      let anchorIndex = explicitNav ? (request.index ?? -1) : -1
      let fallback = prevScroll
      if (anchorOn && prev) {
        let index = prev.anchorIndex
        if (!sameSrc) {
          index = !list
            ? resolveArrayAnchor(prev, array!)
            : prepended > 0
              ? index + prepended
              : appended
                ? index
                : hasMember(prev.anchorItem)
                  ? walk(
                      list,
                      () => 0,
                      (node) => node === prev.anchorItem,
                    )!.index
                  : Math.min(index, count - 1)
        }
        anchorIndex = index
        fallback =
          Math.floor(index / columns) * uniform +
          clampAnchor(prev.anchorOffset, uniform)
      }
      const nextScroll = pickScroll(fallback, Math.max(0, totalSize - viewport))
      const firstVis = Math.min(rowCount, rowAt(nextScroll, uniform))
      const end = Math.min(totalSize, nextScroll + viewport)
      const last = rowAt(end, uniform)
      const lastVis = Math.min(rowCount, last + Number(last * uniform < end))
      const firstRow = Math.max(0, firstVis - overscan)
      const endRow = Math.min(rowCount, lastVis + overscan)
      const headIndex = Math.min(count, firstRow * columns)
      const windowCount = Math.min(count, endRow * columns) - headIndex
      const hasAnchor = viewport > 0 && firstVis < rowCount
      // Keep the same item even when reflow puts it in the middle of a row.
      // Replacing it with the row start on every resize accumulates drift.
      if (Math.floor(anchorIndex / columns) !== firstVis)
        anchorIndex = firstVis * columns
      let headNode: null | LLNode = null
      let nextItems: ReadonlyArray<unknown> | undefined
      if (list) {
        const shift = !prev?.headNode
          ? null
          : sameSrc || appended
            ? 0
            : prepended > 0
              ? prepended
              : null
        headNode = walkLinkedListIndex(
          list,
          headIndex,
          shift !== null ? prev!.headNode : null,
          shift !== null ? prev!.headIndex + shift : 0,
        )
        nextItems = reuseItems(
          prev?.items,
          sliceLinkedListWindow(list, headNode, windowCount),
        )
      }
      return finish({
        headNode,
        headIndex,
        windowCount,
        beforeSize: firstRow * uniform,
        windowSize: (endRow - firstRow) * uniform,
        totalSize,
        scrollOffset: nextScroll,
        ...(nextItems && {
          items: nextItems,
          anchorItem: hasAnchor
            ? nextItems[anchorIndex - headIndex]
            : undefined,
        }),
        anchorIndex: hasAnchor ? anchorIndex : -1,
        anchorOffset: hasAnchor
          ? Math.max(0, nextScroll - firstVis * uniform)
          : 0,
      })
    }

    let totalSize = 0
    let cursor: null | { node: null | LLNode; index: number; start: number } =
      null
    let anchoredScroll = prevScroll
    let scanSizes: number[] | undefined
    let insertedSizes: Map<unknown, number> | undefined

    const canIncremental =
      !!prev &&
      prev.count > 0 &&
      !prev.isReactive &&
      prev.uniformSize === uniform &&
      (list
        ? sameSrc || appended || (prepended > 0 && !!prev.headNode)
        : sameSrc)

    let incrementalOk = false
    if (canIncremental) {
      let total = prev.totalSize
      let headIndex = prev.headIndex
      let beforeSize = prev.beforeSize
      let anchorIndex = prev.anchorIndex
      let anchorShrunk: undefined | number
      let scroll = prev.scrollOffset
      let ok = true
      const inserted =
        list && !sameSrc && ms.pending.size ? new Set<unknown>() : null

      if (list && !sameSrc) {
        insertedSizes = new Map()
        for (const change of changes!) {
          if (change.kind !== 'insert') continue
          for (const node of change.nodes) {
            const size = sizeOf(node, 0)
            if (isReactive) {
              ok = false
              break
            }
            insertedSizes.set(node, size)
            total += size
            inserted?.add(node)
            if (prepended > 0) {
              beforeSize += size
              if (anchorOn) scroll += size
            }
          }
          if (!ok) break
        }
        if (prepended > 0) {
          headIndex += prepended
          if (anchorOn) anchorIndex += prepended
        }
      }

      const applyDelta = (
        delta: number,
        next: number,
        i: number,
        before: boolean,
      ) => {
        total += delta
        if (before) beforeSize += delta
        if (!anchorOn) return
        if (before || (i >= 0 && i < anchorIndex)) scroll += delta
        else if (i === anchorIndex) anchorShrunk = next
      }

      if (ok) {
        for (const [item, old] of ms.pending) {
          const next = getMeasured(ms, item)!
          if (list) {
            if (inserted?.has(item) || !hasMember(item)) continue
            const pos = prev.items.indexOf(item)
            if (pos < 0) {
              ok = false
              break
            }
            const prevSize =
              old ??
              prev.uniformSize ??
              prev.windowSizes[pos] ??
              estimateItem(item, headIndex + pos)
            if (isReactive) {
              ok = false
              break
            }
            if (next !== prevSize)
              applyDelta(next - prevSize, next, headIndex + pos, false)
          } else {
            let prevSize = old
            for (let i = 0; i < count; i++) {
              if (array![i] !== item) continue
              const pos = i - prev.headIndex
              prevSize ??=
                prev.uniformSize ??
                (pos >= 0 && pos < prev.windowSizes.length
                  ? prev.windowSizes[pos]
                  : undefined) ??
                estimateItem(item, i)
              if (isReactive) {
                ok = false
                break
              }
              applyDelta(next - prevSize, next, i, i < prev.headIndex)
            }
            if (!ok) break
          }
        }
      }

      if (ok) {
        totalSize = total
        if (anchorShrunk !== undefined)
          scroll +=
            clampAnchor(prev.anchorOffset, anchorShrunk) - prev.anchorOffset
        anchoredScroll = scroll
        if (!list || prev.headNode)
          cursor = {
            node: list ? prev.headNode : null,
            index: headIndex,
            start: beforeSize,
          }
        incrementalOk = true
      }
    }

    if (!incrementalOk) {
      scanSizes = []
      const anchorNode =
        anchorOn && prev && list && hasMember(prev.anchorItem)
          ? prev.anchorItem
          : null
      const anchorIdx =
        anchorOn && prev
          ? list
            ? Math.min(prev.anchorIndex, count - 1)
            : resolveArrayAnchor(prev, array!)
          : -1
      walk(
        src,
        (item, i) => {
          const size = sizeOf(item, i)
          scanSizes!.push(size)
          totalSize += size
          return size
        },
        (item, i, start, size) => {
          if (
            anchorOn &&
            (anchorNode ? item === anchorNode : i === anchorIdx)
          ) {
            cursor = { node: list ? (item as LLNode) : null, index: i, start }
            anchoredScroll = start + clampAnchor(prev?.anchorOffset ?? 0, size)
          }
          return false
        },
      )
    }

    const prevWinStart = incrementalOk
      ? prev!.headIndex + (prepended > 0 ? prepended : 0)
      : -1
    const sizeAt = (item: unknown, i: number) => {
      if (scanSizes) return scanSizes[i]!
      const measuredSize = getMeasured(ms, item)
      if (measuredSize !== undefined) return measuredSize
      const insertedSize = insertedSizes?.get(item)
      if (insertedSize !== undefined) return insertedSize
      if (prevWinStart >= 0) {
        const winPos = i - prevWinStart
        if (winPos >= 0 && winPos < prev!.windowSizes.length)
          return prev!.windowSizes[winPos]!
      }
      return estimateItem(item, i)
    }
    const nextScroll = pickScroll(
      anchorOn ? anchoredScroll : prevScroll,
      Math.max(0, totalSize - viewport),
    )

    const distCursor = cursor ? Math.abs(nextScroll - cursor.start) : Infinity
    const distTail = totalSize - nextScroll
    let [index, pos, node]: [number, number, null | LLNode] =
      distCursor <= nextScroll && distCursor <= distTail
        ? [cursor!.index, cursor!.start, cursor!.node]
        : nextScroll <= distTail
          ? [0, 0, list ? list.head : null]
          : [count, totalSize, null]

    const itemAt = (cur: null | LLNode, i: number) => (list ? cur : array![i])
    const stepBack = () => {
      index--
      if (list) node = node ? getListPrev(list, node)! : list.tail!
      pos -= sizeAt(itemAt(node, index), index)
    }

    while (index > 0 && pos > nextScroll) stepBack()
    if (index === 0) pos = 0
    while (index < count) {
      const size = sizeAt(itemAt(node, index), index)
      if (pos + size > nextScroll) break
      pos += size
      index++
      if (list) node = getListNext(list, node!)
    }

    const [visIndex, visPos, visNode] = [index, pos, node]
    for (let step = 0; step < overscan && index > 0; step++) stepBack()
    const [headIndex, headNode, beforeSize] = [
      index,
      node,
      index === 0 || pos < 0 ? 0 : pos,
    ]

    const windowItems: unknown[] = []
    const windowSizes: number[] = []
    let windowSize = 0
    let curPos = beforeSize
    const pushItem = () => {
      const item = itemAt(node, index)
      const size = sizeAt(item, index)
      windowItems.push(item)
      windowSizes.push(size)
      windowSize += size
      curPos += size
      if (list) node = getListNext(list, node!)
      index++
    }
    while (index < visIndex) pushItem()
    curPos = visPos
    while (index < count && curPos < nextScroll + viewport) pushItem()
    for (let step = 0; step < overscan && index < count; step++) pushItem()

    const hasAnchor = viewport > 0 && visIndex < count
    return finish({
      headNode: list && headIndex < count ? headNode : null,
      headIndex,
      windowCount: windowItems.length,
      beforeSize,
      windowSize,
      totalSize:
        headIndex === 0 && windowItems.length === count
          ? windowSize
          : totalSize,
      scrollOffset: nextScroll,
      items: reuseItems(prev?.items, windowItems),
      windowSizes,
      anchorItem: hasAnchor ? itemAt(visNode, visIndex) : undefined,
      anchorIndex: hasAnchor ? visIndex : -1,
      anchorOffset: hasAnchor ? Math.max(0, nextScroll - visPos) : 0,
    })
  }, `${name}._core`)

  const items = computed((prev?: ReadonlyArray<unknown>) => {
    const state = core()
    return state.items.length === state.windowCount
      ? state.items
      : reuseItems(
          prev,
          (state.source as ReadonlyArray<unknown>).slice(
            state.headIndex,
            state.headIndex + state.windowCount,
          ),
        )
  }, `${name}.items`)

  const view = computed((prev?: ViewState<unknown>): ViewState<unknown> => {
    const state = core()
    const current = items()
    return prev?.items === current &&
      prev.offset === state.headIndex &&
      prev.size === state.count
      ? prev
      : { items: current, offset: state.headIndex, size: state.count }
  }, name)

  const totalSize = computed(() => core().totalSize, `${name}.totalSize`)
  const scrollOffset = computed(
    () => core().scrollOffset,
    `${name}.scrollOffset`,
  )
  const padding = computed((prev?: VirtualPadding): VirtualPadding => {
    const state = core()
    const before = state.beforeSize
    const after = Math.max(0, state.totalSize - before - state.windowSize)
    return prev?.before === before && prev.after === after
      ? prev
      : { before, after }
  }, `${name}.padding`)
  const stickyInset = computed(
    () => Math.min(0, readViewport() - core().windowSize),
    `${name}.stickyInset`,
  )

  const scrollTo = action((offset: number) => {
    offset = readNum(offset, 'offset')
    const { paging } = options
    if (!paging) {
      scrollRequest.set({ offset })
      return scrollOffset()
    }

    const current = core()
    const viewport = readViewport()
    const max = current.totalSize - viewport
    const direction = offset > current.scrollOffset ? 'next' : 'prev'
    const edge = direction === 'next' ? offset >= max - 0.5 : offset === 0
    const turn =
      !current.turn &&
      edge &&
      max > 0 &&
      viewport > 0 &&
      current.scrollOffset !== clampScroll(offset, max) &&
      !paging[direction].disabled()

    // Keep an outstanding turn across repeated native scroll events.
    scrollRequest.set({ offset, turn: turn ? direction : current.turn })
    if (turn) {
      // Record the outgoing edge before a synchronous source can change.
      core()
      paging[direction]()
    }
    return scrollOffset()
  }, `${name}.scrollTo`)

  const measure = action((item: unknown, size: number) => {
    if (!isValidSize(size))
      throw new ReatomError(
        `The measured size in the virtual "${name}" should be a non-negative finite number, received "${String(size)}".`,
      )
    const ms = measured()
    const prev = getMeasured(ms, item)
    if (
      prev !== undefined ? prev === size : isUniform && size === readUniform()
    )
      return
    if (readColumns() > 1)
      throw new ReatomError(
        `Multiple columns in the virtual "${name}" require a uniform itemSize.`,
      )
    if (!ms.pending.has(item)) ms.pending.set(item, prev)
    setMeasured(ms, item, size)
    measured.set({ ...ms, hasMeasured: true })
  }, `${name}.measure`)

  const jumpTo = (target: number, total: number, index?: number) => {
    const max = Math.max(0, total - readViewport())
    const clamped = clampScroll(target, max)
    if (clamped < max && stickToEnd()) stickToEnd.set(false)
    if (index === undefined) scrollTo(clamped)
    else {
      scrollRequest.set({ offset: clamped, index })
      scrollOffset()
    }
  }

  const locate = (state: CoreState, index: number, item?: unknown) => {
    const ms = measured()
    const fast = state.uniformSize !== undefined && !ms.hasMeasured
    const sizeAt = fast
      ? () => state.uniformSize!
      : (entry: unknown) =>
          getMeasured(ms, entry) ??
          state.uniformSize ??
          (itemSize as (item: unknown) => number)(entry)
    if (index < 0) {
      if (!isLL) {
        index = (state.source as ReadonlyArray<unknown>).indexOf(item)
        if (index < 0) return null
      } else {
        if (
          !isWeak(item) ||
          !containsLL(state.source as LinkedList, item as LLNode)
        )
          return null
        const pos =
          state.items.length === state.windowCount
            ? state.items.indexOf(item)
            : -1
        if (pos < 0) {
          const found = walk(state.source, sizeAt, (node) => node === item)
          if (!found || state.columns === 1) return found
          index = found.index
        } else index = state.headIndex + pos
      }
    }
    if (fast)
      return {
        index,
        start: Math.floor(index / state.columns) * state.uniformSize!,
        size: state.uniformSize!,
      }
    const winPos = index - state.headIndex
    if (
      state.items.length === state.windowCount &&
      winPos >= 0 &&
      winPos < state.windowCount
    ) {
      let start = state.beforeSize
      for (let i = 0; i < winPos; i++)
        start += state.windowSizes[i] ?? sizeAt(state.items[i])
      return {
        index,
        start,
        size: state.windowSizes[winPos] ?? sizeAt(state.items[winPos]),
      }
    }
    return walk(state.source, sizeAt, (_, i) => i === index)
  }

  const alignTo = (
    state: CoreState,
    loc: null | { start: number; size: number },
    align: VirtualAlign,
  ) => {
    if (!loc) return
    const { start, size } = loc
    const end = start + size
    const vp = readViewport()
    const pos = state.scrollOffset
    const target =
      align === 'start'
        ? start
        : align === 'end'
          ? end - vp
          : align === 'center'
            ? (start + end - vp) / 2
            : start < pos
              ? start
              : end > pos + vp
                ? Math.min(start, end - vp)
                : undefined
    if (target !== undefined) jumpTo(target, state.totalSize)
  }

  const scrollToIndex = action(
    (index: number, align: VirtualAlign = 'start') => {
      const state = core()
      if (state.count)
        alignTo(
          state,
          locate(
            state,
            Math.min(state.count - 1, Math.floor(readNum(index, 'index'))),
          ),
          align,
        )
    },
    `${name}.scrollToIndex`,
  )

  const scrollToItem = action(
    (item: unknown, align: VirtualAlign = 'start') => {
      const state = core()
      if (state.count) alignTo(state, locate(state, -1, item), align)
    },
    `${name}.scrollToItem`,
  )

  const captureAnchor = (): VirtualAnchor<unknown> | null => {
    const state = core()
    if (state.anchorIndex < 0) return null
    return {
      item:
        state.anchorItem ??
        (state.source as ReadonlyArray<unknown>)[state.anchorIndex],
      index: state.anchorIndex,
      offset: state.anchorOffset,
    }
  }

  const restoreAnchor = action((anchor: VirtualAnchor<unknown>) => {
    const state = core()
    if (!state.count) return void scrollTo(0)
    const index = Math.min(
      Math.max(0, Math.floor(anchor.index)),
      state.count - 1,
    )
    const loc = locate(state, -1, anchor.item) ?? locate(state, index)!
    jumpTo(
      loc.start + clampAnchor(anchor.offset, loc.size),
      state.totalSize,
      loc.index,
    )
  }, `${name}.restoreAnchor`)

  const bindScroller: VirtualAtom<unknown>['bindScroller'] = (
    scroller,
    { observeViewport = true } = {},
  ) => {
    const prevAnchor = scroller.style.overflowAnchor
    scroller.style.overflowAnchor = 'none'
    let reported = scroller.scrollTop
    let frame = 0

    const readHeight = wrap(() => {
      const h = scroller.clientHeight
      if (h > 0 && h !== viewportSize()) viewportSize.set(h)
    })
    const readScroll = wrap(() => {
      const offset = scroller.scrollTop
      if (offset === reported) return
      // Reflow can shorten the scroll range before the scheduled anchor
      // write. A native clamp to that new limit is not user navigation.
      const max = scroller.scrollHeight - scroller.clientHeight
      if (frame && reported > max && Math.abs(offset - max) < 1) {
        reported = offset
        return
      }
      const towardEnd = offset > reported
      reported = offset
      const atEnd = reported >= max - 1
      if (stickToEnd() && !atEnd) stickToEnd.set(false)
      else if (options.stickToEnd && !stickToEnd() && atEnd && towardEnd)
        stickToEnd.set(true)
      if (reported !== scrollOffset()) scrollTo(reported)
    })
    const align = wrap(() => {
      frame = 0
      const target = scrollOffset()
      if (Math.abs(target - reported) < 1) return
      scroller.scrollTop = target
      reported = scroller.scrollTop
    })

    const observer = observeViewport ? new ResizeObserver(readHeight) : null
    if (observer) {
      readHeight()
      observer.observe(scroller)
    }
    scroller.addEventListener('scroll', readScroll, { passive: true })

    let previous: CoreState | undefined
    const unsubscribe = core.subscribe((state) => {
      const { uniformSize, columns, scrollOffset: target } = state
      const prev = previous
      previous = state
      const resized =
        prev && (uniformSize !== prev.uniformSize || columns !== prev.columns)
      // A synchronous page turn can start and finish at the same offset
      // while the native element is still at the outgoing edge.
      const replaced = options.paging && state.source !== prev?.source
      if (!resized && !replaced && target === prev?.scrollOffset) return
      if (Math.abs(target - reported) < 1) {
        if (frame) (cancelAnimationFrame(frame), (frame = 0))
        return
      }
      if (frame) cancelAnimationFrame(frame)
      frame = requestAnimationFrame(align)
      if (resized) {
        // ResizeObserver runs after animation frames. Correct the anchor
        // after the spacer updates but before the browser paints this frame.
        const pending = frame
        queueMicrotask(
          wrap(() => {
            if (frame !== pending) return
            const live = scroller.scrollTop
            const max = scroller.scrollHeight - scroller.clientHeight
            // A native scroll can precede its event. Rebase that position using
            // the old row geometry unless the browser merely clamped it.
            if (
              live !== reported &&
              !(reported > max && Math.abs(live - max) < 1)
            ) {
              const oldSize = prev.uniformSize
              if (!oldSize || !uniformSize || stickToEnd()) return readScroll()
              const row = rowAt(live, oldSize)
              const index = row * prev.columns
              const within = clampAnchor(live - row * oldSize, uniformSize)
              jumpTo(
                Math.floor(index / columns) * uniformSize + within,
                core().totalSize,
                index,
              )
            }
            scroller.scrollTop = scrollOffset()
            reported = scroller.scrollTop
          }),
        )
      }
    })

    return () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      unsubscribe()
      observer?.disconnect()
      scroller.removeEventListener('scroll', readScroll)
      scroller.style.overflowAnchor = prevAnchor
    }
  }

  return view.extend(() => ({
    items,
    scrollOffset,
    scrollTo,
    viewportSize,
    stickToEnd,
    totalSize,
    padding,
    stickyInset,
    measure,
    scrollToIndex,
    scrollToItem,
    captureAnchor,
    restoreAnchor,
    bindScroller,
  })) as VirtualAtom<unknown>
}

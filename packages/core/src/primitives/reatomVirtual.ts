import type { Action, Atom, AtomLike, Computed } from '../core'
import {
  action,
  atom,
  computed,
  isAtom,
  named,
  ReatomError,
  top,
} from '../core'
import { effect, wrap } from '../methods'
import type { Rec, Unsubscribe } from '../utils'
import { isObject } from '../utils'
import {
  changesSince,
  getHeadPrependCount,
  isAppendOnly,
  isLinkedListBatching,
  walkLinkedListIndex,
} from './linkedListBatching'
import type { LinkedList, LinkedListSource, LLNode } from './reatomLinkedList'
import {
  _getLinkedListOrder,
  _reatomArrayLinkedList,
  isLinkedListAtom,
} from './reatomLinkedList'
import type { LinkedListViewSource, ViewAtom, ViewState } from './reatomView'

/** Alignment for `scrollToIndex` and `scrollToItem`. */
export type VirtualAlign = 'start' | 'center' | 'end' | 'nearest'

export interface VirtualOptions<Item> {
  /** Uniform size (number or atom) or per-item estimator along the scroll axis. */
  itemSize: number | AtomLike<number, []> | ((item: Item) => number)
  /** Extra items rendered beyond each viewport edge. Defaults to `1`. */
  overscan?: number
  /** Initial `viewportSize` before `bindScroller`. Defaults to `0`. */
  viewportSize?: number
  /**
   * Pins `scrollOffset` to the end while `true`; a supplied atom resumes on
   * native bottom scroll.
   */
  stickToEnd?: Atom<boolean>
}

/** Spacer sizes before and after the rendered window. */
export interface VirtualPadding {
  before: number
  after: number
}

/** First visible item and its pixel offset from `scrollOffset`. */
export interface VirtualAnchor<Item> {
  item: Item
  index: number
  offset: number
}

export interface VirtualAtom<Item> extends ViewAtom<Item> {
  /** Clamped scroll offset; pinned to the end while `stickToEnd` is `true`. */
  scrollOffset: Computed<number>
  /** Scrolls to `offset` and returns the clamped `scrollOffset`. */
  scrollTo: Action<[offset: number], number>
  /** Visible viewport size along the scroll axis. */
  viewportSize: Atom<number>
  /** Keeps `scrollOffset` pinned to the end while `true`. */
  stickToEnd: Atom<boolean>
  /** Total content size along the scroll axis. */
  totalSize: Computed<number>
  /** Spacer sizes before and after the rendered items. */
  padding: Computed<VirtualPadding>
  /**
   * `top`/`bottom` inset for a `position: sticky` wrapper: `min(0, viewportSize
   *
   * - RenderedSize)`.
   */
  stickyInset: Computed<number>
  /**
   * Records the measured size of an item, anchoring visible items when above
   * the viewport.
   */
  measure: Action<[item: Item, size: number], void>
  /** Scrolls to the item at `index`. `align` defaults to `'start'`. */
  scrollToIndex: Action<[index: number, align?: VirtualAlign], void>
  /** Scrolls to `item` if present in the source. `align` defaults to `'start'`. */
  scrollToItem: Action<[item: Item, align?: VirtualAlign], void>
  /**
   * Captures the first visible item (excluding overscan), or `null` if none is
   * visible.
   */
  captureAnchor: () => VirtualAnchor<Item> | null
  /** Restores a captured anchor, falling back to `anchor.index` if removed. */
  restoreAnchor: Action<[anchor: VirtualAnchor<Item>], void>
  /** Linked list of `render(item)` for items in the current window. */
  reatomMap: <T extends Rec>(
    render: (item: Item) => T,
    name?: string,
  ) => LinkedListSource<LLNode<T>>
  /**
   * Connects a vertical scroll element to the virtual model and returns its
   * cleanup.
   */
  bindScroller: (scroller: HTMLElement) => Unsubscribe
}

interface SizeLookup {
  o: WeakMap<object, number>
  p: Map<unknown, number>
}

interface MeasuredState extends SizeLookup {
  estimates: SizeLookup
  hasMeasured: boolean
  pending: Map<unknown, undefined | number>
}

interface CoreState {
  source: unknown
  count: number
  uniformSize: undefined | number
  impure: undefined | SizeLookup
  request: { offset: number }
  headNode: null | LLNode
  headIndex: number
  windowCount: number
  beforeSize: number
  windowSize: number
  totalSize: number
  scrollOffset: number
  items: null | ReadonlyArray<unknown>
  anchorItem: unknown
  anchorIndex: number
  anchorOffset: number
}

const UNRESOLVED = Symbol('unresolved')
const EMPTY: ReadonlyArray<unknown> = Object.freeze([])

const newLookup = (): SizeLookup => ({ o: new WeakMap(), p: new Map() })
const isWeak = (v: unknown): v is object =>
  isObject(v) || typeof v === 'function'
const getSize = (m: SizeLookup, k: unknown) =>
  isWeak(k) ? m.o.get(k) : m.p.get(k)
const setSize = (m: SizeLookup, k: unknown, v: number) =>
  isWeak(k) ? m.o.set(k, v) : m.p.set(k, v)
const isValidSize = (v: unknown): v is number =>
  typeof v === 'number' && v >= 0 && v !== Infinity
const sameItems = (a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>) =>
  a.length === b.length && a.every((item, i) => item === b[i])
const clampAnchor = (offset: number, size: number) => {
  const c = offset > 0 ? offset : 0
  return size <= 0 ? 0 : c < size ? c : Math.max(0, size - 1)
}

const alignOffset = (
  start: number,
  end: number,
  viewport: number,
  pos: number,
  align: VirtualAlign,
) => {
  if (align === 'start') return start
  if (align === 'end') return end - viewport
  if (align === 'center') return (start + end - viewport) / 2
  if (start < pos) return start
  if (end > pos + viewport) return Math.min(start, end - viewport)
  return undefined
}

const resolveArrayAnchor = (
  prev: CoreState,
  arr: ReadonlyArray<unknown>,
  count: number,
) => {
  const item =
    prev.anchorItem === UNRESOLVED
      ? (prev.source as ReadonlyArray<unknown>)[prev.anchorIndex]
      : prev.anchorItem
  if (prev.anchorIndex < count && arr[prev.anchorIndex] === item)
    return prev.anchorIndex
  const found = arr.indexOf(item)
  return found >= 0 ? found : Math.min(prev.anchorIndex, count - 1)
}

/**
 * Virtualized rendering state over a sequence driven by scroll geometry,
 * cursor-based incremental windowing, and built-in identity scroll anchoring.
 */
export function reatomVirtual<Node extends LLNode>(
  source: LinkedListViewSource<Node>,
  options: VirtualOptions<Node>,
  name?: string,
): VirtualAtom<Node>
export function reatomVirtual<Item>(
  source: Computed<ReadonlyArray<Item>>,
  options: VirtualOptions<Item>,
  name?: string,
): VirtualAtom<Item>
export function reatomVirtual(
  source: LinkedListViewSource | Computed<ReadonlyArray<unknown>>,
  options: VirtualOptions<unknown>,
  name: string = named(`${source.name}.virtual`),
): VirtualAtom<unknown> {
  const { itemSize, overscan: overscanOpt = 1 } = options
  const isUniform = typeof itemSize === 'number' || isAtom(itemSize)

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

  const isLL = isLinkedListAtom(source)
  const hasNode = (list: LinkedList, node: unknown): boolean => {
    if (!isWeak(node)) return false
    if (typeof (source as LinkedListSource).has === 'function')
      return (source as LinkedListSource).has(node as LLNode)
    const prev = (node as LLNode)[list.LL_PREV]
    return (prev ? prev[list.LL_NEXT] : list.head) === node
  }

  const viewportSize = atom(options.viewportSize ?? 0, `${name}.viewportSize`)
  const readViewport = () => readNum(viewportSize(), 'viewportSize')
  const stickToEnd = options.stickToEnd ?? atom(false, `${name}.stickToEnd`)
  const scrollRequest = atom({ offset: 0 }, `${name}._scrollRequest`)
  const measured = atom(
    (): MeasuredState => ({
      ...newLookup(),
      estimates: newLookup(),
      hasMeasured: false,
      pending: new Map(),
    }),
    `${name}._measured`,
  )

  const estimate = (
    ms: MeasuredState,
    item: unknown,
    index: number,
    u: undefined | number,
    impure?: SizeLookup,
  ) => {
    if (u !== undefined) return { size: u, isPure: true }
    const cached = getSize(impure ?? ms.estimates, item)
    if (cached !== undefined) return { size: cached, isPure: !impure }
    const deps = top().pubs.length
    const size = (itemSize as (item: unknown) => number)(item)
    if (!isValidSize(size))
      throw new ReatomError(
        `The size of the item ${index} in the virtual "${name}" should be a non-negative finite number, received "${String(size)}".`,
      )
    const isPure = !impure && top().pubs.length === deps
    if (isPure) setSize(ms.estimates, item, size)
    else if (impure) setSize(impure, item, size)
    return { size, isPure }
  }

  const walkSource = (
    src: unknown,
    sizeAt: (item: unknown, i: number) => number,
    match: (item: unknown, i: number, start: number, size: number) => boolean,
  ) => {
    let start = 0
    if (isLL) {
      const list = src as LinkedList
      let i = 0
      for (let n = list.head; n; n = n[list.LL_NEXT], i++) {
        const size = sizeAt(n, i)
        if (match(n, i, start, size)) return { node: n, index: i, start, size }
        start += size
      }
      return null
    }
    const arr = src as ReadonlyArray<unknown>
    for (let i = 0; i < arr.length; i++) {
      const size = sizeAt(arr[i], i)
      if (match(arr[i], i, start, size))
        return { node: null as null | LLNode, index: i, start, size }
      start += size
    }
    return null
  }

  const core = computed((prev?: CoreState): CoreState => {
    const src = source()
    const ms = measured()
    if (isLL && isLinkedListBatching(source))
      throw new ReatomError(
        `Can't compute the virtual "${name}" inside the batching of its linked list.`,
      )

    const u = isUniform ? readUniform() : undefined
    const viewport = readViewport()
    const following = stickToEnd()
    const request = scrollRequest()
    const list = isLL ? (src as LinkedList) : null
    const array = list ? null : (src as ReadonlyArray<unknown>)
    const count = list ? list.size : array!.length
    const explicitNav = !prev || prev.request !== request

    const finish = (f: Partial<CoreState>): CoreState => {
      ms.pending.clear()
      const total = f.totalSize ?? 0
      return {
        source: src,
        count,
        uniformSize: u,
        request,
        impure: undefined,
        headNode: null,
        headIndex: 0,
        windowCount: 0,
        beforeSize: 0,
        windowSize: 0,
        scrollOffset: 0,
        items: EMPTY,
        anchorItem: undefined,
        anchorIndex: -1,
        anchorOffset: 0,
        ...f,
        totalSize: total > 0 ? total : 0,
      }
    }

    if (count === 0)
      return finish({ impure: prev?.impure ? newLookup() : undefined })

    const prevList = list && prev ? (prev.source as LinkedList) : null
    const sameSrc = prev?.source === src
    const changes =
      list && prevList && !sameSrc ? changesSince(prevList.version, list) : null
    const appended = !!(
      list &&
      prevList &&
      changes &&
      isAppendOnly(prevList, list)
    )
    const prepended = !appended && changes ? getHeadPrependCount(changes) : -1
    const anchorOn =
      !following &&
      !explicitNav &&
      prev.anchorIndex >= 0 &&
      (prev.scrollOffset > 0 || (list !== null && prepended > 0))

    if (u !== undefined && !ms.hasMeasured) {
      const totalSize = count * u
      const maxScroll = Math.max(0, totalSize - viewport)
      let target = following
        ? maxScroll
        : explicitNav
          ? request.offset
          : prev.scrollOffset
      if (anchorOn) {
        let idx = prev.anchorIndex
        if (!sameSrc) {
          if (!list) idx = resolveArrayAnchor(prev, array!, count)
          else if (prepended > 0) idx += prepended
          else if (!appended)
            idx = hasNode(list, prev.anchorItem)
              ? walkSource(
                  list,
                  () => 0,
                  (n) => n === prev.anchorItem,
                )!.index
              : Math.min(idx, count - 1)
        }
        target = idx * u + clampAnchor(prev.anchorOffset, u)
      }

      const nextScroll = Math.min(Math.max(0, target), maxScroll)
      const firstVis = Math.min(count, Math.floor(nextScroll / u))
      const lastVis = Math.max(
        firstVis,
        Math.min(count, Math.ceil((nextScroll + viewport) / u)),
      )
      const headIndex = Math.max(0, firstVis - overscan)
      const windowCount = Math.min(count, lastVis + overscan) - headIndex
      const hasAnchor = viewport > 0 && firstVis < count

      let headNode: null | LLNode = null
      let nextItems: null | ReadonlyArray<unknown> = null
      let anchorItem: unknown = UNRESOLVED
      if (list) {
        const shift = !prev?.headNode
          ? -1
          : sameSrc || appended
            ? 0
            : prepended > 0
              ? prepended
              : -1
        headNode = walkLinkedListIndex(
          list,
          headIndex,
          shift >= 0 ? prev!.headNode : null,
          shift >= 0 ? prev!.headIndex + shift : 0,
        )
        const col: unknown[] = []
        for (
          let n = headNode;
          n && col.length < windowCount;
          n = n[list.LL_NEXT]
        )
          col.push(n)
        nextItems = prev?.items && sameItems(prev.items, col) ? prev.items : col
        anchorItem = hasAnchor ? col[firstVis - headIndex] : undefined
      }

      return finish({
        headNode,
        headIndex,
        windowCount,
        beforeSize: headIndex * u,
        windowSize: windowCount * u,
        totalSize,
        scrollOffset: nextScroll,
        items: nextItems,
        anchorItem,
        anchorIndex: hasAnchor ? firstVis : -1,
        anchorOffset: hasAnchor ? Math.max(0, nextScroll - firstVis * u) : 0,
      })
    }

    const { pending } = ms
    let totalSize = 0
    let impure = prev?.impure ? newLookup() : undefined
    let cursorValid = false
    let cursorNode: null | LLNode = null
    let cursorIndex = 0
    let cursorStart = 0
    let anchoredScroll = prev?.scrollOffset ?? 0

    const tryIncremental = () => {
      if (
        !prev ||
        !prev.count ||
        prev.impure ||
        prev.uniformSize !== u ||
        !(list
          ? sameSrc || appended || (prepended > 0 && prev.headNode)
          : sameSrc)
      )
        return false

      let total = prev.totalSize
      let headIndex = prev.headIndex
      let beforeSize = prev.beforeSize
      let anchorIndex = prev.anchorIndex
      let anchorShrunk: undefined | number
      let scroll = prev.scrollOffset
      const inserted =
        list && !sameSrc && pending.size ? new Set<unknown>() : null

      if (list && !sameSrc) {
        for (const c of changes!) {
          if (c.kind !== 'insert') continue
          for (const node of c.nodes) {
            const mv = getSize(ms, node)
            const r =
              mv !== undefined
                ? { size: mv, isPure: true }
                : estimate(ms, node, 0, u)
            if (!r.isPure) return false
            total += r.size
            inserted?.add(node)
            if (prepended > 0) {
              beforeSize += r.size
              if (anchorOn) scroll += r.size
            }
          }
        }
        if (prepended > 0) {
          headIndex += prepended
          if (anchorOn) anchorIndex += prepended
        }
      }

      let labels: undefined | WeakMap<LLNode, number>
      const hit = (delta: number, next: number, idx: number, pre: boolean) => {
        total += delta
        if (pre) beforeSize += delta
        if (!anchorOn) return
        if (pre || (idx >= 0 && idx < anchorIndex)) scroll += delta
        else if (idx === anchorIndex) anchorShrunk = next
      }

      for (const [item, old] of pending) {
        const next = getSize(ms, item)!
        if (list) {
          if (inserted?.has(item) || !hasNode(list, item)) continue
          let oldSize = old
          if (oldSize === undefined) {
            const r = estimate(ms, item, 0, u)
            if (!r.isPure) return false
            oldSize = r.size
          }
          const delta = next - oldSize
          if (!delta) continue
          const winPos = prev.items ? prev.items.indexOf(item) : -1
          let pre = false
          if (winPos < 0 && prev.headNode && headIndex > 0) {
            labels ??= _getLinkedListOrder(source as LinkedListSource)().labels
            pre =
              (labels.get(item as LLNode) ?? Infinity) <
              (labels.get(prev.headNode) ?? -Infinity)
          }
          hit(delta, next, winPos >= 0 ? headIndex + winPos : -1, pre)
        } else {
          let oldSize = old
          for (let i = 0; i < count; i++) {
            if (array![i] !== item) continue
            if (oldSize === undefined) {
              const r = estimate(ms, item, i, u)
              if (!r.isPure) return false
              oldSize = r.size
            }
            hit(next - oldSize, next, i, i < prev.headIndex)
          }
        }
      }

      totalSize = total
      if (anchorShrunk !== undefined)
        scroll +=
          clampAnchor(prev.anchorOffset, anchorShrunk) - prev.anchorOffset
      anchoredScroll = scroll
      if (!list || prev.headNode) {
        cursorValid = true
        cursorNode = list ? prev.headNode : null
        cursorIndex = headIndex
        cursorStart = beforeSize
      }
      return true
    }

    if (!tryIncremental()) {
      const anchorNode =
        anchorOn && list && hasNode(list, prev.anchorItem)
          ? prev.anchorItem
          : null
      const anchorIdx = anchorOn
        ? list
          ? Math.min(prev.anchorIndex, count - 1)
          : resolveArrayAnchor(prev, array!, count)
        : -1
      walkSource(
        src,
        (item, i) => {
          const mv = getSize(ms, item)
          if (mv !== undefined) return ((totalSize += mv), mv)
          const r = estimate(ms, item, i, u, impure)
          if (!r.isPure && !impure)
            setSize((impure = newLookup()), item, r.size)
          return ((totalSize += r.size), r.size)
        },
        (item, index, start, size) => {
          if (
            anchorOn &&
            (anchorNode ? item === anchorNode : index === anchorIdx)
          ) {
            cursorValid = true
            cursorNode = list ? (item as LLNode) : null
            cursorIndex = index
            cursorStart = start
            anchoredScroll = start + clampAnchor(prev.anchorOffset, size)
          }
          return false
        },
      )
    }

    const sizeAt = (item: unknown, i: number) =>
      getSize(ms, item) ?? estimate(ms, item, i, u, impure).size
    const maxScroll = Math.max(0, totalSize - viewport)
    const target = following
      ? maxScroll
      : explicitNav
        ? request.offset
        : anchorOn
          ? anchoredScroll
          : prev.scrollOffset
    const nextScroll = Math.min(Math.max(0, target), maxScroll)

    const dC = cursorValid ? Math.abs(nextScroll - cursorStart) : Infinity
    const dT = totalSize - nextScroll
    let [idx, pos, node]: [number, number, null | LLNode] =
      dC <= nextScroll && dC <= dT
        ? [cursorIndex, cursorStart, cursorNode]
        : nextScroll <= dT
          ? [0, 0, list ? list.head : null]
          : [count, totalSize, null]

    const itemAt = (n: null | LLNode, i: number) => (list ? n : array![i])
    const prevOf = (n: null | LLNode): LLNode =>
      n ? n[list!.LL_PREV]! : list!.tail!

    while (idx > 0 && pos > nextScroll) {
      idx--
      if (list) node = prevOf(node)
      pos -= sizeAt(itemAt(node, idx), idx)
    }
    if (idx === 0) pos = 0
    while (idx < count) {
      const s = sizeAt(itemAt(node, idx), idx)
      if (pos + s > nextScroll) break
      pos += s
      idx++
      if (list) node = node![list.LL_NEXT]
    }

    const visIdx = idx
    const visPos = pos
    const visNode = node
    for (let k = 0; k < overscan && idx > 0; k++) {
      idx--
      if (list) node = prevOf(node)
      pos -= sizeAt(itemAt(node, idx), idx)
    }
    const headIndex = idx
    const headNode = node
    const beforeSize = idx === 0 || pos < 0 ? 0 : pos

    const col: unknown[] = []
    let windowSize = 0
    let curPos = beforeSize
    const push = () => {
      const item = itemAt(node, idx)
      const s = sizeAt(item, idx)
      col.push(item)
      windowSize += s
      curPos += s
      if (list) node = node![list.LL_NEXT]
      idx++
    }
    while (idx < visIdx) push()
    curPos = visPos
    while (idx < count && curPos < nextScroll + viewport) push()
    for (let k = 0; k < overscan && idx < count; k++) push()

    const hasAnchor = viewport > 0 && visIdx < count
    return finish({
      impure,
      headNode: list && headIndex < count ? headNode : null,
      headIndex,
      windowCount: col.length,
      beforeSize,
      windowSize,
      totalSize:
        headIndex === 0 && col.length === count ? windowSize : totalSize,
      scrollOffset: nextScroll,
      items: prev?.items && sameItems(prev.items, col) ? prev.items : col,
      anchorItem: hasAnchor ? itemAt(visNode, visIdx) : undefined,
      anchorIndex: hasAnchor ? visIdx : -1,
      anchorOffset: hasAnchor ? Math.max(0, nextScroll - visPos) : 0,
    })
  }, `${name}._core`)

  const items = computed((prev?: ReadonlyArray<unknown>) => {
    const s = core()
    if (s.items !== null) return s.items
    const sliced = (s.source as ReadonlyArray<unknown>).slice(
      s.headIndex,
      s.headIndex + s.windowCount,
    )
    return prev && sameItems(prev, sliced) ? prev : sliced
  }, `${name}.items`)

  const view = computed((prev?: ViewState<unknown>): ViewState<unknown> => {
    const s = core()
    const cur = items()
    return prev?.items === cur &&
      prev.offset === s.headIndex &&
      prev.size === s.count
      ? prev
      : { items: cur, offset: s.headIndex, size: s.count }
  }, name)

  const totalSize = computed(() => core().totalSize, `${name}.totalSize`)
  const scrollOffset = computed(
    () => core().scrollOffset,
    `${name}.scrollOffset`,
  )
  const padding = computed((prev?: VirtualPadding): VirtualPadding => {
    const s = core()
    const before = s.beforeSize
    const after = Math.max(0, s.totalSize - before - s.windowSize)
    return prev?.before === before && prev.after === after
      ? prev
      : { before, after }
  }, `${name}.padding`)
  const stickyInset = computed(
    () => Math.min(0, readViewport() - core().windowSize),
    `${name}.stickyInset`,
  )

  const scrollTo = action((offset: number) => {
    scrollRequest.set({ offset: readNum(offset, 'offset') })
    return scrollOffset()
  }, `${name}.scrollTo`)

  const measure = action((item: unknown, size: number) => {
    if (!isValidSize(size))
      throw new ReatomError(
        `The measured size in the virtual "${name}" should be a non-negative finite number, received "${String(size)}".`,
      )
    const ms = measured()
    const prev = getSize(ms, item)
    if (
      prev !== undefined
        ? prev === size
        : isUniform
          ? size === readUniform()
          : getSize(ms.estimates, item) === size
    )
      return
    if (!ms.pending.has(item)) ms.pending.set(item, prev)
    setSize(ms, item, size)
    measured.set({ ...ms, hasMeasured: true })
  }, `${name}.measure`)

  const jumpTo = (target: number, total: number) => {
    const max = Math.max(0, total - readViewport())
    const clamped = Math.min(Math.max(0, target), max)
    if (clamped < max && stickToEnd()) stickToEnd.set(false)
    scrollTo(clamped)
  }

  const locate = (
    s: CoreState,
    index: number,
    item?: unknown,
  ): null | { start: number; size: number } => {
    const ms = measured()
    const fast = s.uniformSize !== undefined && !ms.hasMeasured
    const sizeAt = fast
      ? () => s.uniformSize!
      : (entry: unknown, i: number) =>
          getSize(ms, entry) ??
          estimate(ms, entry, i, s.uniformSize, s.impure).size
    if (index < 0) {
      if (!isLL) {
        index = (s.source as ReadonlyArray<unknown>).indexOf(item)
        if (index < 0) return null
      } else {
        const list = s.source as LinkedList
        if (!hasNode(list, item)) return null
        const winPos = s.items ? s.items.indexOf(item) : -1
        if (winPos < 0) return walkSource(list, sizeAt, (n) => n === item)
        index = s.headIndex + winPos
      }
    }
    if (fast) return { start: index * s.uniformSize!, size: s.uniformSize! }
    if (
      s.items &&
      index >= s.headIndex &&
      index < s.headIndex + s.windowCount
    ) {
      let start = s.beforeSize
      for (let i = 0; i < index - s.headIndex; i++)
        start += sizeAt(s.items[i], s.headIndex + i)
      return { start, size: sizeAt(s.items[index - s.headIndex], index) }
    }
    return walkSource(s.source, sizeAt, (_, i) => i === index)
  }

  const alignTo = (
    s: CoreState,
    loc: null | { start: number; size: number },
    align: VirtualAlign,
  ) => {
    if (!loc) return
    const target = alignOffset(
      loc.start,
      loc.start + loc.size,
      readViewport(),
      align === 'nearest' ? s.scrollOffset : 0,
      align,
    )
    if (target !== undefined) jumpTo(target, s.totalSize)
  }

  const scrollToIndex = action(
    (index: number, align: VirtualAlign = 'start') => {
      const s = core()
      if (s.count)
        alignTo(
          s,
          locate(s, Math.min(s.count - 1, Math.floor(readNum(index, 'index')))),
          align,
        )
    },
    `${name}.scrollToIndex`,
  )

  const scrollToItem = action(
    (item: unknown, align: VirtualAlign = 'start') => {
      const s = core()
      if (s.count) alignTo(s, locate(s, -1, item), align)
    },
    `${name}.scrollToItem`,
  )

  const captureAnchor = (): VirtualAnchor<unknown> | null => {
    const s = core()
    if (s.anchorIndex < 0) return null
    const item =
      s.anchorItem === UNRESOLVED
        ? (s.source as ReadonlyArray<unknown>)[s.anchorIndex]
        : s.anchorItem
    return { item, index: s.anchorIndex, offset: s.anchorOffset }
  }

  const restoreAnchor = action((anchor: VirtualAnchor<unknown>) => {
    const s = core()
    if (!s.count) return void scrollTo(0)
    const idx = Math.min(Math.max(0, Math.floor(anchor.index)), s.count - 1)
    const loc = locate(s, -1, anchor.item) ?? locate(s, idx)!
    jumpTo(loc.start + clampAnchor(anchor.offset, loc.size), s.totalSize)
  }, `${name}.restoreAnchor`)

  const reatomMap = <T extends Rec>(
    render: (item: unknown) => T,
    mapName: string = named(`${name}.reatomMap`),
  ) => _reatomArrayLinkedList(items, render, mapName)

  const bindScroller = (scroller: HTMLElement): Unsubscribe => {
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
      const towardEnd = offset > reported
      reported = offset
      const atEnd =
        reported >= scroller.scrollHeight - scroller.clientHeight - 1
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

    readHeight()
    const observer = new ResizeObserver(readHeight)
    observer.observe(scroller)
    scroller.addEventListener('scroll', readScroll, { passive: true })

    const sync = effect(() => {
      if (Math.abs(scrollOffset() - reported) < 1) {
        if (frame) (cancelAnimationFrame(frame), (frame = 0))
        return
      }
      if (frame) cancelAnimationFrame(frame)
      frame = requestAnimationFrame(align)
    }, `${name}._bindScroller`)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      sync.unsubscribe()
      observer.disconnect()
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
    reatomMap,
    bindScroller,
  })) as VirtualAtom<unknown>
}

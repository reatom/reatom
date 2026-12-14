import { action, atom, computed, named } from '../../core'
import { withComputed } from '../../extensions/withComputed'
import {
  checked,
  pageAction,
  positive,
  reatomPageSize,
  validateTotal,
} from './pagination'

export interface IndexPaginationOptions {
  name?: string
  /** One-based initial page. */
  index?: number
  pageSize?: number
  /** Item count. Leave unknown until the first response. */
  total?: number
  /** Maximum number of visible page buttons. */
  windowSize?: number
}

/** Page navigation for a query, a local array or a virtual viewport. */
export const reatomIndexPagination = (
  options: IndexPaginationOptions | number = {},
  modelName?: string,
) => {
  const {
    name = named('indexPagination'),
    index: initial = 1,
    total: count,
    pageSize: size = 100,
    windowSize = 5,
  }: IndexPaginationOptions = typeof options === 'number'
    ? { pageSize: options, name: modelName }
    : options
  positive(windowSize, 'window size')
  const pageSize = reatomPageSize(size, name)
  const total = atom<number | undefined>(
    validateTotal(count),
    `${name}.total`,
  ).extend(checked(validateTotal))
  const pageCount = computed(() => {
    const n = total()
    return n === undefined ? undefined : Math.ceil(n / pageSize())
  }, `${name}.pageCount`)
  const clamp = (value: number) =>
    Math.min(positive(value, 'index'), Math.max(1, pageCount() ?? value))
  const index = atom(positive(initial, 'index'), `${name}.index`).extend(
    checked(clamp),
    withComputed(clamp),
  )
  const offset = computed(() => (index() - 1) * pageSize(), `${name}.offset`)
  const pages = computed(() => {
    const current = index()
    const end = pageCount() ?? current
    const length = Math.min(end, windowSize)
    const start = Math.max(
      1,
      Math.min(current - Math.floor(length / 2), end - length + 1),
    )
    return Array.from({ length }, (_, i) => start + i)
  }, `${name}.pages`)
  const prev = pageAction(
    `${name}.prev`,
    () => index() === 1,
    () => index.set(index() - 1),
  )
  const next = pageAction(
    `${name}.next`,
    () => index() >= (pageCount() ?? Number.MAX_SAFE_INTEGER),
    () => index.set(index() + 1),
  )
  const first = pageAction(
    `${name}.first`,
    () => prev.disabled(),
    () => index.set(1),
  )
  const last = pageAction(
    `${name}.last`,
    () => pageCount() === undefined || next.disabled(),
    () => index.set(pageCount()!),
  )
  const reset = action(() => {
    index.set(initial)
  }, `${name}.reset`)
  return {
    kind: 'index' as const,
    key: (position: number) => position,
    index,
    pageSize,
    total,
    pageCount,
    offset,
    pages,
    first,
    prev,
    next,
    last,
    reset,
  }
}

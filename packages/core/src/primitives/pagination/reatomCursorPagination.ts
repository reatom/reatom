import { action, atom, computed, named, ReatomError } from '../../core'
import { withComputed } from '../../extensions/withComputed'
import { pageAction, reatomPageSize } from './pagination'

export interface CursorPaginationOptions<Cursor> {
  name?: string
  pageSize?: number
  cursor?: Cursor | null
  key?: (cursor: Cursor) => unknown
}

export interface CursorPage<Cursor> {
  /** Omit to use local back history. Explicit null marks the first page. */
  before?: Cursor | null
  after: Cursor | null
}

/** Opaque cursor navigation. A null initial cursor requests the first page. */
export const reatomCursorPagination = <Cursor = string>(
  options: CursorPaginationOptions<Cursor> | number = {},
  modelName?: string,
  cursorKey?: (cursor: Cursor) => unknown,
) => {
  const {
    name = named('cursorPagination'),
    pageSize: size = 100,
    cursor: initial = null,
    key = (cursor: Cursor) => cursor,
  }: CursorPaginationOptions<Cursor> = typeof options === 'number'
    ? { pageSize: options, name: modelName, key: cursorKey }
    : options
  const pageSize = reatomPageSize(size, name)
  type Position = Cursor | null
  type Step = { cursor: Position; back?: Step; forward?: Step }
  const step = atom<Step>({ cursor: initial }, `${name}._step`).extend(
    withComputed(() => {
      // A token belongs to the page size that produced it.
      pageSize()
      return { cursor: initial }
    }),
  )
  const cursor = computed(() => step().cursor, `${name}.cursor`)
  const goTo = action((value: Position) => {
    step.set({ cursor: value })
  }, `${name}.goTo`)
  const reset = action(() => goTo(initial), `${name}.reset`)
  const setPage = action(({ before, after }: CursorPage<Cursor>) => {
    const current = step()
    for (const token of [before, after]) {
      if (
        token != null &&
        current.cursor !== null &&
        Object.is(key(token), key(current.cursor))
      )
        throw new ReatomError('Pagination cursor did not advance')
    }
    step.set({
      cursor: current.cursor,
      back:
        before === undefined
          ? current.back
          : before === null
            ? undefined
            : { cursor: before },
      forward: after == null ? undefined : { cursor: after },
    })
  }, `${name}.setPage`)
  const prevCursor = computed(() => step().back?.cursor, `${name}.prevCursor`)
  const nextCursor = computed(
    () => step().forward?.cursor,
    `${name}.nextCursor`,
  )
  const prev = pageAction(
    `${name}.prev`,
    () => prevCursor() === undefined,
    () => {
      const { cursor, back, forward } = step()
      step.set({ ...back!, forward: { cursor, forward } })
    },
  )
  const next = pageAction(
    `${name}.next`,
    () => nextCursor() === undefined,
    () => {
      const { cursor, back, forward } = step()
      step.set({ ...forward!, back: { cursor, back } })
    },
  )
  return {
    kind: 'cursor' as const,
    key,
    pageSize,
    cursor,
    prevCursor,
    nextCursor,
    prev,
    next,
    goTo,
    reset,
    setPage,
  }
}

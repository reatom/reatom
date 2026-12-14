import type { Atom, Computed } from '../core'
import type { Rec } from '../utils'

export type PaginationDirection = 'seek' | 'before' | 'after'

export interface PaginationRequest<Position> {
  readonly position: Position
  readonly direction: PaginationDirection
  readonly limit: number
}

/** Items always use the source's canonical order, including a before page. */
export interface PaginationPage<Item extends Rec, Position> {
  readonly items: readonly Item[]
  readonly before?: Position | null
  readonly after?: Position | null
  readonly total?: number
  readonly hasBefore?: boolean
  readonly hasAfter?: boolean
}

export interface PaginationBoundaries<Position> {
  before: Position | null
  after: Position | null
  total?: number
}

/** Replaceable position policy; loaded range state belongs to the list. */
export interface PaginationModel<Position> {
  readonly pageSize: Atom<number>
  readonly key: (position: Position) => unknown
  readonly validate: (position: Position) => void
  readonly resolve: <Item extends Rec>(
    request: PaginationRequest<Position>,
    page: PaginationPage<Item, Position>,
  ) => PaginationBoundaries<Position>
}

export type PaginationSource<Item extends Rec, Position> = (
  request: PaginationRequest<Position>,
) =>
  | Promise<PaginationPage<Item, Position>>
  | Computed<Promise<PaginationPage<Item, Position>>>

export interface PaginationState<
  Position,
> extends PaginationBoundaries<Position> {
  initialized: boolean
  position: Position | null
  revision: number
}

export const validatePageSize = (size: number): number => {
  if (!Number.isSafeInteger(size) || size <= 0) {
    throw new Error('Pagination page size must be a positive safe integer')
  }
  return size
}

export const validateTotal = (total: number | undefined) => {
  if (total !== undefined && (!Number.isSafeInteger(total) || total < 0)) {
    throw new Error('Pagination total must be a non-negative safe integer')
  }
}

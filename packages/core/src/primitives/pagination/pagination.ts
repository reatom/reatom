import {
  type Action,
  action,
  type Atom,
  atom,
  type Computed,
  computed,
  ReatomError,
  withMiddleware,
} from '../../core'
import type { Rec } from '../../utils'

export interface PageAction extends Action<[], void> {
  disabled: Computed<boolean>
}

/** Enough for a toolbar or a virtual viewport to navigate either model. */
export interface PageNavigation {
  prev: PageAction
  next: PageAction
}

export const pageAction = (
  name: string,
  blocked: () => boolean,
  move: () => void,
): PageAction => {
  const disabled = computed(blocked, `${name}.disabled`)
  return action(() => {
    if (!disabled()) move()
  }, name).extend(() => ({ disabled }))
}

export const positive = (value: number, field: string) => {
  if (!Number.isSafeInteger(value) || value < 1)
    throw new ReatomError(`Pagination ${field} must be a positive safe integer`)
  return value
}

export const checked = <T extends number | undefined>(
  validate: (value: T) => T,
) =>
  withMiddleware<Atom<T>>(
    () =>
      (next, ...args: [] | [T | ((prev: T) => T)]) => {
        if (!args.length) return next()
        const [value] = args
        return next(
          validate(typeof value === 'function' ? value(next()) : value),
        )
      },
    'read',
  )

export const reatomPageSize = (size: number, name: string) =>
  atom(positive(size, 'page size'), `${name}.pageSize`).extend(
    checked<number>((value) => positive(value, 'page size')),
  )

export const validateTotal = (total: number | undefined) => {
  if (total !== undefined && (!Number.isSafeInteger(total) || total < 0))
    throw new ReatomError(
      'Pagination total must be a non-negative safe integer',
    )
  return total
}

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

/** Position rules for accumulating pages. Custom policies need no UI actions. */
export type PaginationModel<Position> = {
  readonly pageSize: Atom<number>
  readonly key: (position: Position) => unknown
} & (
  | { readonly kind: 'index' | 'cursor' }
  | {
      readonly validate: (position: Position) => void
      readonly resolve: <Item extends Rec>(
        request: PaginationRequest<Position>,
        page: PaginationPage<Item, Position>,
      ) => PaginationBoundaries<Position>
    }
)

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

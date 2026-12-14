import { atom, named, ReatomError } from '../core'
import type { PaginationModel } from './pagination'
import { validatePageSize, validateTotal } from './pagination'

/** Opaque positions. Null is reserved for an exhausted edge; 0 and '' are valid. */
export const reatomCursorPagination = <Position = string>(
  pageSize = 100,
  name: string = named('cursorPagination'),
  key: (position: Position) => unknown = (position) => position,
): PaginationModel<Position> => {
  const validate = (position: Position) => {
    if (position === null || position === undefined) {
      throw new ReatomError('A cursor position must not be null or undefined')
    }
  }
  return {
    pageSize: atom(validatePageSize(pageSize), `${name}.pageSize`),
    key,
    validate,
    resolve: (_request, page) => {
      validateTotal(page.total)
      if (page.before === undefined || page.after === undefined) {
        throw new ReatomError(
          'A cursor page must explicitly declare before and after',
        )
      }
      if (page.before !== null) validate(page.before)
      if (page.after !== null) validate(page.after)
      return { before: page.before, after: page.after, total: page.total }
    },
  }
}

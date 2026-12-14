import { atom, named, ReatomError } from '../core'
import type { PaginationModel } from './pagination'
import { validatePageSize, validateTotal } from './pagination'

/** One-based numeric page positions, with independently configurable page size. */
export const reatomIndexPagination = (
  pageSize = 100,
  name: string = named('indexPagination'),
): PaginationModel<number> => {
  const validate = (position: number) => {
    if (!Number.isSafeInteger(position) || position < 1) {
      throw new ReatomError('Pagination index must be a positive safe integer')
    }
  }
  return {
    pageSize: atom(validatePageSize(pageSize), `${name}.pageSize`),
    key: (position) => position,
    validate,
    resolve: (request, page) => {
      validateTotal(page.total)
      const before =
        page.before !== undefined
          ? page.before
          : page.hasBefore === false ||
              request.position === 1 ||
              page.total === 0
            ? null
            : request.position - 1
      let after = page.after
      if (after === undefined) {
        if (page.hasAfter !== undefined) {
          after = page.hasAfter ? request.position + 1 : null
        } else if (page.total !== undefined) {
          after =
            request.position * request.limit < page.total
              ? request.position + 1
              : null
        } else {
          throw new ReatomError(
            'An index page must declare after, hasAfter, or total',
          )
        }
      }
      if (before !== null) validate(before)
      if (after !== null) validate(after)
      return { before, after, total: page.total }
    },
  }
}

import type { OtlpAttrValue } from '../toOtlpValue.ts'

export type EarlyWebAnalyticsKind = 'view' | 'error' | 'rejection' | 'resource'

export interface EarlyWebAnalyticsRecord {
  timeMs: number
  url: URL
  name: 'view' | 'skip' | 'exception' | 'browser.resource_error'
  attributes: Record<string, OtlpAttrValue>
}

export type EarlyWebAnalyticsReader = (
  allowed: () => boolean,
  accept: (record: EarlyWebAnalyticsRecord) => void,
) => void

/**
 * Claim one document's queue synchronously. A rejected view also hides its
 * failures.
 */
export const readEarlyWebAnalytics =
  (options?: {
    filter?: (kind: EarlyWebAnalyticsKind, path: string) => boolean
  }): EarlyWebAnalyticsReader =>
  (allowed, accept) => {
    const key = Symbol.for('reatom.early.v1')
    let rows: unknown
    try {
      rows = (window as Window & { [key]?: () => unknown })[key]?.()
    } catch {
      return
    }
    if (!Array.isArray(rows) || !rows.length || rows.length > 32 || !allowed())
      return

    const include = (kind: EarlyWebAnalyticsKind, path: string) => {
      try {
        return options?.filter?.(kind, path) !== false
      } catch {
        return false
      }
    }
    const now = performance.now()
    const lastView = rows.findLastIndex((row) => row?.[1] === 'view')
    let url: URL | undefined
    let visible = false
    let previous = -1
    const visit = (ms: number, path: string, current: boolean) => {
      // Assign pathname separately so a path starting with // can never change origin.
      const first = !url
      url = new URL(location.href)
      if (!current) {
        url.pathname = path
        url.search = url.hash = ''
        // The document entry can retain the original campaign after a router swap.
        if (first) {
          const landing = performance.getEntriesByType?.('navigation')[0]?.name
          if (landing && URL.canParse?.(landing)) {
            const original = new URL(landing)
            if (original.origin === url.origin && original.pathname === path)
              url.search = original.search
          }
        }
      }
      visible = include('view', url.pathname)
      accept({
        timeMs: ms,
        url,
        name: visible ? 'view' : 'skip',
        attributes: { 'app.early': true },
      })
    }
    for (let i = 0; i < rows.length; i++) {
      if (!allowed()) return
      const row: unknown = rows[i]
      if (!Array.isArray(row)) continue
      const [ms, kind, a, b] = row
      if (!Number.isInteger(ms) || ms < 0 || ms < previous || ms > now + 1)
        continue
      previous = ms
      const timeMs = Math.round(performance.timeOrigin + ms)
      if (kind === 'view') {
        if (
          typeof a !== 'string' ||
          a.length > 256 ||
          !a.startsWith('/') ||
          /[?#]/.test(a)
        )
          return
        const current = a === location.pathname.slice(0, 256) && i === lastView
        visit(timeMs, a, current)
        continue
      }
      if (!url || !visible) continue
      const attributes: Record<string, OtlpAttrValue> = { 'app.early': true }
      if (
        kind === 'resource' &&
        (a === 'IMG' || a === 'LINK' || a === 'SCRIPT')
      ) {
        if (!include(kind, url.pathname)) continue
        attributes['resource.tag'] = a
        let count = 1
        while (rows[i + 1]?.[1] === kind && rows[i + 1][2] === a) {
          i++
          count++
        }
        if (count > 1) attributes['error.count'] = count
        accept({ timeMs, url, name: 'browser.resource_error', attributes })
      } else if (kind === 'error' || kind === 'rejection') {
        if (!include(kind, url.pathname)) continue
        attributes['exception.type'] = 'Error'
        attributes['exception.source'] =
          kind === 'error' ? 'window.error' : 'unhandledrejection'
        if (
          kind === 'error' &&
          Number.isSafeInteger(a) &&
          Number.isSafeInteger(b)
        ) {
          attributes['code.line.number'] = a
          attributes['code.column.number'] = b
        }
        accept({ timeMs, url, name: 'exception', attributes })
      }
    }
    // Recover the live page if the router did not dispatch an observed event.
    if (url && url.pathname !== location.pathname && allowed())
      visit(Date.now(), location.pathname, true)
  }

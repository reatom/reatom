export interface EarlyWebAnalyticsOptions {
  consent: boolean
  navigationEvent?: string
  /** Collect failure metadata unless explicitly disabled. */
  errors?: boolean
}

/** Keep this function self-contained. Its source also runs in the document head. */
export function installEarlyWebAnalytics(
  options: EarlyWebAnalyticsOptions,
): () => void {
  if (typeof window === 'undefined' || options.consent !== true) return () => {}

  const key = Symbol.for('reatom.early.v1')
  const host = window as Window & { [key]?: () => unknown[] }
  const previous = host[key]
  if (previous)
    return () => {
      previous()
    }

  const rows: unknown[][] = []
  const controller = new AbortController()
  const listen = { capture: true, signal: controller.signal }
  const now = () => Math.round(performance.now())
  let deadline = 0
  let timer: ReturnType<typeof setTimeout>
  const view = () => {
    // Keep the prefix intact and always hand off the latest committed page.
    rows[Math.min(rows.length, 31)] = [
      now(),
      'view',
      location.pathname.slice(0, 256),
    ]
  }
  const start = () => {
    deadline = performance.now() + 15000
    view()
    if (options.navigationEvent)
      document.addEventListener(options.navigationEvent, view, listen)
    if (options.errors !== false) {
      window.addEventListener(
        'error',
        (event) => {
          if (rows.length >= 31) return
          if (event.target === window && event instanceof ErrorEvent)
            rows.push([now(), 'error', event.lineno, event.colno])
          else {
            const tag = (event.target as Element | null)?.tagName
            if (tag === 'IMG' || tag === 'LINK' || tag === 'SCRIPT')
              rows.push([now(), 'resource', tag])
          }
        },
        listen,
      )
      window.addEventListener(
        'unhandledrejection',
        () => {
          if (rows.length < 31) rows.push([now(), 'rejection'])
        },
        listen,
      )
    }

    timer = setTimeout(take, 15000)
  }
  if ((window.document as Document & { prerendering?: boolean })?.prerendering)
    document.addEventListener('prerenderingchange', start, {
      ...listen,
      once: true,
    })
  else start()
  function take() {
    clearTimeout(timer)
    controller.abort()
    // Timers can be throttled while the tab is hidden.
    if (performance.now() >= deadline) rows.length = 0
    return rows.splice(0)
  }
  host[key] = take
  return () => {
    take()
  }
}

/** Inline script body for a classic script element. */
export function earlyWebAnalyticsScript(
  options: EarlyWebAnalyticsOptions,
): string {
  if (options.consent !== true) return ''
  const { navigationEvent, errors } = options
  const args = JSON.stringify({
    consent: true,
    navigationEvent:
      typeof navigationEvent === 'string' ? navigationEvent : undefined,
    errors: typeof errors === 'boolean' ? errors : undefined,
  }).replace(/</g, '\\u003c')
  return `(${installEarlyWebAnalytics.toString()})(${args});`
}

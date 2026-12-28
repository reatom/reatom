import { analyticsLifecycle } from './analyticsLifecycle.ts'
import { browserCaptureOf } from './browserCapture.ts'
import type { BrowserTelemetry } from './captureEngine.ts'
import { mintIdentityId } from './ids.ts'
const key = Symbol.for('@reatom/opentelemetry/navigation-entry-id')
/** Shared document join ID, without persistent storage or analytics identity. */
export const navigationEntryId = (document: Document): string => {
  const host = globalThis as typeof globalThis & {
    [key]?: WeakMap<Document, string>
  }
  const ids = (host[key] ??= new WeakMap())
  let id = ids.get(document)
  if (!id) ids.set(document, (id = mintIdentityId()))
  return id
}

/** Bind delayed document timings to the first view, even with manual routing. */
export const navigationSnapshot = (otel: BrowserTelemetry) => {
  const capture = browserCaptureOf(otel)!
  const lifecycle = analyticsLifecycle(otel)
  const path = globalThis.location?.pathname
  let snapshot = capture.snapshot()
  let settled = !!snapshot.attributes['view.id']
  const resolve = () => {
    if (path !== globalThis.location?.pathname) {
      settled = true
      return
    }
    const next = capture.snapshot()
    if (next.attributes['view.id']) {
      settled = true
      const previous = snapshot.attributes['page.path']
      if (!previous || previous === next.attributes['page.path'])
        snapshot = next
    }
  }
  const hooks = {
    view(id?: string) {
      if (!id && snapshot.attributes['view.id']) snapshot = capture.snapshot()
      if (id && !settled && capture.enabled('logs')) resolve()
    },
  }
  lifecycle.add(hooks)
  capture.attach(() => lifecycle.delete(hooks))
  return () => {
    // Withdrawal may leave diagnostics enabled. Never reuse the old view.
    if (!settled) resolve()
    else if (!lifecycle.id && snapshot.attributes['view.id']) {
      const current = capture.snapshot()
      if (!current.attributes['view.id']) snapshot = current
    }
    return snapshot
  }
}

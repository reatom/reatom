import type { BooleanAtom, Ext } from '@reatom/core'

import { browserCaptureOf } from './browserCapture.ts'
import type { BrowserTelemetry } from './captureEngine.ts'
import { featureControl } from './feature.ts'
import { internalsOf } from './instanceInternals.ts'
import type { OTLP } from './otlp/index.ts'

/**
 * One best-effort diagnostic log per busy checkpoint, with no background timer.
 * Capture and delivery drops overlap and must not be added together.
 */
export const withWatchHealth =
  (): Ext<BrowserTelemetry & { otlp: OTLP }, { watchHealth: BooleanAtom }> =>
  (otel) => ({
    watchHealth: featureControl(otel, 'watchHealth', () => {
      const capture = browserCaptureOf(otel)!
      let previous: Record<string, number> = {}
      let last = -Infinity
      const dispose = internalsOf(otel)!.beforeUnload(() => {
        const now = Date.now()
        if (now - last < 30_000) return
        const local = otel.stats(),
          wire = otel.otlp.stats()
        const current: Record<string, number> = {
          attempted_bytes: wire.attemptedBytes ?? 0,
          captured: local.captured,
          dropped: wire.dropped,
          capture_dropped: local.dropped,
          sent: wire.exported,
          invalid_parent: local.invalidParent,
          flush_timeouts: wire.flushTimeouts,
        }
        for (const [key, value] of Object.entries(wire.droppedByReason))
          current['drop.' + key] = value
        const attrs: Record<string, number> = {
          'watch.pending': wire.active + wire.queued + wire.inFlight,
        }
        for (const [key, value] of Object.entries(current)) {
          const delta = value - (previous[key] ?? 0)
          if (delta || !key.startsWith('drop.')) attrs['watch.' + key] = delta
        }
        previous = current
        if (
          !capture.enabled('logs') ||
          !(
            attrs['watch.captured'] ||
            attrs['watch.dropped'] ||
            attrs['watch.capture_dropped']
          )
        )
          return
        last = now
        capture.log({
          eventName: 'watch.health',
          timeMs: now,
          attributes: attrs,
        })
        previous.captured = otel.stats().captured
      })
      return { dispose }
    }),
  })

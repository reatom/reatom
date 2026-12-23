import type { BrowserTelemetry } from '../captureEngine.ts'
import type { OtlpAttrValue } from '../toOtlpValue.ts'

export type AnalyticsHooks = {
  view?(id: string | undefined): void
  engagement?(attributes: Record<string, OtlpAttrValue>): void
  flush?(reason: 'hide' | 'navigation'): void
}

type Lifecycle = Set<AnalyticsHooks> & { id?: string }
const lifecycles = new WeakMap<BrowserTelemetry, Lifecycle>()

export const analyticsLifecycle = (otel: BrowserTelemetry) => {
  let lifecycle = lifecycles.get(otel)
  if (!lifecycle) lifecycles.set(otel, (lifecycle = new Set()))
  return lifecycle
}

/** Optional extensions may be installed before or after analytics. */
export const onAnalytics = (otel: BrowserTelemetry, hooks: AnalyticsHooks) => {
  const listeners = analyticsLifecycle(otel)
  hooks.view?.(listeners.id)
  listeners.add(hooks)
  return () => {
    listeners.delete(hooks)
  }
}

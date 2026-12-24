import type { BrowserTelemetry } from './captureEngine.ts'
import { mintIdentityId } from './ids.ts'
import type { LogEmission } from './instanceRegistry.ts'

const ids = new WeakMap<BrowserTelemetry, WeakMap<Event, string>>()

export const interactionId = (otel: BrowserTelemetry, event: Event): string => {
  let events = ids.get(otel)
  if (!events) ids.set(otel, (events = new WeakMap()))
  let id = events.get(event)
  if (!id) events.set(event, (id = mintIdentityId()))
  return id
}

export const skipFieldLabel = new WeakMap<
  BrowserTelemetry,
  (emission: LogEmission) => boolean
>()

/** Events already included in a field visit by this instance's capture listener. */
export const fieldEvents = new WeakMap<BrowserTelemetry, WeakSet<Event>>()

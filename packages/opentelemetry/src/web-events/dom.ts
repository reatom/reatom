import type { BooleanAtom } from '@reatom/core'
import type { OtlpAttrValue } from '../toOtlpValue.ts'

export const webCollector: unique symbol = Symbol.for(
  '@reatom/opentelemetry/webCollector',
)

export interface WebCollectorHost {
  [webCollector](
    member: string,
    install: (track: Track) => Collector,
  ): BooleanAtom
}

export type Track = (
  name: string,
  attrs: Record<string, OtlpAttrValue>,
  event?: Event,
) => void
export type Collector = {
  covered?: WeakSet<Event>
  dispose(): void
  flush?(reason: 'hide' | 'navigation'): void
  engagement?(attrs: Record<string, OtlpAttrValue>): void
}

export const label = (element: Element, kind: string) => {
  const name = element.getAttribute('data-analytics-' + kind)
  if (
    name &&
    /^[a-z][a-z0-9._-]{0,63}$/i.test(name) &&
    !element.closest('[data-analytics-ignore]')
  )
    return name
  return undefined
}

export const capture = (events: string[], listener: (event: Event) => void) => {
  for (const event of events) document.addEventListener(event, listener, true)
  return () => {
    for (const event of events)
      document.removeEventListener(event, listener, true)
  }
}

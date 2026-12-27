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

const prefix = 'data-reatom-analytics-'
const legacy = 'data-analytics-'
export const selector = (kind: string) =>
  '[' + prefix + kind + '],[' + legacy + kind + ']'
export const targetOf = (event: Event) =>
  event.composedPath?.()[0] ?? event.target

/** Read all containing exclusions, including ancestors of an open shadow host. */
export function ignored(node: Element | null, ...kinds: string[]): boolean {
  while (node?.closest) {
    const rule = node.closest(selector('ignore'))
    if (!rule) {
      node = (node.getRootNode?.() as ShadowRoot | undefined)?.host ?? null
      continue
    }
    const value = rule.getAttribute(prefix + 'ignore')?.trim()
    if (
      !value ||
      value
        .split(/[\s,]+/)
        .some(
          (token) =>
            token === '*' || kinds.includes(token.replace(/^app\./, '')),
        )
    )
      return true
    node = rule.parentElement ?? (rule.getRootNode() as ShadowRoot).host
  }
  return false
}

/**
 * Labels are explicit. Inferred labels exclude text, URLs, numbers and dynamic
 * suffixes.
 */
export const label = (element: Element, kind: string) => {
  const name =
    element.getAttribute(prefix + kind) ?? element.getAttribute(legacy + kind)
  if (name !== null)
    return /^[a-z][a-z0-9._-]{0,63}$/i.test(name) ? name : undefined
  if (kind === 'impression') return
  for (const attr of ['name', 'id', 'role', 'type']) {
    const value = element.getAttribute(attr)
    if (value && /^[a-z][a-z_-]{0,39}$/i.test(value)) return value
  }
  return element.localName
}

export const capture = (events: string[], listener: (event: Event) => void) => {
  for (const event of events) document.addEventListener(event, listener, true)
  return () => {
    for (const event of events)
      document.removeEventListener(event, listener, true)
  }
}

// A submitter click can synchronously dispatch submit or invalid. Associate
// only its own form, never the next click or another unrelated native event.
const origins = new WeakMap<Event, Event>()
const clicks = new WeakMap<Element, { event: Event; button: Element }>()
export const causeOf = (event: Event) => origins.get(event) ?? event
export const linkForm = (event: Event, element: Element, form: Element) => {
  if (event.type === 'click') {
    clicks.set(form, { event, button: element })
    setTimeout(() => {
      if (clicks.get(form)?.event === event) clicks.delete(form)
    }, 0)
  } else if (
    event.type === 'submit' ||
    event.type === 'invalid' ||
    event.type === 'reset'
  ) {
    const click = clicks.get(form)
    if (!click) return
    const submitter = (event as SubmitEvent).submitter
    if (event.type === 'submit' && submitter !== click.button) return
    origins.set(event, click.event)
    if (event.type !== 'invalid') clicks.delete(form)
  }
}

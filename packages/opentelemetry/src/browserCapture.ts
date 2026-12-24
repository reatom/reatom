import { type AtomLike, bind, top, withMiddleware } from '@reatom/core'

import type { SpanKind, SpanEventInput } from './buildSpan.ts'
import type { BrowserTelemetry } from './captureEngine.ts'
import { OTEL } from './diag.ts'
import type { OtlpAttrValue } from './toOtlpValue.ts'
import type { SpanContext } from './traceContext.ts'
export type CaptureSnapshot = {
  context: SpanContext
  attributes: Record<string, OtlpAttrValue>
  resourceAttributes?: Record<string, OtlpAttrValue>
}
/** Private bridge shared by opt-in browser connectors. Never exported by root. */
export type BrowserCapture = {
  run<T>(fn: () => T): T
  preflightConsent(): void
  diagnosticsChanged(granted: boolean): void
  revokeAnalytics?(): void
  attach(cleanup: () => void, key?: string): () => void
  isTransportUrl(url: string): boolean
  enabled(signal: 'logs' | 'traces'): boolean
  capture(key: string, value: unknown): OtlpAttrValue | undefined
  snapshot(): CaptureSnapshot
  log(input: {
    eventName: string
    timeMs: number
    body?: OtlpAttrValue
    attributes?: Record<string, OtlpAttrValue>
    severityNumber?: number
    snapshot?: CaptureSnapshot
  }): void
  span(input: {
    name: string
    startTimeMs: number
    attributes?: Record<string, OtlpAttrValue>
    snapshot?: CaptureSnapshot
    kind?: SpanKind
  }):
    | {
        context: SpanContext
        readonly finished?: boolean
        traceparent: string
        cancel(): void
        finish(input: {
          endTimeMs: number
          events?: SpanEventInput[]
          droppedEventsCount?: number
          name?: string
          attributes?: Record<string, OtlpAttrValue>
          error?: boolean
        }): void
      }
    | undefined
}
const captures = new WeakMap<BrowserTelemetry, BrowserCapture>()
const metadata = new WeakMap<
  BrowserTelemetry,
  Set<() => Record<string, OtlpAttrValue>>
>()
export const browserCaptureOf = (otel: BrowserTelemetry) => captures.get(otel)
export const installBrowserCapture = (
  otel: BrowserTelemetry,
  capture: BrowserCapture,
) => captures.set(otel, capture)
export const setBrowserMetadata = (
  otel: BrowserTelemetry,
  read: () => Record<string, OtlpAttrValue>,
) => {
  const readers = metadata.get(otel) ?? new Set()
  readers.add(read)
  metadata.set(otel, readers)
  return () => {
    readers.delete(read)
    if (!readers.size) metadata.delete(otel)
  }
}
export const browserMetadataOf = (
  otel: BrowserTelemetry,
): Record<string, OtlpAttrValue> => {
  const attributes: Record<string, OtlpAttrValue> = {}
  for (const read of metadata.get(otel) ?? []) {
    try {
      Object.assign(attributes, read())
    } catch {
      // One optional provider must not hide the other providers.
    }
  }
  return attributes
}

const telemetryKey = Symbol.for('@reatom/opentelemetry/transport-urls')
const telemetryHost = globalThis as typeof globalThis & {
  [telemetryKey]?: Set<string>
}
const telemetryUrls = (telemetryHost[telemetryKey] ??= new Set<string>())
const urlKey = (url: string) => {
  try {
    const parsed = new URL(
      url,
      typeof location === 'undefined' ? undefined : location.href,
    )
    return parsed.origin + parsed.pathname
  } catch {
    return url
  }
}
export const markTelemetryUrl = (url: string) => {
  if (telemetryUrls.size > 256) telemetryUrls.clear()
  telemetryUrls.add(urlKey(url))
}
export const isTelemetryUrl = (url: string) => telemetryUrls.has(urlKey(url))

const consentReaders = new WeakMap<
  BrowserTelemetry,
  () => Record<string, boolean> | undefined
>()
export const effectiveConsentOf = (
  otel: BrowserTelemetry,
): Record<string, boolean> | undefined => {
  const read = consentReaders.get(otel)
  if (!read) return otel().consent
  return read()
}
export const preflightConsent = (otel: BrowserTelemetry): void => {
  const capture = browserCaptureOf(otel)
  if (!capture) throw new Error(OTEL + 'consent requires a telemetry atom')
  capture.preflightConsent()
  if (consentReaders.has(otel))
    throw new Error(OTEL + 'consent is already bound')
}
// Subscribers can coalesce withdrawal and regrant. Observe each direct
// write once per source, even inside a transaction. Computing a policy and
// persisting a form both go through this same binding.
const policyWrites = new WeakMap<AtomLike, Set<(value: unknown) => void>>()
export const listenersFor = (source: AtomLike) => {
  const existing = policyWrites.get(source)
  if (existing) return existing
  const listeners = new Set<(value: unknown) => void>()
  source.extend(
    withMiddleware(() => (next, ...params) => {
      const value = next(...params)
      if (params.length) for (const listener of listeners) listener(value)
      return value
    }),
  )
  policyWrites.set(source, listeners)
  return listeners
}

export const bindConsent = <State>(
  otel: BrowserTelemetry,
  source: AtomLike<State>,
  project: (state: State) => Record<string, boolean>,
): void => {
  preflightConsent(otel)
  const owner = top().root
  let granted = false
  let analytics = false
  const read = (get: () => State) => {
    let consent
    try {
      consent = project(get())
    } catch {
      consent = { diagnostics: false, analytics: false }
    }
    const previous = analytics
    analytics = consent.analytics === true
    if (previous && !analytics) browserCaptureOf(otel)!.revokeAnalytics?.()
    const next = consent.diagnostics !== false
    if (granted !== next) {
      granted = next
      browserCaptureOf(otel)!.diagnosticsChanged(granted)
    }
    return consent
  }
  const bound = bind(() => read(source))
  const listeners = listenersFor(source)
  const onWrite = (value: unknown) => {
    if (top().root === owner) read(() => value as State)
  }
  consentReaders.set(otel, bound)
  let active = true
  const notify = bind(() => {
    if (!active) return
    const consent = bound()
    otel.set((current) => ({ ...current, consent }))
  })
  let stop: (() => void) | undefined
  const cleanup = () => {
    if (!active) return
    active = false
    listeners.delete(onWrite)
    stop?.()
    consentReaders.delete(otel)
  }
  try {
    listeners.add(onWrite)
    notify()
    stop = source.subscribe(notify, notify)
    browserCaptureOf(otel)!.attach(cleanup)
  } catch (error) {
    cleanup()
    throw error
  }
}

export const hasBoundConsent = (otel: BrowserTelemetry) =>
  consentReaders.has(otel)

/**
 * Persisted RUM identity owns this decision; capture snapshots copy it
 * internally.
 */
const sessionSamplingReaders = new WeakMap<
  BrowserTelemetry,
  () => { id: string; sampled: boolean } | undefined
>()
export const setBrowserSessionSampling = (
  otel: BrowserTelemetry,
  read: () => { id: string; sampled: boolean } | undefined,
) => {
  sessionSamplingReaders.set(otel, read)
  return () => {
    if (sessionSamplingReaders.get(otel) === read)
      sessionSamplingReaders.delete(otel)
  }
}
export const browserSessionSamplingOf = (otel: BrowserTelemetry) => {
  try {
    return sessionSamplingReaders.get(otel)?.()
  } catch {
    return undefined
  }
}

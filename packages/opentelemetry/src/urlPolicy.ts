import type { Ext } from '@reatom/core'
import { browserCaptureOf } from './browserCapture.ts'
import type { BrowserTelemetry } from './captureEngine.ts'
import { assertFeature } from './feature.ts'

export type UrlSource = 'page' | 'network' | 'resource' | 'csp' | 'metadata'

export interface UrlSanitizationOptions {
  /** Replace UUIDs in paths with :uuid. */
  uuid?: boolean
  /** Exact, case-sensitive query keys. Defaults to none. */
  query?: readonly string[]
  /** Keep the fragment only when explicitly enabled. */
  hash?: boolean
  /** Receives a private copy before redaction. Only true accepts the URL. */
  filter?: (url: URL, source: UrlSource) => boolean
  /** Resolve a page or metadata pathname template. Missing matches are omitted. */
  route?: (url: URL) => string | undefined
  /** Receives a sanitized copy. Return a URL or omit this observation. */
  transform?: (url: URL, source: UrlSource) => URL | undefined
}

/** Use the host's route selection without reading or updating navigation state. */
export const reatomRoutePattern =
  (resolve: (url: URL) => { pattern: string } | null | undefined) =>
  (url: URL): string | undefined =>
    resolve(url)?.pattern

type Policy = {
  url(url: URL, source: UrlSource): URL | undefined
  text(value: string, source: UrlSource): string
}
const policies = new WeakMap<BrowserTelemetry, Policy>()

/** Install before eager collectors so their initial snapshots use the policy. */
export const withUrlSanitization =
  (
    options: UrlSanitizationOptions = {},
  ): Ext<BrowserTelemetry, { readonly urlSanitization: true }> =>
  (otel) => {
    assertFeature(otel, 'urlSanitization')
    const capture = browserCaptureOf(otel)!
    const policy = { ...options, query: [...(options.query ?? [])] }
    let busy = false
    policies.set(otel, {
      url(url, source) {
        if (busy) return
        busy = true
        try {
          return capture.run(() => applyPolicy(policy, url, source))
        } finally {
          busy = false
        }
      },
      text: (value, source) => scrubText(otel, value, source),
    })
    return { urlSanitization: true }
  }

const uuid = /[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}/gi

export const sanitizeUrl = (
  otel: BrowserTelemetry,
  url: URL,
  source: UrlSource,
): URL | undefined => {
  const policy = policies.get(otel)
  return policy ? policy.url(url, source) : url
}

const applyPolicy = (
  policy: UrlSanitizationOptions,
  url: URL,
  source: UrlSource,
) => {
  try {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return
    if (policy.filter && policy.filter(new URL(url.href), source) !== true)
      return
    const clean = (input: URL) => {
      const result = new URL(input.href)
      if (result.origin !== url.origin || result.protocol !== url.protocol)
        return
      result.username = result.password = ''
      if (policy.hash !== true) result.hash = ''
      const query = new URLSearchParams()
      result.searchParams.forEach((value, key) => {
        if (policy.query?.includes(key)) query.append(key, value)
      })
      result.search = query.toString()
      if (policy.uuid) result.pathname = result.pathname.replace(uuid, ':uuid')
      return result
    }
    const copy = new URL(url.href)
    if (policy.route && (source === 'page' || source === 'metadata')) {
      const pattern = policy.route(new URL(url.href))
      if (
        typeof pattern !== 'string' ||
        /[?#]/.test(pattern.replace(/(:[\w-]+)\?(?=\/|$)/g, '$1'))
      )
        return
      copy.pathname = pattern || '/'
    }
    const safe = clean(copy)
    if (!safe || !policy.transform) return safe
    const transformed = policy.transform(safe, source)
    return transformed ? clean(transformed) : undefined
  } catch {
    return
  }
}

// Collectors which historically omit credentials, query and fragment.
export const capturedUrl = (
  otel: BrowserTelemetry,
  url: URL,
  source: UrlSource,
) => {
  const safe = sanitizeUrl(otel, url, source)
  return (
    safe &&
    (safe === url ? url.origin + url.pathname : safe.href).slice(0, 2048)
  )
}

export const sanitizeErrorText = (
  otel: BrowserTelemetry,
  value: unknown,
  source: UrlSource = 'resource',
) => {
  return typeof value === 'string'
    ? (policies.get(otel)?.text(value, source) ?? value)
    : value
}

const scrubText = (
  otel: BrowserTelemetry,
  value: string,
  source: UrlSource,
) => {
  return value.slice(0, 16384).replace(/https?:\/\/[^\s)]+/gi, (raw) => {
    try {
      const position = /:\d+:\d+$/.exec(raw)?.[0] ?? ''
      const url = new URL(raw.slice(0, raw.length - position.length))
      const safe = capturedUrl(otel, url, source)
      if (safe) return safe + position
    } catch {}
    return '[redacted]'
  })
}

// Do not serialize the original Error a second time in the console body.
export const sanitizeConsoleArgs = (otel: BrowserTelemetry, args: unknown[]) =>
  policies.has(otel)
    ? args.map((arg) =>
        arg instanceof Error ? '[Error]' : sanitizeErrorText(otel, arg),
      )
    : args

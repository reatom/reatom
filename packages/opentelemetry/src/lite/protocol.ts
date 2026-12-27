export const maxEvents = 20
export const maxBytes = 16384
export const campaignKeys = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const
export const token = (s: unknown): s is string =>
  typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,63}$/.test(s)
export const path = (s: unknown): s is string =>
  typeof s === 'string' &&
  s.length <= 256 &&
  /^\/(?!\/)[^?#\\\s\p{Cc}]*$/u.test(s)
export const host = (s: unknown): s is string =>
  typeof s === 'string' && /^[a-z0-9][a-z0-9.-]{0,252}$/.test(s)
export type Row = [
  number,
  string,
  ...(
    | ['v', string, ...string[]]
    | ['e', number, number, number]
    | ['e', number, number, number, ...ScrollDetails]
    | WebEvent
    | ['c' | 'o' | 'd', string]
    | ['f']
    | Signal
  ),
]

export const vitals = ['CLS', 'FCP', 'INP', 'LCP', 'TTFB'] as const
export const ratings = ['good', 'needs-improvement', 'poor'] as const
export const navigations = [
  'navigate',
  'reload',
  'back_forward',
  'prerender',
] as const
export const initiators = [
  'fetch',
  'xmlhttprequest',
  'script',
  'img',
  'link',
  'css',
  'other',
] as const
export const slowMs = 1000
export const limit = 2147483647
export const maxTimestampMs = 18446744073709
export const validStatus = (n: unknown): n is number =>
  typeof n === 'number' &&
  Number.isInteger(n) &&
  (n === 0 || (n >= 100 && n <= 599))
export function member<T extends string>(
  choices: readonly T[],
  value: unknown,
): value is T {
  return (
    typeof value === 'string' && (choices as readonly string[]).includes(value)
  )
}
export type Signal =
  | ['x', 'window.error' | 'unhandledrejection']
  | ['w', (typeof vitals)[number], number, (typeof ratings)[number]]
  | ['n', (typeof navigations)[number], number, number, number]
  | ['r', (typeof initiators)[number], number, number]

export type ScrollDetails = [boolean, number[], number[]]
export type WebEvent = ['a', string, Record<string, string | number | boolean>]

// These inputs are constructed by the internal DOM collectors. Guard
// against accidentally exporting text or extra fields. The decoder applies
// the full event-specific schema to untrusted wire data.
export function webEvent(
  name: string,
  attrs: Record<string, unknown>,
): WebEvent | undefined {
  if (
    !/^app\.(click|impression|download|outbound|form_(start|submit|invalid|reset|abandon)|field_visit)$/.test(
      name,
    )
  )
    return
  const fields: WebEvent[2] = {}
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'string') {
      if (key === 'field.end_reason') {
        if (!/^(blur|submit|removed|hide|navigation)$/.test(value)) return
      } else if (
        !/^(target|form|field)\.name$/.test(key) ||
        !/^[a-z][a-z0-9._-]{0,63}$/i.test(value)
      )
        return
    } else if (typeof value === 'boolean') {
      if (!/^field\.(changed|invalid)$/.test(key)) return
    } else if (
      typeof value !== 'number' ||
      !Number.isSafeInteger(value) ||
      value < 0 ||
      !/^field\.((focus|blur)_time|duration_ms|first_input_ms|input_count)$/.test(
        key,
      )
    )
      return
    fields[key] = value
  }
  return ['a', name, fields]
}

export function scrollDetails(
  attrs: Record<string, unknown>,
): ScrollDetails | undefined {
  const scrollable = attrs['app.engagement.scrollable']
  const levels = attrs['app.engagement.scroll_thresholds']
  const offsets = attrs['app.engagement.scroll_threshold_ms']
  if (
    typeof scrollable !== 'boolean' ||
    !Array.isArray(levels) ||
    !Array.isArray(offsets) ||
    levels.length > 100 ||
    levels.length !== offsets.length ||
    !levels.every(Number.isFinite) ||
    !offsets.every(Number.isSafeInteger)
  )
    return
  return [scrollable, levels, offsets]
}

import {
  campaignKeys,
  host,
  initiators,
  limit,
  maxBytes,
  maxEvents,
  maxTimestampMs,
  member,
  navigations,
  path,
  ratings,
  slowMs,
  token,
  type ScrollDetails,
  validStatus,
  vitals,
  type WebEvent,
} from './protocol.ts'

const integer = (n: unknown, max: number): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= max

// Thresholds accumulate for the whole view, even across several hide/resume
// intervals. Their offsets can exceed the current interval's visible time.
function validScroll(max: unknown, values: unknown[]): values is ScrollDetails {
  const [scrollable, levels, offsets] = values
  return (
    values.length === 3 &&
    integer(max, 100) &&
    typeof scrollable === 'boolean' &&
    Array.isArray(levels) &&
    Array.isArray(offsets) &&
    levels.length <= 100 &&
    levels.length === offsets.length &&
    levels.every(
      (level, i) =>
        typeof level === 'number' &&
        level <= max &&
        level > (levels[i - 1] ?? 0) &&
        integer(offsets[i], limit) &&
        offsets[i] >= (offsets[i - 1] ?? 0),
    )
  )
}

const label = (name: unknown) =>
  typeof name === 'string' && /^[a-z][a-z0-9._-]{0,63}$/i.test(name)

// Match the DOM collectors' vocabulary exactly. Never forward arbitrary
// action attributes, labels derived from text, or form values.
function parseWebEvent(name: unknown, attrs: unknown): WebEvent | undefined {
  if (!attrs || typeof attrs !== 'object' || Array.isArray(attrs)) return
  const fields: Record<string, unknown> = { ...attrs }
  const count = Object.keys(fields).length
  switch (name) {
    case 'app.outbound':
    case 'app.download':
      if (count && (count !== 1 || !label(fields['target.name']))) return
      break
    case 'app.click':
    case 'app.impression':
      if (count !== 1 || !label(fields['target.name'])) return
      break
    case 'app.form_start':
    case 'app.form_submit':
    case 'app.form_reset':
    case 'app.form_abandon':
    case 'app.form_invalid':
      if (count !== 1 || !label(fields['form.name'])) return
      break
    case 'app.field_visit': {
      const first = fields['field.first_input_ms']
      const duration = fields['field.duration_ms']
      if (
        count !== (first === undefined ? 9 : 10) ||
        !label(fields['form.name']) ||
        !label(fields['field.name']) ||
        !integer(fields['field.focus_time'], maxTimestampMs) ||
        !integer(fields['field.blur_time'], maxTimestampMs) ||
        !integer(duration, limit) ||
        (first !== undefined && !integer(first, duration)) ||
        !integer(fields['field.input_count'], limit) ||
        typeof fields['field.changed'] !== 'boolean' ||
        typeof fields['field.invalid'] !== 'boolean' ||
        !member(
          ['blur', 'submit', 'removed', 'hide', 'navigation'],
          fields['field.end_reason'],
        )
      )
        return
      break
    }
    default:
      return
  }
  return ['a', name, fields as WebEvent[2]]
}

function check(valid: unknown): asserts valid {
  if (!valid) throw new TypeError('Invalid analytics lite payload')
}
type Value = {
  stringValue?: string
  intValue?: string
  doubleValue?: number
  boolValue?: boolean
  arrayValue?: { values: Value[] }
}
const encode = (value: string | number | boolean | number[]): Value => {
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'boolean') return { boolValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  return Number.isInteger(value)
    ? { intValue: String(value) }
    : { doubleValue: value }
}

const attr = (key: string, value: string | number | boolean | number[]) => ({
  key,
  value: encode(value),
})

function record(row: unknown) {
  check(Array.isArray(row))
  const [ms, url, kind, ...args] = row as unknown[]
  check(integer(ms, maxTimestampMs) && ms > 0 && path(url))
  const [a, b, c, d] = args
  const attributes = [attr('url.path', url)]
  let eventName: string
  switch (kind) {
    case 'v':
      check(args.length === 1 + campaignKeys.length && (a === '' || host(a)))
      eventName = 'app.page_view'
      if (a) attributes.push(attr('app.referrer.host', a))
      campaignKeys.forEach((key, i) => {
        const value = args[i + 1]
        if (value === '') return
        check(token(value))
        attributes.push(attr('app.' + key, value))
      })
      break
    case 'e':
      check(
        (args.length === 3 || args.length === 6) &&
          integer(a, limit) &&
          integer(b, a) &&
          integer(c, 100),
      )
      eventName = 'app.page.engagement'
      attributes.push(
        attr('app.engagement.visible_ms', a),
        attr('app.engagement.active_ms', b),
        attr('app.engagement.scroll_max_pct', c),
      )
      if (args.length === 6) {
        const details = args.slice(3)
        check(validScroll(c, details))
        const [scrollable, levels, offsets] = details
        attributes.push(
          attr('app.engagement.scrollable', scrollable),
          attr('app.engagement.scroll_thresholds', levels),
          attr('app.engagement.scroll_threshold_ms', offsets),
        )
      }
      break
    case 'a': {
      const event = parseWebEvent(a, b)
      check(args.length === 2 && event)
      eventName = event[1]
      for (const [key, value] of Object.entries(event[2]))
        attributes.push(attr(key, value))
      break
    }
    case 'c':
      check(args.length === 1 && token(a))
      eventName = 'app.custom'
      attributes.push(attr('app.event.name', a))
      break
    case 'o':
      check(args.length === 1 && host(a))
      eventName = 'app.outbound'
      attributes.push(attr('server.address', a))
      break
    case 'd':
      check(
        args.length === 1 &&
          typeof a === 'string' &&
          /^[a-z0-9]{0,10}$/.test(a),
      )
      eventName = 'app.download'
      if (a) attributes.push(attr('file.extension', a))
      break
    case 'f':
      check(args.length === 0)
      eventName = 'app.form_submit'
      break
    case 'x':
      check(
        args.length === 1 &&
          (a === 'window.error' || a === 'unhandledrejection'),
      )
      eventName = 'exception'
      attributes.push(attr('exception.source', a))
      break
    case 'w':
      check(
        args.length === 3 &&
          member(vitals, a) &&
          typeof b === 'number' &&
          Number.isFinite(b) &&
          b >= 0 &&
          b <= limit &&
          member(ratings, c),
      )
      eventName = 'measurement'
      attributes.push(
        attr('measurement.type', 'web-vitals'),
        attr('web_vital.name', a),
        { key: 'web_vital.value', value: { doubleValue: b } },
        attr('web_vital.rating', c),
        attr('measurement.unit', a === 'CLS' ? '1' : 'ms'),
      )
      break
    case 'n':
      check(
        args.length === 4 &&
          member(navigations, a) &&
          integer(b, limit) &&
          integer(c, limit) &&
          integer(d, limit),
      )
      eventName = 'browser.performance.navigation'
      attributes.push(
        attr('performance.navigation_type', a),
        attr('performance.duration_ms', b),
        attr('performance.response_start_ms', c),
        attr('performance.dom_content_loaded_ms', d),
      )
      break
    case 'r':
      check(
        args.length === 3 &&
          member(initiators, a) &&
          integer(b, limit) &&
          validStatus(c) &&
          (b >= slowMs || c >= 400),
      )
      eventName = 'browser.performance.resource'
      attributes.push(
        attr('performance.initiator_type', a),
        attr('performance.duration_ms', b),
      )
      if (c) attributes.push(attr('http.response.status_code', c))
      break
    default:
      throw new TypeError('Unknown analytics lite event')
  }
  attributes.unshift(attr('event.name', eventName))
  return {
    eventName,
    timeUnixNano: String(ms) + '000000',
    severityNumber: kind === 'x' ? 17 : 9,
    attributes,
  }
}

/**
 * Convert a bounded raw JSON body to OTLP/HTTP JSON logs. Throws on any invalid
 * row.
 */
export function analyticsLiteToOtlp(body: string, serviceName: string) {
  check(
    typeof body === 'string' &&
      body.length <= maxBytes &&
      new TextEncoder().encode(body).length <= maxBytes,
  )
  const batch: unknown = JSON.parse(body)
  check(Array.isArray(batch) && batch.length === 2 && batch[0] === 1)
  const rows: unknown = batch[1]
  check(Array.isArray(rows) && rows.length > 0 && rows.length <= maxEvents)
  return {
    resourceLogs: [
      {
        resource: { attributes: [attr('service.name', serviceName)] },
        scopeLogs: [
          {
            scope: { name: '@reatom/opentelemetry/lite' },
            logRecords: rows.map(record),
          },
        ],
      },
    ],
  }
}

// @vitest-environment jsdom
import { bind, context } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  withWebClicks,
  withWebEvents,
  withWebForms,
  withWebImpressions,
  withWebScroll,
} from '../web-events/index.ts'
import {
  type AnalyticsLite,
  analyticsLiteToOtlp,
  reatomAnalyticsLite,
} from './index.ts'

const post = vi.fn(async (_url: string, _init: RequestInit) => new Response())
const records = (name: string) =>
  post.mock.calls
    .flatMap(
      ([, init]) =>
        analyticsLiteToOtlp(String(init.body), 'test').resourceLogs[0]!
          .scopeLogs[0]!.logRecords,
    )
    .filter((r) => r.eventName === name)
const clients: AnalyticsLite[] = []
function start(consent = true) {
  const client = reatomAnalyticsLite({
    endpoint: '/events',
    consent,
    outboundLinks: true,
    fileDownloads: true,
    formSubmissions: true,
    mapPath: (p) => (p === '/skip' ? null : p),
  })
  clients.push(client)
  return client
}
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', post)
  history.replaceState(null, '', '/one')
  document.body.innerHTML = `
    <a data-analytics-click="learn" href="https://example.org/secret.pdf">secret</a>
    <form data-analytics-form="join"><input data-analytics-field="city" value="secret"></form>
    <div data-analytics-impression="intro"></div>`
})
afterEach(() => {
  clients.splice(0).forEach((client) => client.dispose())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  document.body.replaceChildren()
  post.mockClear()
})
const click = () =>
  document.querySelector('a')!.dispatchEvent(new Event('click'))
const submit = () =>
  document.querySelector('form')!.dispatchEvent(new Event('submit'))
const focus = () =>
  document.querySelector('input')!.dispatchEvent(new Event('focus'))

test('individual extensions replace built-ins, survive consent cycles and detach on dispose', async () => {
  const client = start().extend(withWebClicks(), withWebForms())
  click()
  submit()
  client.webForms.setFalse()
  client.webClicks.setFalse()
  click()
  submit()
  await client.flush()
  expect(records('app.download')).toHaveLength(1)
  expect(records('app.form_submit')).toHaveLength(1)
  client.webClicks.setTrue()
  client.webForms.setTrue()
  focus()
  client.setConsent(false)
  click()
  submit()
  client.setConsent(true)
  click()
  submit()
  await client.flush()
  expect(records('app.field_visit')).toHaveLength(0)
  expect(records('app.download')).toHaveLength(2)
  expect(records('app.form_submit')).toHaveLength(2)
  expect(JSON.stringify(post.mock.calls).includes('secret')).toBe(false)
  client.dispose()
  click()
  submit()
  await client.flush()
  expect(post).toHaveBeenCalledTimes(2)
})

test('manual flush preserves open visits, navigation and hide close them on the correct page', async () => {
  const client = start(false).extend(withWebEvents())
  click()
  client.setConsent(true)
  focus()
  await client.flush()
  expect(records('app.field_visit')).toHaveLength(0)
  history.pushState(null, '', '/skip')
  click()
  submit()
  history.pushState(null, '', '/two')
  focus()
  window.dispatchEvent(new Event('pagehide'))
  const fields = records('app.field_visit')
  expect(fields.map((r) => r.attributes[1]!.value.stringValue)).toEqual([
    '/one',
    '/two',
  ])
  expect(
    fields.map(
      (r) =>
        r.attributes.find((a) => a.key === 'field.end_reason')?.value
          .stringValue,
    ),
  ).toEqual(['navigation', 'hide'])
  expect(records('app.download')).toHaveLength(0)
  expect(records('app.form_submit')).toHaveLength(0)
})

test('one detailed scroll summary per view ignores restored offsets and resets thresholds', async () => {
  const page = document.scrollingElement ?? document.documentElement
  vi.spyOn(page, 'scrollHeight', 'get').mockReturnValue(2000)
  vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(1000)
  vi.spyOn(page, 'scrollTop', 'get').mockReturnValue(600)
  const client = start().extend(withWebScroll({ thresholds: [25, 50, 75] }))
  window.dispatchEvent(new Event('wheel'))
  window.dispatchEvent(new Event('scroll'))
  client.pageView()
  window.dispatchEvent(new Event('scroll'))
  client.pageView()
  await client.flush()
  const summaries = records('app.page.engagement')
  expect(
    summaries.map((r) =>
      r.attributes
        .filter((a) => a.key === 'app.engagement.scroll_max_pct')
        .map((a) => a.value.intValue),
    ),
  ).toEqual([['60'], ['0']])
  expect(String(post.mock.calls[0]![1].body)).toContain('[25,50]')
})

test('late installation and controls respect all active roots', async () => {
  const client = start()
  const other = context.start(() => bind(<T>(fn: () => T) => fn()))
  try {
    other(() => client.setConsent(true))
    const extended = client.extend(withWebClicks())
    extended.webClicks.setFalse()
    click()
    await client.flush()
    expect(records('app.download')).toHaveLength(0)
    await other(client.flush)
    expect(records('app.download')).toHaveLength(1)
    expect(String(post.mock.calls[1]![1].body)).toContain('learn')
  } finally {
    other(client.dispose)
  }
})

test('impressions cancel stale timers on revocation and restart on new views', async () => {
  let visible!: () => void
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: object[]) => void) {
        visible = () =>
          callback([
            {
              target: document.querySelector('div'),
              isIntersecting: true,
              intersectionRatio: 1,
            },
          ])
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  const client = start().extend(withWebImpressions({ minVisibleMs: 50 }))
  visible()
  client.setConsent(false)
  client.setConsent(true)
  vi.advanceTimersByTime(60)
  visible()
  vi.advanceTimersByTime(60)
  client.pageView()
  visible()
  vi.advanceTimersByTime(60)
  await client.flush()
  expect(records('app.impression')).toHaveLength(2)
})

test('overlapping groups fail before attaching any extra collectors', async () => {
  const client = start().extend(withWebForms())
  expect(() => client.extend(withWebEvents())).toThrow('webForms')
  click()
  await client.flush()
  // The original Lite shortcut is still responsible for downloads.
  expect(String(post.mock.calls[0]![1].body)).toContain('"d","pdf"')
  const extended = client.extend(
    withWebEvents({ forms: false, impressions: false }),
  )
  expect(extended.webClicks()).toBe(true)
  expect(extended.webScroll()).toBe(true)
  click()
  await client.flush()
  expect(records('app.download')).toHaveLength(2)
  expect(String(post.mock.calls[1]![1].body)).toContain('learn')
})

test('callbacks from earlier grants and views cannot enqueue into a new view', async () => {
  const calls = vi.spyOn(document, 'addEventListener')
  const client = start(false).extend(withWebClicks())
  const listener = () =>
    calls.mock.calls
      .filter(([name]) => name === 'click')
      .at(-1)![1] as EventListener
  client.setConsent(true)
  const revoked = listener()
  client.setConsent(false)
  client.setConsent(true)
  const previous = listener()
  client.pageView()
  const event = new Event('click')
  Object.defineProperty(event, 'target', { value: document.querySelector('a') })
  revoked(event)
  previous(event)
  click()
  await client.flush()
  expect(records('app.download')).toHaveLength(1)
})

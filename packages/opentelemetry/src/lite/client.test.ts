// @vitest-environment jsdom
import { action, bind, context, isAction, isAtom, notify } from '@reatom/core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  type AnalyticsLite,
  type AnalyticsLiteOptions,
  analyticsLiteToOtlp,
  reatomAnalyticsLite,
} from './index.ts'

const post = vi.fn(async (_url: string, _init: RequestInit) => new Response())
const clients: AnalyticsLite[] = []
function start(options: Partial<AnalyticsLiteOptions> = {}) {
  const client = reatomAnalyticsLite({
    endpoint: '/a',
    consent: true,
    ...options,
  })
  clients.push(client)
  return client
}
const records = () =>
  post.mock.calls.flatMap(
    ([, init]) =>
      analyticsLiteToOtlp(String(init.body), 'site').resourceLogs[0]!
        .scopeLogs[0]!.logRecords,
  )

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', post)
  history.replaceState(
    null,
    '',
    '/home?utm_source=news&utm_content=bad%20value&password=secret#private',
  )
})
afterEach(() => {
  clients.splice(0).forEach((client) => client.dispose())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  post.mockClear()
})

test('explicit consent gates manual and automatic events and revocation discards queued data', async () => {
  const push = history.pushState
  const write = vi.spyOn(Storage.prototype, 'setItem')
  const client = start({ consent: undefined })
  client.pageView()
  client.track('blocked')
  expect(history.pushState).toBe(push)
  await client.flush()
  expect(post).not.toHaveBeenCalled()
  client.setConsent(true)
  client.track('discard')
  client.setConsent(false)
  expect(history.pushState).toBe(push)
  client.track('blocked')
  client.setConsent(true)
  client.track('signup')
  client.track('user@example.org')
  await client.flush()
  expect(records().map((r) => r.eventName)).toEqual([
    'app.page_view',
    'app.custom',
  ])
  expect(post.mock.calls[0]![1]).toMatchObject({
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    keepalive: true,
  })
  const body = String(post.mock.calls[0]![1].body)
  expect(body).toContain('news')
  expect(body).toContain('signup')
  expect(body).not.toMatch(/secret|bad|private|@|blocked|discard/)
  expect(write).not.toHaveBeenCalled()
})

test('SPA shares and restores history hooks, ignores query and handles popstate', async () => {
  const push = history.pushState
  const a = start()
  const b = start()
  a.dispose()
  history.pushState(null, '', '/orders/123')
  history.replaceState(null, '', '/orders/123?q=x')
  history.replaceState(null, '', '/next')
  push.call(history, null, '', '/back')
  window.dispatchEvent(new Event('popstate'))
  await b.flush()
  expect(
    records()
      .filter((r) => r.eventName === 'app.page_view')
      .map((r) => r.attributes[1]!.value.stringValue),
  ).toEqual(['/home', '/orders/123', '/next', '/back'])
  b.dispose()
  expect(history.pushState).toBe(push)
})

test('manual routes can be redacted or excluded', async () => {
  const client = start({
    navigation: 'manual',
    mapPath: (p) => (p === '/home' ? null : '/orders/:id'),
  })
  history.pushState(null, '', '/orders/123')
  client.track('skip')
  client.pageView()
  await client.flush()
  expect(records()).toHaveLength(1)
  expect(records()[0]!.attributes[1]!.value.stringValue).toBe('/orders/:id')
})

test('hidden and pagehide close a single interval, preserving maximum depth across resume', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(
    1000,
  )
  vi.stubGlobal('innerHeight', 200)
  start()
  vi.stubGlobal('scrollY', 600)
  window.dispatchEvent(new Event('scroll'))
  vi.stubGlobal('scrollY', 0)
  window.dispatchEvent(new Event('scroll'))
  await vi.advanceTimersByTimeAsync(35000)
  expect(post).toHaveBeenCalledTimes(1)
  hidden.mockReturnValue(true)
  document.dispatchEvent(new Event('visibilitychange'))
  window.dispatchEvent(new Event('pagehide'))
  await vi.advanceTimersByTimeAsync(5000)
  hidden.mockReturnValue(false)
  document.dispatchEvent(new Event('visibilitychange'))
  vi.advanceTimersByTime(200)
  window.dispatchEvent(new Event('pagehide'))
  expect(
    records()
      .slice(1)
      .map((r) => r.attributes.slice(2).map((a) => a.value.intValue)),
  ).toEqual([
    ['35000', '30000', '80'],
    ['200', '200', '80'],
  ])
})

test('automatic events omit link paths, text and form contents', async () => {
  const client = start({
    outboundLinks: true,
    fileDownloads: true,
    formSubmissions: true,
  })
  document.body.innerHTML =
    '<a href="https://example.org/secret?q=secret"><span>secret</span></a><a href="/secret.pdf">secret</a><form action="/secret"><input value="secret"></form>'
  for (const el of document.querySelectorAll('span,a:nth-child(2),form')) {
    const event = new Event(el.tagName === 'FORM' ? 'submit' : 'click', {
      bubbles: true,
      cancelable: true,
    })
    event.preventDefault()
    el.dispatchEvent(event)
  }
  await client.flush()
  expect(records().map((r) => r.eventName)).toEqual([
    'app.page_view',
    'app.outbound',
    'app.download',
    'app.form_submit',
  ])
  expect(JSON.stringify(records())).not.toContain('secret')
})

test('bounded concurrency, abort on revoke, and failed delivery is isolated', async () => {
  const pending = () =>
    new Promise<Response>((_, reject) => {
      setTimeout(() => reject(new Error()), 1)
    })
  post.mockImplementationOnce(pending).mockImplementationOnce(pending)
  const client = start()
  for (let i = 0; i < 80; i++) client.track('event')
  const done = client.flush()
  expect(post).toHaveBeenCalledTimes(2)
  expect(records()).toHaveLength(40)
  client.setConsent(false)
  expect(post.mock.calls[0]![1].signal?.aborted).toBe(true)
  await vi.advanceTimersByTimeAsync(1)
  await done
})

test('splits by UTF-8 bytes before reaching the row limit', async () => {
  const client = start({
    navigation: 'manual',
    mapPath: () => '/' + '界'.repeat(255),
  })
  history.replaceState(null, '', '/?utm_source=' + 'x'.repeat(64))
  for (let i = 0; i < 9; i++) client.pageView()
  client.track('done')
  await client.flush()
  expect(post).toHaveBeenCalledTimes(2)
  expect(records()).toHaveLength(20)
})

test('Lite exposes reactive consent and mapped views with extensible actions', () => {
  const client = start({
    consent: false,
    mapPath: (path) => (path === '/hidden' ? null : '/public'),
  }).extend((self) => ({
    allow: action(() => self.setConsent(true), 'test.allow'),
  }))
  expect(isAtom(client)).toBe(true)
  for (const command of [
    client.track,
    client.setConsent,
    client.pageView,
    client.flush,
    client.dispose,
  ]) {
    expect(isAction(command)).toBe(true)
  }
  const snapshots: ReturnType<typeof client>[] = []
  const stop = client.subscribe((state) => snapshots.push(state))
  client.allow()
  notify()
  expect(client.consent()).toBe(true)
  expect(client.currentView()).toBe('/public')
  history.pushState(null, '', '/hidden')
  notify()
  expect(client.currentView()).toBeNull()
  client.dispose()
  client.allow()
  notify()
  stop()
  expect(snapshots).toEqual([
    { consent: false, currentView: null },
    { consent: true, currentView: '/public' },
    { consent: true, currentView: null },
    { consent: false, currentView: null },
  ])
})

test('one client isolates consent, callbacks, pending rows and disposal by root', async () => {
  const client = start()
  const run = context.start(() => bind(<T>(fn: () => T) => fn()))
  try {
    expect(run(client)).toEqual({ consent: false, currentView: null })
    run(() => client.track('blocked'))
    await run(client.flush)
    expect(post).toHaveBeenCalledTimes(0)
    run(() => client.setConsent(true))
    run(() => client.track('second'))
    client.track('first')
    history.pushState(null, '', '/shared')
    expect(run(client.currentView)).toBe('/shared')
    expect(client.currentView()).toBe('/shared')
    client.dispose()
    history.pushState(null, '', '/second-only')
    expect(client.currentView()).toBeNull()
    expect(run(client.currentView)).toBe('/second-only')
    await run(client.flush)
    expect(post).toHaveBeenCalledTimes(1)
    const body = String(post.mock.calls[0]![1].body)
    expect(body).toContain('"second"')
    expect(body).toContain('/second-only')
    expect(/blocked|first/.test(body)).toBe(false)
  } finally {
    run(client.dispose)
  }
})

test('Lite shortcuts share inherited and selective ignore rules', async () => {
  const client = start({ outboundLinks: true, formSubmissions: true })
  document.body.innerHTML =
    '<div data-reatom-analytics-ignore="outbound submit"><a href="https://example.org/">x</a><form></form></div><form data-reatom-analytics-ignore></form><form data-reatom-analytics-ignore="click"></form>'
  for (const el of document.querySelectorAll('a,form'))
    el.dispatchEvent(
      new Event(el.tagName === 'FORM' ? 'submit' : 'click', { bubbles: true }),
    )
  await client.flush()
  expect(records().map((r) => r.eventName)).toEqual([
    'app.page_view',
    'app.form_submit',
  ])
})

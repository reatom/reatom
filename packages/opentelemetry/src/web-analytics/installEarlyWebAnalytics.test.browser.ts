import { afterEach, expect, test, vi } from 'vitest'
import {
  earlyWebAnalyticsScript,
  installEarlyWebAnalytics,
} from './installEarlyWebAnalytics.ts'

const key = Symbol.for('reatom.early.v1')
const host = window as Window & { [key]?: () => unknown[][] }
const url = location.href
const state = history.state
const navigate = (path: string) => history.replaceState(null, '', path)
afterEach(() => {
  host[key]?.()
  delete host[key]
  history.replaceState(state, '', url)
  vi.useRealTimers()
})

test.each(['installed', 'inline'])(
  '%s captures only bounded metadata once',
  (mode) => {
    const navigationEvent = 'swap</ScRiPt><script>throw 1</script>'
    const options = { consent: true, navigationEvent }
    navigate('/start?secret#private')
    if (mode === 'inline') {
      const source = earlyWebAnalyticsScript(options)
      expect(source).not.toMatch(/<\/script/i)
      const script = document.createElement('script')
      script.textContent = source
      document.head.append(script)
      script.remove()
    } else installEarlyWebAnalytics(options)
    const take = host[key]!
    expect(take).toBeTypeOf('function')
    installEarlyWebAnalytics(options)
    navigate('/' + 'x'.repeat(300))
    document.dispatchEvent(new Event(navigationEvent))
    window.dispatchEvent(
      new ErrorEvent('error', { message: 'secret', lineno: 5, colno: 9 }),
    )
    window.dispatchEvent(new Event('unhandledrejection'))
    for (const tag of ['img', 'link', 'script', 'div']) {
      const element = document.createElement(tag)
      document.body.append(element)
      element.dispatchEvent(new Event('error'))
      element.remove()
    }
    const rows = take()
    expect(rows.every(([ms]) => Number.isInteger(ms))).toBe(true)
    expect(rows.map((row) => row.slice(1))).toEqual([
      ['view', '/start'],
      ['view', '/' + 'x'.repeat(255)],
      ['error', 5, 9],
      ['rejection'],
      ['resource', 'IMG'],
      ['resource', 'LINK'],
      ['resource', 'SCRIPT'],
    ])
    installEarlyWebAnalytics(options)
    document.dispatchEvent(new Event(navigationEvent))
    window.dispatchEvent(new Event('unhandledrejection'))
    expect(host[key]!()).toEqual([])
  },
)

test('overflow preserves the latest view even after a failure storm', () => {
  installEarlyWebAnalytics({ consent: true, navigationEvent: 'swap' })
  for (let i = 0; i < 50; i++)
    window.dispatchEvent(new Event('unhandledrejection'))
  for (const path of ['/two', '/three']) {
    navigate(path)
    document.dispatchEvent(new Event('swap'))
    window.dispatchEvent(new Event('unhandledrejection'))
  }
  const rows = host[key]!()
  expect(rows).toHaveLength(32)
  expect(rows.at(-1)?.slice(1)).toEqual(['view', '/three'])
})

test('explicit consent and optional listeners', () => {
  installEarlyWebAnalytics({ consent: false })
  expect(host[key]).toBeUndefined()
  installEarlyWebAnalytics({ consent: true, errors: false })
  document.dispatchEvent(new Event('astro:after-swap'))
  window.dispatchEvent(new Event('unhandledrejection'))
  expect(host[key]!()).toHaveLength(1)
})

test.each(['discard', 'expiry'])(
  '%s clears pending data and detaches listeners',
  (mode) => {
    vi.useFakeTimers()
    const discard = installEarlyWebAnalytics({
      consent: true,
      navigationEvent: 'swap',
    })
    if (mode === 'discard') discard()
    else vi.advanceTimersByTime(15000)
    document.dispatchEvent(new Event('swap'))
    expect(host[key]!()).toEqual([])
  },
)

test('prerendering delays the early buffer and its expiry timer', () => {
  vi.useFakeTimers()
  Object.defineProperty(document, 'prerendering', {
    configurable: true,
    value: true,
  })
  try {
    installEarlyWebAnalytics({ consent: true })
    window.dispatchEvent(new Event('unhandledrejection'))
    vi.advanceTimersByTime(16000)
    navigate('/activated')
    Object.defineProperty(document, 'prerendering', {
      configurable: true,
      value: false,
    })
    document.dispatchEvent(new Event('prerenderingchange'))
    expect(host[key]!().map((row) => row.slice(1))).toEqual([
      ['view', '/activated'],
    ])
  } finally {
    Reflect.deleteProperty(document, 'prerendering')
  }
})

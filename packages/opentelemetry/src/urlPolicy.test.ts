import { reatomRoute } from '@reatom/core'
import { expect, onTestFinished, test } from 'vitest'

import { reatomTestTelemetry } from './test-helpers.ts'
import {
  capturedUrl,
  reatomRoutePattern,
  sanitizeErrorText,
  sanitizeUrl,
  withUrlSanitization,
} from './urlPolicy.ts'

let sequence = 0
const setup = () => {
  const otel = reatomTestTelemetry({
    name: 'url-policy-' + sequence++,
    endpoint: null,
  })
  onTestFinished(() => otel.dispose())
  return otel
}
const id = 'aBCd0000-0000-4000-8000-0123456789ab'
const raw =
  'https://user:pass@site.test/orders/' +
  id +
  '?secret=token&utm_source=a&utm_source=b#private'

test('URL policy is instance-local and sanitizes before and after custom transformation', () => {
  const otel = setup()
  const url = new URL(raw)
  expect(sanitizeUrl(otel, url, 'network')).toBe(url)
  expect(capturedUrl(otel, url, 'metadata')).toBe(
    'https://site.test/orders/' + id,
  )
  const expected = 'https://site.test/orders/:uuid?utm_source=a&utm_source=b'
  let input = ''
  otel.extend(
    withUrlSanitization({
      uuid: true,
      query: ['utm_source'],
      hash: false,
      transform(copy) {
        input = copy.href
        copy.username = 'private'
        copy.searchParams.append('secret', 'token')
        copy.hash = 'private'
        return copy
      },
    }),
  )
  expect(sanitizeUrl(otel, url, 'network')?.href).toBe(expected)
  expect(input).toBe(expected)
  expect(url.href).toBe(raw)
  expect(sanitizeErrorText(otel, 'at fn (' + raw + ':10:2)')).toBe(
    'at fn (' + expected + ':10:2)',
  )
})

test('page templates accept Reatom routes and external router matches without navigation', () => {
  const route = reatomRoute('orders/:id')
  const url = new URL(raw)
  const otel = setup().extend(
    withUrlSanitization({ route: reatomRoutePattern(() => route) }),
  )
  expect(sanitizeUrl(otel, url, 'page')?.pathname).toBe('/orders/:id')
  expect(sanitizeUrl(otel, url, 'resource')?.pathname).toBe(url.pathname)
  const external = setup().extend(
    withUrlSanitization({ route: () => '/orders/:order' }),
  )
  expect(capturedUrl(external, url, 'metadata')).toBe(
    'https://site.test/orders/:order',
  )
  expect(url.href).toBe(raw)
})

test('filter failures, missing routes and invalid transforms never fall back to raw URLs', () => {
  for (const options of [
    { filter: () => false },
    {
      filter: () => {
        throw Error()
      },
    },
    { route: () => undefined },
    { transform: () => undefined },
    {
      transform: () => {
        throw Error()
      },
    },
    { transform: () => new URL('https://elsewhere.test/') },
  ]) {
    const otel = setup().extend(withUrlSanitization(options))
    expect(sanitizeUrl(otel, new URL(raw), 'page')).toBeUndefined()
  }
})

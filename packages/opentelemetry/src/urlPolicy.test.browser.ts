import { expect, test } from 'vitest'

import { withBrowserConsoleMonkeypatch } from './browser-console/index.ts'
import { withBrowserCsp } from './browser-csp/index.ts'
import { withBrowserErrors } from './browser-errors/index.ts'
import { withBrowserMetadata } from './browser-metadata/index.ts'
import { browserMetadataOf } from './browserCapture.ts'
import { reatomTestTelemetry } from './test-helpers.ts'
import { withUrlSanitization } from './urlPolicy.ts'

test('browser URL redaction covers metadata, CSP and exception details without changing location', () => {
  const href = location.href
  const raw =
    'https://user:pass@example.org/00000000-0000-4000-8000-0123456789ab?secret=token#fragment'
  const otel = reatomTestTelemetry({
    name: 'url-browser',
    endpoint: null,
  }).extend(
    withUrlSanitization({ uuid: true, route: () => '/:page' }),
    withBrowserMetadata({ pageUrl: true }),
    withBrowserCsp(),
    withBrowserErrors(),
  )
  const prevent = (event: ErrorEvent) => event.preventDefault()
  window.addEventListener('error', prevent)
  try {
    expect(browserMetadataOf(otel)['page.url']).toBe(location.origin + '/:page')
    document.dispatchEvent(
      new SecurityPolicyViolationEvent('securitypolicyviolation', {
        blockedURI: raw,
      }),
    )
    const error = new Error('Failure ' + raw)
    error.stack = 'at fn (' + raw + ':10:2)'
    window.dispatchEvent(
      new ErrorEvent('error', {
        error,
        message: error.message,
        cancelable: true,
      }),
    )
    const records = otel.records() as any[]
    expect(
      records.find((r) => r.eventName === 'securitypolicyviolation')?.attributes
        .blockedURI,
    ).toBe('https://example.org/:uuid')
    const exception = records.find(
      (r) => r.eventName === 'exception',
    )?.attributes
    expect(exception['exception.message']).toBe(
      'Failure https://example.org/:uuid',
    )
    expect(exception['exception.stacktrace']).toBe(
      'at fn (https://example.org/:uuid:10:2)',
    )
    expect(location.href).toBe(href)
  } finally {
    window.removeEventListener('error', prevent)
    otel.dispose()
  }
})

test('console exception URL policy also covers duplicate error arguments', () => {
  const otel = reatomTestTelemetry({
    name: 'url-console',
    endpoint: null,
  }).extend(
    withUrlSanitization(),
    withBrowserConsoleMonkeypatch({ errorsAsExceptions: true }),
  )
  try {
    const raw = 'https://site.test/script?secret=token'
    console.error(new Error(raw), raw)
    const record = otel
      .records()
      .find((item: any) => item.eventName === 'exception')
    expect(JSON.stringify(record)).toContain('https://site.test/script')
    expect(JSON.stringify(record).includes('secret=token')).toBe(false)
  } finally {
    otel.dispose()
  }
})

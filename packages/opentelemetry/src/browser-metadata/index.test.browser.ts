import { action } from '@reatom/core'
import { expect, test, vi } from 'vitest'
import { attrsOf, reatomTestTelemetry } from '../test-helpers.ts'
import { faroTransport } from '../faro/index.ts'
import { withBrowserMetadata } from './index.ts'

test('native browser brands survive metadata provider and Faro wire projection', async () => {
  const bodies: any[] = []
  const otel = reatomTestTelemetry({
    name: 'native-brand-wire',
    endpoint: null,
    transports: [
      faroTransport({
        endpoint: 'https://faro.invalid/brands',
        fetch: async (_url, init) => {
          bodies.push(JSON.parse(String(init?.body)))
          return new Response('', { status: 202 })
        },
      }),
    ],
  }).extend(withBrowserMetadata())
  try {
    otel.log('metadata-brands')
    await otel.flush()
    const expected = (
      navigator as Navigator & {
        userAgentData: { brands: Array<{ brand: string; version: string }> }
      }
    ).userAgentData.brands
      .slice(0, 10)
      .map(({ brand, version }) => ({
        brand: brand.slice(0, 64),
        version: version.slice(0, 32),
      }))
    expect(expected.length).toBeGreaterThan(0)
    expect(bodies[0].meta.browser.brands).toEqual(expected)
  } finally {
    otel.dispose()
  }
})

test('OTLP logs and action spans use the same traffic heuristic', async () => {
  const browser = 'Mozilla/5.0 Chrome/125.0.0.0 Safari/537.36'
  const records: { attributes: { key: string; value: unknown }[] }[] = []
  const otel = reatomTestTelemetry({
    name: 'browser-traffic',
    endpoint: 'https://collector.invalid',
    fetch: async (_url, init) => {
      const body = JSON.parse(String(init?.body))
      records.push(
        ...(body.resourceSpans?.[0].scopeSpans[0].spans ??
          body.resourceLogs[0].scopeLogs[0].logRecords),
      )
      return new Response('{}')
    },
  }).extend(withBrowserMetadata())
  try {
    const work = action(
      () => otel.log('traffic-check'),
      'traffic-check',
    ).extend(otel.withOTel())
    const ua = vi.spyOn(navigator, 'userAgent', 'get')
    const webdriver = vi.spyOn(navigator, 'webdriver', 'get')
    for (const [agent, robot, type] of [
      [browser + ' (compatible; Googlebot/2.1)', false, 'bot'],
      [browser, true, 'bot'],
      [browser, false, 'browser'],
      ['curl/8.0', false, 'bot'],
      ['custom-agent', false, 'unknown'],
    ] as const) {
      ua.mockReturnValue(agent)
      webdriver.mockReturnValue(robot)
      records.length = 0
      work()
      await otel.flush()
      expect(records).toHaveLength(2)
      expect(records.map((r) => attrsOf(r)['traffic.type'])).toEqual([
        type,
        type,
      ])
    }
  } finally {
    vi.restoreAllMocks()
    otel.dispose()
  }
})

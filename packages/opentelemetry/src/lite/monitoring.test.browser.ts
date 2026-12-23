import { expect, test, vi } from 'vitest'

import {
  analyticsLiteToOtlp,
  liteMonitoring,
  reatomAnalyticsLite,
} from './index.ts'

test('Chromium reports buffered navigation and official web-vitals TTFB', async () => {
  const post = vi.spyOn(window, 'fetch').mockResolvedValue(new Response())
  const client = reatomAnalyticsLite({
    endpoint: '/lite',
    consent: true,
    monitoring: liteMonitoring(),
    mapPath: () => '/test',
  })
  try {
    await expect
      .poll(async () => {
        await client.flush()
        const records = post.mock.calls.flatMap(
          ([, init]) =>
            analyticsLiteToOtlp(String(init?.body), 'test').resourceLogs[0]!
              .scopeLogs[0]!.logRecords,
        )
        return records.flatMap((record) => [
          record.eventName,
          ...record.attributes.map((attr) => attr.value.stringValue),
        ])
      })
      .toEqual(
        expect.arrayContaining(['browser.performance.navigation', 'TTFB']),
      )
  } finally {
    client.dispose()
    post.mockRestore()
  }
})

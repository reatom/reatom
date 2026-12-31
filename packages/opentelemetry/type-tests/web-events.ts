import type { BooleanAtom } from '@reatom/core'

import {
  reatomAnalyticsLite,
  reatomBrowserTelemetry,
  reatomOpentelemetry,
  withWebAnalytics,
  withWebClicks,
  withWebEvents,
  withWebForms,
  withWebImpressions,
  withWebScroll,
} from '../src/index.ts'

export function webCollectorsComposeWithBothAnalyticsClients() {
  const options = { name: 'shop', serviceName: 'shop' }
  const lite = reatomAnalyticsLite({ endpoint: '/events' })
  const full = reatomOpentelemetry(options)
  const browser = reatomBrowserTelemetry(options)
  // @ts-expect-error Full clients require an analytics extension first.
  full.extend(withWebEvents())
  // @ts-expect-error Plain browser telemetry does not include analytics.
  browser.extend(withWebClicks())
  // @ts-expect-error Lite already owns analytics.
  lite.extend(withWebAnalytics())
  const clicks = withWebClicks({ downloads: false })
  const forms = withWebForms({ fields: true })
  const scroll = withWebScroll({ thresholds: [30, 50] })
  const impressions = withWebImpressions({ minVisibleMs: 300 })
  const liteEvents = lite.extend(clicks, forms, scroll, impressions)
  const fullEvents = full.extend(
    withWebAnalytics(),
    clicks,
    forms,
    scroll,
    impressions,
  )
  liteEvents.setConsent(true)
  fullEvents.analytics.setTrue()
  for (const client of [liteEvents, fullEvents]) {
    const control: BooleanAtom = client.webForms
    control.toggle()
    client.webClicks.setTrue()
    client.webScroll.setFalse()
    client.webImpressions.reset()
  }
  const group = withWebEvents({ forms: false, impressions: { ratio: 0.6 } })
  const groupedLite = reatomAnalyticsLite({ endpoint: '/events' }).extend(group)
  const groupedBrowser = browser.extend(withWebAnalytics(), group)
  for (const client of [groupedLite, groupedBrowser]) {
    client.webImpressions.setFalse()
    // @ts-expect-error An omitted collector has no runtime control.
    client.webForms.toggle()
  }
  groupedLite.extend(withWebForms()).webForms.toggle()
  groupedBrowser.extend(withWebForms()).webForms.toggle()
  reatomAnalyticsLite({ endpoint: '/events' })
    .extend(withWebEvents())
    .webClicks.toggle()
  // @ts-expect-error DOM event extensions never configure transport.
  withWebEvents({ endpoint: '/events' })
}

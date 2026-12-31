// Named exports retained together in each overview node. These are representative
// entry points, not packages or a claim that every optional feature is loaded.
export const modules = {
  core: ['atom', 'computed', 'action', 'effect'],
  state: ['atom', 'computed'],
  async: ['withAsync', 'withAsyncData', 'wrap'],
  forms: ['reatomForm', 'reatomField'],
  router: ['reatomRoute', 'urlAtom'],
  ui: ['mount', 'jsxEvent'],
  persist: ['withLocalStorage'],
  admin: ['createAdminDevtools'],
  lite: ['reatomAnalyticsLite'],
  kernel: ['reatomTelemetry', 'reatomRecordSink'],
  browser: ['reatomBrowserTelemetry'],
  auto: ['reatomOpentelemetry'],
  engine: ['createCaptureEngine'],
  analytics: ['withWebAnalytics'],
  events: ['withWebEvents'],
  consent: ['withConsent', 'withUrlSanitization'],
  network: ['withBrowserNetworkMonkeypatch'],
  diagnostics: ['withBrowserErrors', 'withWebVitals', 'withBrowserPerformance'],
  delivery: ['withOTLP'],
  gateway: ['analyticsLiteToOtlp'],
  sinks: ['combineSinks', 'reatomRecordSink', 'reatomOTLPSink'],
  context: ['runWithSpanContext'],
}

// Fixtures are bundled, never executed. Each comparison builds both variants
// in full, including glue code. No measurement is a sum of compressed imports.
const lite = (monitor = false) => `
  import * as sdk from '@reatom/opentelemetry'
  const client = sdk.reatomAnalyticsLite({
    endpoint: '/analytics', consent: true,
    ${monitor ? 'monitoring: sdk.liteMonitoring()' : ''}
  })
  client.track('signup')
  await client.flush()
`

function client(
  extension = '',
  { setup = '', automatic = false, config = '' } = {},
) {
  const factory = automatic ? 'reatomOpentelemetry' : 'reatomBrowserTelemetry'
  return `
    import * as sdk from '@reatom/opentelemetry'
    const client = sdk.${factory}({ name: 'shop', serviceName: 'shop', ${config} })
    ${setup}
    const observed = client${extension && `.extend(${extension})`}
    observed.log('checkout')
    await observed.flush()
  `
}

const analytics = 'sdk.withWebAnalytics({ consent: true })'
const network = 'sdk.withBrowserNetworkMonkeypatch()'
const otlp = "sdk.withOTLP({ endpoint: location.origin + '/otel' })"
const faro = "{ endpoint: location.origin + '/collect' }"
const form = `
  import { reatomForm } from '@reatom/core'
  export const checkout = reatomForm({ city: '' }, { name: 'checkout' })
`

// Two comparable product pages. Initialize automatic instrumentation before
// declaring the route, register it before enabling analytics, and sanitize URLs
// in both builds. A host router is outside the measurement.
function product(router) {
  const setup = router
    ? `import { reatomRoute } from '@reatom/core'
       export const goods = reatomRoute('goods/:id')
       const route = sdk.reatomRoutePattern(url => matches(url) ? goods : undefined)`
    : `const route = url => matches(url) ? '/goods/:id' : undefined
       export const afterNavigation = () => observed.analytics.pageView()`
  return client(
    `sdk.withUrlSanitization({ route }),
     sdk.withWebAnalytics({ consent: true, navigation: '${router ? 'urlAtom' : 'manual'}' })`,
    {
      automatic: true,
      setup: `const matches = url => /^\\/goods\\/[^/]+$/.test(url.pathname)
      ${setup}`,
    },
  )
}

function manual(extension = '', actionExtension = '', sink = 'local') {
  return `
    import * as sdk from '@reatom/opentelemetry'
    import { action } from '@reatom/core'
    const local = sdk.reatomRecordSink().sink
    const client = sdk.reatomTelemetry({
      name: 'shop', resource: { 'service.name': 'shop' }, sink: ${sink}
    })${extension && `.extend(${extension})`}
    const quote = action(() => client.log('quote'), 'quote')${actionExtension && `.extend(${actionExtension})`}
    quote()
    await client.flush()
  `
}

export const experiments = {}
function compare(key, label, nodes, baseline, before, entry, after) {
  experiments[key] = { label, nodes, baseline, before, entry, after }
}

compare(
  'reatomRoute',
  'Reatom Router',
  ['router', 'auto', 'analytics', 'consent'],
  'Auto tracing + manual pageView',
  product(false),
  'Auto tracing + goods route + urlAtom',
  product(true),
)
compare(
  'reatomAnalyticsLite',
  'Lite event collectors',
  ['lite', 'events'],
  'Analytics Lite',
  lite(),
  'Lite + withWebEvents',
  lite().replace(
    'client.track',
    'client.extend(sdk.withWebEvents()); client.track',
  ),
)
compare(
  'liteMonitoring',
  'Lite monitoring',
  ['lite', 'diagnostics'],
  'Analytics Lite',
  lite(),
  'Lite + liteMonitoring',
  lite(true),
)
compare(
  'reatomOpentelemetry',
  'Automatic tracing',
  ['browser', 'auto', 'engine'],
  'Browser + OTLP',
  client(otlp),
  'Auto tracing + OTLP',
  client(otlp, { automatic: true }),
)
compare(
  'withWebAnalyticsPreset',
  'Analytics preset',
  ['browser', 'analytics', 'events'],
  'Browser',
  client(),
  'Browser + analytics preset',
  client('sdk.withWebAnalyticsPreset({ consent: true })'),
)
compare(
  'withReactiveSpanEvents',
  'Reactive span events',
  ['auto'],
  'Auto tracing',
  client('', { automatic: true }),
  'Auto + timeline',
  client('sdk.withReactiveSpanEvents()', { automatic: true }),
)
compare(
  'requestTimings',
  'Group timings',
  ['browser', 'network'],
  'Grouped requests',
  client(
    'sdk.withBrowserNetworkMonkeypatch({ aggregate: sdk.aggregateRequests() })',
  ),
  'Groups with timings',
  client(
    'sdk.withBrowserNetworkMonkeypatch({ aggregate: sdk.aggregateRequests({ timings: sdk.requestTimings() }) })',
  ),
)
compare(
  'withWatchHealth',
  'Delivery health',
  ['browser', 'delivery'],
  'Browser + OTLP',
  client(otlp),
  'OTLP with health',
  client(otlp + ').extend(sdk.withWatchHealth()'),
)
compare(
  'aggregateRequests',
  'Request aggregation',
  ['browser', 'network'],
  'Browser + fetch/XHR',
  client(network),
  'Browser + grouped fetch/XHR',
  client(
    'sdk.withBrowserNetworkMonkeypatch({ aggregate: sdk.aggregateRequests() })',
  ),
)

for (const [key, label, node, extension, setup] of [
  ['withWebAnalytics', 'Web analytics', 'analytics', analytics],
  ['withOTLP', 'OTLP export', 'delivery', otlp],
  ['withFaro', 'Faro export', 'delivery', `sdk.withFaro(${faro})`],
  ['withBrowserNetworkMonkeypatch', 'Fetch and XHR', 'network', network],
  ['withBrowserActions', 'Browser actions', 'diagnostics'],
  ['withBrowserMetadata', 'Browser metadata', 'diagnostics'],
  ['withBrowserErrors', 'Error capture', 'diagnostics'],
  ['withBrowserCsp', 'CSP violations', 'diagnostics'],
  ['withBrowserConsoleMonkeypatch', 'Console capture', 'diagnostics'],
  ['withBrowserPerformance', 'Browser performance', 'diagnostics'],
  ['withWebVitals', 'Web Vitals', 'diagnostics'],
  ['withGDPR', 'GDPR form', 'consent'],
  [
    'withConsent',
    'Consent atom',
    'consent',
    "sdk.withConsent(atom({ diagnostics: true }, 'policy'))",
    "import { atom } from '@reatom/core'",
  ],
  ['withUrlSanitization', 'URL sanitization', 'consent'],
  [
    'withAttributes',
    'Context attributes',
    'engine',
    "sdk.withAttributes(() => ({ plan: 'basic' }))",
  ],
  [
    'withJsxInteractions',
    'JSX interactions',
    'ui',
    'sdk.withJsxInteractions(jsxEvent)',
    "import { jsxEvent } from '@reatom/jsx'",
  ],
]) {
  compare(
    key,
    label,
    ['browser', node],
    'Browser',
    client(),
    'Browser + ' + label,
    client(extension ?? `sdk.${key}()`, { setup }),
  )
}

for (const [key, label] of [
  ['withWebEvents', 'All event collectors'],
  ['withWebClicks', 'Clicks'],
  ['withWebForms', 'Form visits'],
  ['withWebScroll', 'Scroll depth'],
  ['withWebImpressions', 'Impressions'],
]) {
  compare(
    key,
    label,
    ['browser', 'analytics', 'events'],
    'Browser + analytics',
    client(analytics),
    'Browser + analytics + ' + label,
    client(`${analytics}, sdk.${key}()`),
  )
}

compare(
  'withFormAnalytics',
  'Model form analytics',
  ['forms', 'browser', 'analytics'],
  'Browser + analytics + form',
  client(analytics, { setup: form }),
  'Form with outcome tracking',
  client(`${analytics}, sdk.withFormAnalytics(checkout, 'checkout')`, {
    setup: form,
  }),
)
compare(
  'readEarlyWebAnalytics',
  'Early buffer reader',
  ['analytics', 'browser'],
  'Browser + analytics',
  client(analytics),
  'Analytics + early reader',
  client(
    'sdk.withWebAnalytics({ consent: true, early: sdk.readEarlyWebAnalytics() })',
  ),
)
compare(
  'strictValueCapture',
  'Strict value capture',
  ['auto', 'consent'],
  'Auto tracing',
  client('', { automatic: true }),
  'Auto tracing + strict serializer',
  client('', {
    automatic: true,
    config: 'valueCapture: sdk.strictValueCapture',
  }),
)
compare(
  'withActionTracing',
  'Trace public actions',
  ['kernel', 'core'],
  'Telemetry + local history + action',
  manual(),
  'Telemetry + automatic action spans',
  manual('sdk.withActionTracing()'),
)
compare(
  'withActionSpans',
  'Trace one action',
  ['kernel', 'core'],
  'Telemetry + local history + action',
  manual(),
  'Telemetry + one instrumented action',
  manual('', 'sdk.withActionSpans(client)'),
)
compare(
  'reatomOTLPSink',
  'OTLP sink',
  ['kernel', 'sinks'],
  'Telemetry + local history + action',
  manual(),
  'Local history + OTLP sink',
  manual(
    '',
    '',
    "sdk.combineSinks(local, sdk.reatomOTLPSink({ name:'remote', endpoint: location.origin + '/otel' }).sink)",
  ),
)
compare(
  'reatomFaroSink',
  'Faro sink',
  ['kernel', 'sinks'],
  'Telemetry + local history + action',
  manual(),
  'Local history + Faro sink',
  manual(
    '',
    '',
    "sdk.combineSinks(local, sdk.reatomFaroSink({ name:'remote', endpoint: location.origin + '/collect' }).sink)",
  ),
)

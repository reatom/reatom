# @reatom/opentelemetry

Trace Reatom actions and state changes, collect browser diagnostics, and send
correlated spans and logs to your backend. Add the features you need with
`.extend()` and import everything from one package.

```ts
import { action, atom, wrap } from '@reatom/core'
import {
  reatomOpentelemetry,
  withGDPR,
  withOTLP,
  withWebAnalytics,
  withBrowserNetworkMonkeypatch,
  withBrowserConsoleMonkeypatch,
  withWebVitals,
  withBrowserPerformance,
} from '@reatom/opentelemetry'

export const otel = reatomOpentelemetry({
  name: 'shop.browser',
  serviceName: 'shop-web',
}).extend(
  // +1 kB: consent form and saved choices
  withGDPR({ categories: { analytics: false, diagnostics: false } }),
  // +7 kB: OTLP delivery, batching and retry
  withOTLP({ endpoint: 'https://shop.example/otel' }),
  // +5 kB: page views, sessions and engagement
  withWebAnalytics(),
  // +2 kB: fetch/XHR spans and distributed trace propagation
  withBrowserNetworkMonkeypatch({
    propagateTraceparent: ['https://api.shop.example'],
  }),
  // +1 kB: console warnings and errors
  withBrowserConsoleMonkeypatch({ levels: ['warn', 'error'] }),
  // +4 kB: CLS, FCP, INP, LCP and TTFB
  withWebVitals(),
  // +2 kB: navigation timings (add resources: true for per-resource data)
  withBrowserPerformance(),
)

// Models defined after setup are traced automatically.
export const cartTotal = atom(0, 'cart.total')
export const checkout = action(async () => {
  const response = await wrap(
    fetch('https://api.shop.example/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ total: cartTotal() }),
    }),
  )
  if (!response.ok) throw new Error(`Checkout failed: ${response.status}`)
  cartTotal.set(0)
}, 'checkout')
```

This example uses `reatomOpentelemetry`, the full automatic tracer: **about
18 kB** before extensions and **about 37 kB** with the complete configuration
above. The lightweight `reatomTelemetry` kernel is **about 1.9 kB**, or **about
4.6 kB** with action instrumentation, value capture, local history and sink
composition, before remote delivery. It omits the full tracer's reactive-update,
route and integrated browser/consent runtime; see [capture models](#choose-your-capture-model).

All sizes are **minified + Brotli**, excluding `@reatom/core` as the application's
shared dependency. Web Vitals is included when used. Size comments show the
incremental cost in the displayed order, rounded **up** to whole decimal kB.
Shared code and compression mean these are estimates, not independent costs
that can be added in any order.

## Install

```sh
npm install @reatom/core @reatom/opentelemetry
```

Create telemetry before defining your application models. Actions become spans,
reactive updates become logs, and `await wrap(...)` preserves their trace context
across asynchronous work. Parameters and results use bounded value snapshots
with sensitive-key redaction. Read the [capture and privacy contract](https://www.reatom.dev/guides/opentelemetry/api/#values-capture)
when recording application data.

The exporter reads its endpoint in the context where you installed `withOTLP`,
even if you never call `clearStack()`. If you installed it in `app.run(...)`,
change the endpoint with `app.run(() => otel.otlp.set({ endpoint }))`.
A change in the default context leaves this exporter on its previous endpoint.

Value capture is on by default. The default serializer masks sensitive keys
such as `apiKey`, `authorization` and `password`. Use `strictValueCapture` to
scrub patterns inside strings or `captureValues: false` to omit automatic
bodies. Choose explicit attributes and manual log contents with care.

## Choose the analytics profile

For traffic and engagement, start with a Reatom Core model. Consent defaults to
off. Grant it after the visitor opts in. The first page view is automatic.

```ts
import { reatomAnalyticsLite } from '@reatom/opentelemetry'

const analytics = reatomAnalyticsLite({ endpoint: '/analytics' })
analytics.setConsent(true)
analytics.track('signup')
await analytics.flush()
```

Lite measures visible time, activity, scroll depth and campaign tags without
persistent identifiers. Add `monitoring: liteMonitoring()` for error categories,
Web Vitals, navigation and slow or failed resource timings. Resource Timing
coverage depends on browser support and response headers.

Extend Lite with the same collectors you use on a full analytics client.
Attach only the ones you need or use `withWebEvents()` to install all four.
The extension takes over from the matching built-in handler.

```ts
import { withWebForms, withWebScroll } from '@reatom/opentelemetry'

const checkout = analytics.extend(
  withWebForms(),
  withWebScroll({ thresholds: [25, 50, 90] }),
)
checkout.webScroll.setFalse()
```

The endpoint must accept the [compact JSON protocol](src/lite/README.md).
On your server, validate and convert the body with
`analyticsLiteToOtlp(rawJsonBody, serviceName)` before forwarding to OTLP logs.
Limit incoming bodies to 16 KiB. Lite uses best-effort delivery without retries.
Run `pnpm size:analytics` for gzip measurements with shared and bundled Core.

For correlated diagnostics, use the browser or full tracer with an OTLP
collector. Install URL rules before collectors that read the current location.

```ts
import {
  aggregateRequests,
  reatomOpentelemetry,
  withBrowserNetworkMonkeypatch,
  withOTLP,
  withUrlSanitization,
  withWebAnalyticsPreset,
} from '@reatom/opentelemetry'

const shop = reatomOpentelemetry({
  name: 'shop',
  serviceName: 'shop-web',
  captureValues: false,
  keepRecords: false,
}).extend(
  withOTLP({ endpoint: location.origin + '/otel', priority: true }),
  withUrlSanitization({ uuid: true, query: [], hash: false }),
  withWebAnalyticsPreset({
    consent: true, // only after a grant
    scroll: { thresholds: [25, 50, 90], throttleMs: 200 },
  }),
  withBrowserNetworkMonkeypatch({
    aggregate: aggregateRequests({ transferSize: true }),
  }),
)

shop.analytics.track('app.conversion', { 'goal.name': 'signup' })
```

The preset includes clicks, outbound links, downloads, forms, scroll and
impressions. For a smaller build, call `.extend(withWebAnalytics(options))`
then `.extend(withWebForms(), withWebScroll())` or select other collectors
individually. Scroll thresholds and maximum depth travel with engagement.
Native clicks and forms also work without JSX. Override inferred names with stable, public labels such as `data-reatom-analytics-form="order"`,
`data-reatom-analytics-field="city"`, `data-reatom-analytics-click="buy"` or
`data-reatom-analytics-impression="offer"`. Add `data-reatom-analytics-ignore` to skip a
subtree. An empty value or `*` skips all automatic web events there.
Use `data-reatom-analytics-ignore="click submit"` for selected events.
Rules on ancestors still apply. Legacy `data-analytics-*` labels remain readable.
This does not suppress manual logs, network spans or other SDKs. Native
`requestSubmit()` fires submit events, while direct `form.submit()` bypasses them.
One `app.field_visit` summarizes focus, input count and end time.
It omits field values. Analytics events respect consent, including manual
`analytics.track()` calls. Revocation can also cancel the retry of other
records sharing the same batch.

With Reatom JSX, add `withJsxInteractions(jsxEvent)` using `jsxEvent` from
`@reatom/jsx`. The same interaction ID links DOM events to application work.
`withFormAnalytics(form, 'order')` links validation, submit and outcome by
attempt. Use `view.id` and `session.id` to group work across multiple traces.

Overlapping requests with a common parent, method and sanitized URL share a
span within a view and interaction. It reports successes, failures, cancellations,
pending requests, latency percentiles and bounded examples. Single requests
keep their usual span. Transfer sizes cover only matched resource timings.
At capacity, OTLP priority favors exceptions and conversions over state updates.
Pass a scoring function returning a number or `undefined` for the default score.

To use route templates, pass `route: reatomRoutePattern(resolveRoute)` where
`resolveRoute(url)` returns a matched Reatom route, or provide a function
returning a public pathname pattern directly. Missing matches suppress that
URL. Review campaign tags and custom attributes separately. URL sanitization
does not inspect arbitrary event data.

## Inspect a timeline in Tempo

Use `withReactiveSpanEvents()` on the automatic client. Open action spans
receive atom and computed changes by model name only. Initialization stays
quiet. Existing update logs stay queryable in Loki. Changes without an open
action do not create a new span. Use stable public model and event names.

```ts
import {
  aggregateRequests,
  withBrowserNetworkMonkeypatch,
  withReactiveSpanEvents,
} from '@reatom/opentelemetry'

const observed = otel.extend(
  withReactiveSpanEvents({ maxEvents: 16 }),
  withBrowserNetworkMonkeypatch({
    aggregate: aggregateRequests({
      events: 'anomalies',
      slowMs: 2000,
      maxEvents: 8,
      transferSize: true,
      filter: (url) => url.pathname !== '/api/payments',
    }),
  }),
)
// Inside an instrumented action, including after await wrap(...):
observed.spanEvent('validation.success')
```

By default groups keep the existing attributes and examples. Enabling events
replaces the error and slowest examples with timestamped `http.request` events.
The summary still covers the entire group. Anomalies include failures,
cancellations and calls reaching the threshold (default 1000 ms). Use
`events: 'all'` to include routine completions for diagnostics. Requests
excluded by the filter keep individual client spans and their own parent IDs
for propagation. Set propagation separately on trusted origins.

Groups default to 8 events, actions to 16. Both cap at 32 per span.
`droppedEventsCount` counts omitted eligible events, including any removed
by the OTLP exporter to keep the span within 16 KiB. A summary exceeding
that budget on its own still drops. The network event includes duration,
HTTP status and cancellation only. No query or request body is copied.

`withBrowserMetadata()` adds `traffic.type` (bot, browser or unknown) using
the user agent and webdriver flag. This is a reporting heuristic. Check
`service.instance.id` and `view.id` before grouping unrelated page loads
by trace ID. Browser identity and trace generation prefer crypto.randomUUID
with a getRandomValues fallback.

## Instrumentation scope

The full tracer defaults to `instrumentation: 'application'`. For request-local
models, create the tracer inside the request's Reatom context with
`instrumentation: 'root'`. Only models created and run in that root are
automatically traced. Use `'manual'` to select targets with `otel.withOTel()`
and skip automatic core logs. Browser collectors still observe page-wide APIs.

A duplicate live name throws within its scope. Dispose the old instance on
hot reload or set `onDuplicate: 'replace'` to opt into replacement.

Automatic tracing skips initialization reads and keeps subsequent computed updates.
It also skips reactive names ending in `.elementRef` and action
names ending in `.withConnectHook`. Use `.extend(otel.withOTel())` to inspect
one explicitly. Ordinary `.value` atoms and actions started by hooks remain
observable.

For a router that reports completed transitions, use
`withWebAnalytics({ navigation: 'manual' })` with your consent policy. Call
`otel.analytics.pageView()` once per transition. The first view is automatic
unless you pass `autoPageViews: false`.

`withBrowserPerformance()` collects document navigation. Add
`resourceInitiators: ['script', 'img']` for selected resource timings or
`resources: true` for all resources. With `withWebVitals()`, group by
`web_vital.name` and aggregate the numeric `web_vital.value` in your backend.

To [buffer page views and errors before the app loads](https://www.reatom.dev/guides/opentelemetry/#early-page-views-and-errors),
call `installEarlyWebAnalytics({ consent: true })` only after a grant.
Call the returned discard function on withdrawal. Check consent again before
passing `early: readEarlyWebAnalytics()` to `withWebAnalytics`. The buffer
sends nothing and expires after 15 seconds. Replay is opt-in.

## Consent and lifecycle

The example starts analytics and diagnostics disabled unless a saved choice is
restored. Bind your UI to `otel.gdpr`: edits are drafts until the visitor submits
the form. For example, after the visitor chooses to allow both categories:

```ts
otel.gdpr.fields.analytics.change(true)
otel.gdpr.fields.diagnostics.change(true)
otel.gdpr.submit()
```

Apply `withGDPR` before collectors. Individual features can be toggled through
native atoms, such as `otel.browserNetwork.setFalse()`. Call `otel.dispose()`
when the application or widget is torn down; it removes instrumentation and
releases the instance's resources. Use `otel.flush()` to request delivery before
an explicit boundary.

If your app already manages permission, install `withConsent` first in place
of `withGDPR`. Its source can be an atom or computed value.

```ts
import { withConsent } from '@reatom/opentelemetry'

const permissions = atom(
  { diagnostics: false, analytics: false },
  'permissions',
)
const telemetry = reatomOpentelemetry({
  name: 'support',
  serviceName: 'support-web',
}).extend(withConsent(permissions))

permissions.set({ diagnostics: true, analytics: false })
```

Withdrawing diagnostics cancels pending diagnostic spans and invalidates queued
diagnostics and retries across roots sharing the policy. Requests already sent
cannot be recalled. The caller controls permission for explicit `otel.log` calls.

## Inspect locally, export when needed

`reatomOpentelemetry` retains bounded canonical records without requiring a
collector. Delivery is enabled only when you apply `withOTLP` or `withFaro`.

```ts
const records = otel.records()
const captureStats = otel.stats()
const deliveryStats = otel.otlp.stats()
```

OTLP endpoints receive traces at `/v1/traces` and logs at `/v1/logs`. Configure
receiver CORS for your application origin. For an existing Alloy Faro receiver,
use `withFaro({ endpoint })` in place of `withOTLP`; browser collectors compose
with either transport. See the [backend recipes](https://www.reatom.dev/guides/opentelemetry/backends/).

## Choose your capture model

All factories and extensions are named exports from `@reatom/opentelemetry`.
ESM bundlers remove unused exports; no subpath imports are needed.

| Factory                  | Capture model                                                                                                         |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `reatomOpentelemetry`    | Automatic action spans, reactive updates and causal debugging; supports all browser, analytics and consent extensions |
| `reatomBrowserTelemetry` | Manual spans and the same browser/analytics extensions, without automatic Reatom model instrumentation                |
| `reatomAnalyticsLite`    | Reatom Core analytics and optional monitoring with a compact server protocol                                          |
| `reatomTelemetry`        | Lightweight manual/action tracing with explicit value capture, history and delivery sinks                             |

For a small action tracer:

```ts
import {
  reatomTelemetry,
  reatomRecordSink,
  withActionTracing,
} from '@reatom/opentelemetry'

const records = reatomRecordSink(1000)
const telemetry = reatomTelemetry({
  name: 'shop.actions',
  resource: { 'service.name': 'shop-web' },
  sink: records.sink,
}).extend(withActionTracing())
```

Use `captureAttributes` when you want unknown-value snapshots and
`reatomOTLPSink` or `reatomFaroSink` for delivery. `combineSinks` can retain local
history alongside remote export. The browser diagnostics, consent management and full analytics preset
require `reatomOpentelemetry` or `reatomBrowserTelemetry`.

## Documentation

- [Application guide](https://www.reatom.dev/guides/opentelemetry/): routing, consent, async work, SSR and local debugging.
- [API reference](https://www.reatom.dev/guides/opentelemetry/api/): configuration, capture, collectors and delivery contracts.
- [Lightweight tracing](https://www.reatom.dev/guides/opentelemetry/kernel/): action spans, explicit snapshots and sinks.
- [Backend recipes](https://www.reatom.dev/guides/opentelemetry/backends/): OTLP and self-hosted Faro setup.
- [Counter example](https://www.reatom.dev/guides/opentelemetry/counter/): synchronous and asynchronous trace relationships.

### Delivery and diagnostics

A hidden tab or a page entering the back-forward cache checkpoints completed
records while actions and requests keep running. A terminal page exit may
leave pending work. Use `withReactiveSpanEvents({ classifyError })` to return
a stable outcome and optional event before an action closes. For example,
return `{ outcome: 'invalid', event: 'validation.invalid' }` for a known
validation failure. The parent inherits the outcome for the same rejection.
Reactive logs remain available independently of span events. Aggregate them
at ingestion or in dashboards by model and interaction.

Add `.extend(withWatchHealth())` after OTLP for a best-effort `watch.health`
log at busy checkpoints, at most once per 30 seconds. Counters are deltas.
Pending records are a gauge. Capture and delivery drops overlap. Attempted
bytes count built-in transport bodies including retries, excluding headers.

Pass `timings: requestTimings()` to `aggregateRequests` for duration buckets,
TTFB and Resource Timing phases. Bucket upper bounds are inclusive with a
final overflow bucket. Sum counts across groups with matching bounds.
Check `network.timing.count` for coverage. DNS, connect, TLS and download
are sums in milliseconds. TLS overlaps connect. Time before request includes
connection setup and cannot isolate queueing. Set `events: 'anomalies'`
for bounded samples and use `filter` to keep individual spans on critical
routes. Late responses after a group timeout remain pending in that group.

# Analytics Lite

```ts
import { action } from '@reatom/core'
import { reatomAnalyticsLite } from '@reatom/opentelemetry'

const analytics = reatomAnalyticsLite({
  endpoint: '/analytics',
  outboundLinks: true,
  fileDownloads: true,
  formSubmissions: true,
  mapPath: (path) => path.replace(/^\/orders\/[^/]+$/, '/orders/:id'),
}).extend((client) => ({
  signup: action(() => client.track('signup'), 'analytics.signup'),
}))

analytics.setConsent(true) // after the user opts in
analytics.signup()
await analytics.flush()
analytics.setConsent(false) // discard pending events and abort outstanding requests
analytics.dispose() // permanent teardown
```

The client is a Reatom computed. Read `analytics()` for the
`{ consent, currentView }` snapshot or subscribe to `analytics.consent` and
`analytics.currentView` separately. The current view is the mapped path or
`null` when inactive or excluded. Both fields are read-only. Use the Reatom
actions `setConsent`, `pageView`, `track`, `flush` and `dispose` for changes.
An automatic view also invokes the `pageView` action.

Each Reatom root owns its own consent, view, queue and subscriptions.
`consent: true` grants permission only in the root creating the client.
When sharing a client, grant consent and dispose in each participating root.
Browser callbacks retain the registering root. Use Reatom's `bind` when
passing actions to external code that runs outside your root.

Consent defaults to false. Granting it records the initial view. SPA mode observes
pathname changes via pushState, replaceState and popstate. With
`navigation: 'manual'`, call `analytics.pageView()` for subsequent views.
Engagement reports visible and active milliseconds per interval on navigation,
hidden or pagehide. Activity expires after 30 seconds without input. Maximum
scroll depth includes the viewport and persists across intervals of one view.

No cookies, storage or visitor IDs. Use public paths only (256 characters max).
Return null from mapPath to suppress a route. The initial external referrer and
outbound clicks supply hostnames only. Downloads take precedence over outbound
clicks and supply only an extension. Form events count submit attempts, including
cancelled ones. No field values or link text are read. Only utm_source, utm_medium,
utm_campaign, utm_term and utm_content are read from the query. Use non-sensitive
UTM values and event names matching `[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}`.
Custom names become app.event.name on app.custom logs.

## Shared web collectors

```ts
import {
  reatomAnalyticsLite,
  withWebClicks,
  withWebForms,
  withWebImpressions,
  withWebScroll,
} from '@reatom/opentelemetry'

const client = reatomAnalyticsLite({ endpoint: '/analytics' }).extend(
  withWebClicks(),
  withWebForms({ fields: true }),
  withWebScroll({ thresholds: [25, 50, 75, 100] }),
  withWebImpressions({ ratio: 0.5, minVisibleMs: 1000 }),
)
client.setConsent(true) // after opt-in
client.webForms.setFalse() // stop visits and discard open ones in this root
```

Use `.extend(withWebEvents())` to install all four with defaults.
For a smaller bundle import just the collectors in use. Install each once.
Controls are BooleanAtoms and independent across roots. Each collector
starts on the current allowed view and restarts on subsequent views,
including a fresh grant after revocation. Skipping a route, revocation or
disposal detaches collectors and cancels pending impressions.

- Clicks use `data-reatom-analytics-click` labels and classify outbound links and
  downloads without exporting the host or filename. The collector takes
  precedence over the built-in link and download flags.
- Forms replace `formSubmissions` with DOM form collection. Override names with `data-reatom-analytics-form`.
  Use `data-reatom-analytics-field` for visits. Manual flush sends completed events.
  Hiding the page or navigating also ends open visits on the old view.
- Scroll replaces built-in depth with progress through the scrollable range
  after user input. Each engagement summary includes reached thresholds and
  their first crossing times in milliseconds since collector startup.
- Impressions use `data-reatom-analytics-impression` and count each element once per
  view while the collector stays enabled.

Use public, non-sensitive labels. Turning a control off keeps the corresponding
built-in shortcut disabled. Other collectors continue independently.

## Server

```ts
import { analyticsLiteToOtlp } from '@reatom/opentelemetry'

const logs = analyticsLiteToOtlp(rawJsonBody, 'my-site')
// Forward JSON.stringify(logs) to your trusted OTLP/HTTP logs collector.
```

Enforce a 16 KiB request limit before buffering, restrict origins and rate-limit
at ingress. Treat all events as untrusted. The converter throws on invalid JSON,
version, row count, fields or ranges. Reject the entire batch with HTTP 400.
It performs no networking. Supply service name from server configuration.

POST JSON is `[1, rows]`. Each row starts with Unix milliseconds, path and a tag.
Payloads are `v` (referrer host and five UTM strings in the order above, empty
if absent), `e` (visible ms, active ms, max depth percent), `c` (name), `o`
(host), `d` (extension), or `f` (no fields). Shared collectors add `a`
(event name and attributes) and optionally append a scrollable flag,
thresholds and corresponding offsets to `e`. Upgrade the decoder before
enabling these extensions. The original rows stay compatible.

Delivery uses keepalive fetch without credentials or Referer. Batches flush after
2 seconds, at 20 rows, before exceeding 16 KiB, or on hide. Two requests may be
in flight for up to 10 seconds each. Excess batches and failures are dropped.
Flush waits for pending attempts and does not guarantee receipt.

## Optional monitoring

```ts
import { liteMonitoring, reatomAnalyticsLite } from '@reatom/opentelemetry'

const analytics = reatomAnalyticsLite({
  endpoint: '/analytics',
  consent: true, // only if permission was already granted
  monitoring: liteMonitoring(),
})
```

Omit the monitoring option and import to tree-shake the observers and
`web-vitals`. Both profiles wait for consent and prerender activation. Each
client owns its queue, route, listeners and resource/navigation observers.
Revoking consent drops queued rows and detaches the client. A later grant starts
a fresh view. Disposal is permanent. A profile can be reused across clients.

Monitoring extends version 1 with the following fields after the tag. Upgrade
the decoder first because an unknown tag rejects the entire batch.

| Tag | Payload                                                            | OTLP event                       |
| --- | ------------------------------------------------------------------ | -------------------------------- |
| `x` | `window.error` or `unhandledrejection`                             | `exception`                      |
| `w` | CLS, FCP, INP, LCP or TTFB, numeric value, rating                  | `measurement`                    |
| `n` | navigation type, duration, responseStart, domContentLoadedEventEnd | `browser.performance.navigation` |
| `r` | initiator, duration, HTTP status or 0                              | `browser.performance.resource`   |

Timings use milliseconds. Navigation timestamps are offsets from the document
time origin. CLS is unitless. Ratings are `good`, `needs-improvement` or `poor`.
The decoder also uses `app.form_submit` and `app.engagement.scroll_max_pct`
for the base profile.

- Window errors and unhandled rejections carry only the source category.
  No message, stack, filename, rejection reason, DOM text, resource URL or
  request body is sent. The common page path still requires a safe `mapPath`.
- Navigation and Web Vitals describe the document and use the initial mapped
  path at activation. They can include buffered measurements from before
  consent. SPA views do not restart document metrics. Unsupported APIs and
  metrics without eligible interactions can leave gaps. A skipped current
  route suppresses all monitoring.
- The upstream `web-vitals` API has no unsubscribe. One set of callbacks per
  document per module remains after disposal. Clients receive only new reports
  while subscribed. Late subscribers may miss one-shot metrics such as TTFB.
- Resource Timing observes HTTP(S) entries starting in the current view, up to
  100 per observer callback. Durations of at least 1000 ms or exposed statuses
  400–599 qualify. Initiators are fetch, xmlhttprequest, script, img, link, css
  or other. Lite resolves endpoints at activation and excludes active Lite
  destinations by origin and path, ignoring query strings.
- Neither fetch nor XHR is patched. Browsers may omit aborted or failed
  requests, restrict cross-origin timing details, or hide responseStatus.
  Zero means unknown and is omitted from OTLP. Fast failures without an
  exposed error status are invisible. No method, request span or retry
  information is available. Monitoring shares the delivery limits above.

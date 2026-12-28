export const catalog = {
  core: {
    title: 'Reatom Core',
    summary:
      'Every path starts with atoms, including the smallest analytics client.',
    details: [
      'An atom holds state. A computed reads atoms to derive a value. An action changes state and an effect subscribes to the result. Each call runs in a frame that remembers its causes.',
      'A root gives those frames an isolated store. Create a root per server request to keep two visitors’ state apart. Extensions add behavior to an existing model through .extend().',
      'All four clients in @reatom/opentelemetry use @reatom/core. An app that already uses Reatom can share that dependency. Even Analytics Lite needs Core when installed on its own.',
    ],
    api: [
      '@reatom/core',
      'atom',
      'computed',
      'action',
      'effect',
      'extend',
      'context',
      'variable',
      'withCallHook',
      'getCalls',
    ],
    link: '/start/base/',
  },
  state: {
    title: 'State',
    summary:
      'Read atoms to build a dependency graph that follows the data your calculation uses.',
    details: [
      'Read cart() to get a snapshot and call cart.set(next) to replace it. A computed total tracks the prices and quantities it reads. When those inputs change, Reatom can update just the consumers of that total.',
      'Use typed primitives for counters, records and collections. A linked list gives items stable identities so a view can update one row. A connection hook can start a subscription on first use and clean up on disconnect.',
      'Name the inputs and the total. Automatic tracing records changed values after initialization, so you can follow the calculation back to the edit that triggered it.',
    ],
    api: [
      'atom',
      'computed',
      'reatomNumber',
      'reatomRecord',
      'reatomLinkedList',
      'reatomListView',
      'withConnectHook',
      'withChangeHook',
      'withTransaction',
    ],
    link: '/handbook/atomization/',
  },
  async: {
    title: 'Async',
    summary:
      'Keep a request, its result and the state it changes in the same reactive context.',
    details: [
      'For a read, extend an async computed with withAsyncData(). The UI can subscribe to its data, pending and error state. For a command such as saving a cart, extend an async action with withAsync().',
      'Use await wrap(fetch(url)) and await wrap(response.json()) at successive boundaries. Wrap callbacks handed to external APIs too. The continuation can then see the originating frame and trace.',
      'Use withAbort to cancel obsolete work, for example when a new search replaces a pending one. A cancellation is a different outcome from a server error.',
    ],
    api: [
      'withAsyncData',
      'withAsync',
      'wrap',
      'withAbort',
      'withCache',
      'withSuspense',
      'abortVar',
    ],
    link: '/handbook/async/',
  },
  forms: {
    title: 'Forms',
    summary:
      'Follow a field edit through validation and submission without sending its value.',
    details: [
      'A field tracks focus, changes and validation. A field set combines related fields. A form adds submission, so a failed validation and a failed request have distinct causes.',
      'After installing web analytics, add withFormAnalytics(form, name) to the telemetry client. One form.attempt.id connects validation, the start of a valid submission and its outcome. An invalid attempt can end before any request.',
      'For DOM behavior, withWebForms records marked forms and field visits. The model extension answers whether a submission succeeded. The field collector answers where a visitor spent time. Review automatic state capture separately.',
    ],
    api: [
      'reatomField',
      'reatomFieldSet',
      'reatomFieldArray',
      'reatomForm',
      'withFormAnalytics',
      'form.attempt.id',
    ],
    link: '/handbook/forms/introduction/',
  },
  router: {
    title: 'Router',
    summary:
      'One route can drive a loader, name a page view and set a trace boundary.',
    details: [
      'A route matches urlAtom and exposes typed parameters. Use .path() for a link or .go() to navigate. Nested routes inherit parameters, and leaving a route cancels its loader.',
      'Web analytics chooses a navigation source at setup. Registered routes select urlAtom. Otherwise it tries the Navigation API, then popstate. For a router that reports completed transitions, choose manual navigation and call pageView() once per transition.',
      'Use reatomRoutePattern(resolveRoute) with URL sanitization to report /orders/:id for /orders/42. Another router can return a public template directly. A missing match omits the URL.',
      'Automatic tracing starts a page trace when the set of boundary routes changes. A different order ID on the same route can create a new view without a new trace. Actions can be children of the page or start linked traces.',
    ],
    api: [
      'reatomRoute',
      'urlAtom',
      'reatomRoutePattern',
      'withUrlSanitization',
      'pageView',
      'loader',
      'outlet',
    ],
    link: '/handbook/routing/',
  },
  ui: {
    title: 'UI adapters',
    summary:
      'Render the same models across frameworks and connect a DOM event to the action it starts.',
    details: [
      'React and Preact components can subscribe to the atoms they read. Vue, Solid and Lit have their own adapters. With Reatom JSX, bind atoms directly to native DOM properties and children.',
      'Pass jsxEvent from @reatom/jsx to withJsxInteractions(jsxEvent) on the browser or automatic client. It carries interaction.id and interaction.name into the work triggered by a handler, even without web analytics.',
      'For example, one checkout click can start a submit action, a request and several state changes. Their shared interaction ID lets you find that sequence within a busy view.',
    ],
    api: [
      'reatomComponent',
      'bindField',
      '@reatom/jsx',
      'mount',
      'jsxEvent',
      'withJsxInteractions',
      'interaction.id',
    ],
    link: '/reference/jsx/',
  },
  persist: {
    title: 'Persistence',
    summary:
      'Choose which state survives a refresh, a new tab or a return visit.',
    details: [
      'Extend a preference atom with withLocalStorage to restore it across visits. Use session storage for a draft scoped to a tab, IndexedDB for larger data, or BroadcastChannel to sync open tabs without storing a copy.',
      'Version stored data and validate it on read. A restored cart can outlive a page view. Keep that application state separate from visitor identity and the decision to grant analytics permission.',
      'The web analytics extension can persist visitor and session IDs independently. Analytics Lite keeps the current view in memory and needs no persistent visitor ID.',
    ],
    api: [
      'withLocalStorage',
      'withSessionStorage',
      'withIndexedDb',
      'withBroadcastChannel',
      'withCookie',
    ],
    link: '/handbook/persist/',
  },
  admin: {
    title: 'Admin',
    summary:
      'Investigate a live capture, replay a session or browse remote OTLP records.',
    details: [
      'Mount @reatom/admin as in-page devtools or inside your own host element. Filter by name, value or errors. Select a suspicious update in Causal and follow its causes back to the originating action.',
      'Switch to Waterfall to inspect timing and nested work, Log to read events in order, or State to inspect atom values. Export a capture and import it for replay without reproducing the user’s session.',
      'For remote data, a provider pages through OTLP records with stable occurrence IDs. Trace IDs group operations, while frame and cause IDs explain dependencies. A log can stand alone when trace fields are absent.',
    ],
    api: [
      '@reatom/admin',
      'log',
      'createAdminDevtools',
      'createAdminApp',
      'connectProvider',
      'providerActive',
    ],
    link: '/guides/agent-debugger/',
  },
  lite: {
    title: 'Analytics Lite',
    summary:
      'Measure visits and engagement with a computed model and compact JSON delivery.',
    details: [
      'Read analytics() for consent and currentView. Each root owns its own queue and permissions. Consent starts off. After a grant, setConsent(true) starts the first view. Use track(name) for a goal and .extend() to add actions.',
      'SPA mode follows pathname changes. In manual mode call pageView() after navigation. Map private paths to public templates with mapPath. Lite records campaign tags, visible and active time, and maximum scroll depth without persistent visitor IDs.',
      'Add .extend(withWebEvents()) or pick individual collectors. The built-in options outboundLinks, fileDownloads and formSubmissions are available for simpler tracking. Pass liteMonitoring() for error categories, Web Vitals, navigation and slow or failed resource timings. Lite leaves fetch and XHR untouched.',
      'flush() waits for pending delivery attempts. Revoking permission drops queued rows and cancels outstanding requests. dispose() permanently releases the client in that root.',
    ],
    api: [
      'reatomAnalyticsLite',
      'setConsent',
      'currentView',
      'track',
      'pageView',
      'mapPath',
      'liteMonitoring',
      'flush',
      'dispose',
    ],
    link: '/guides/opentelemetry/',
  },
  kernel: {
    title: 'Telemetry',
    summary:
      'Time a server operation or selected actions with a small tracer and a sink.',
    details: [
      'reatomTelemetry returns a boolean atom that owns its sink. Use log for a point in time and startSpan for a duration. If the sink accepts the span, span.run(fn) scopes work to its context. Finish or cancel the handle.',
      'Apply withActionTracing() to the tracer before defining public actions in this root. For one existing action use save.extend(withActionSpans(telemetry)). A capture callback can select parameters, results and errors.',
      'Use attributes for flat scalar fields or captureAttributes for an explicit bounded snapshot. traceVar carries the active parent. flush() waits for the sink, while dispose() cancels pending work and closes it.',
    ],
    api: [
      'reatomTelemetry',
      'traceVar',
      'log',
      'startSpan',
      'withActionTracing',
      'withActionSpans',
      'attributes',
      'captureAttributes',
      'flush',
      'dispose',
    ],
    link: '/guides/opentelemetry/kernel/',
  },
  browser: {
    title: 'Browser',
    summary:
      'Choose manual spans and logs, then add just the browser observers you need.',
    details: [
      'reatomBrowserTelemetry runs the shared capture engine without automatic Reatom model instrumentation. Use startSpan for a checkout operation and log for an event inside it. A plain JavaScript site can use this entry with Core.',
      'Install consent and URL rules before observers read the page. Add web analytics, network instrumentation or performance independently. A site can collect Web Vitals without tracing its model graph.',
      'Keep a bounded history for local inspection or attach an exporter. Disable individual collectors with their control atoms and call dispose() when the widget or application shuts down.',
    ],
    api: [
      'reatomBrowserTelemetry',
      'startSpan',
      'log',
      'records',
      'flush',
      'dispose',
    ],
    link: '/guides/opentelemetry/api/',
  },
  auto: {
    title: 'Auto tracing',
    summary:
      'Trace actions, log updates, and add an optional timeline of changes to each open action.',
    details: [
      'Create reatomOpentelemetry before defining models. The client adds Reatom instrumentation to the same engine as the browser client. Initialization reads stay quiet. A later change emits an update log, and Core log calls such as LOG.label become reatom.log records.',
      'Choose application scope for app models, root scope for a request or manual scope for selected targets. Apply target.extend(otel.withOTel()) to trace one target explicitly or customize its name and boundary.',
      'Follow route spans to the actions they trigger. When one computed depends on several changed atoms, follow reatom.cause.ids back to their frames. Span parentage alone cannot describe all those inputs.',
    ],
    api: [
      'reatomOpentelemetry',
      'otel.withOTel',
      'withReactiveSpanEvents',
      'LOG',
      'reatom.atom.update',
      'reatom.computed.update',
      'reatom.frame.id',
      'reatom.cause.ids',
    ],
    link: '/guides/opentelemetry/',
  },
  engine: {
    title: 'Capture engine',
    summary:
      'The browser and automatic clients share one path for policies, records and export.',
    details: [
      'Both factories call the internal createCaptureEngine. It checks capture policy and capacity, snapshots context and produces records for local history and optional delivery. Automatic tracing adds a source of records to that pipeline.',
      'Attach withAttributes to read a reactive projection such as the current plan. A request can keep the view and interaction it started in even if the visitor navigates before the response.',
      'Use records() to inspect recent activity or set keepRecords to false. Compare stats() for capture limits with otlp.stats() for delivery failures. A local record alone cannot confirm receipt by a collector.',
    ],
    api: [
      'createCaptureEngine',
      'withAttributes',
      'records',
      'stats',
      'keepRecords',
      'sampling',
    ],
    link: '/guides/opentelemetry/api/',
  },
  analytics: {
    title: 'Web analytics',
    summary:
      'Connect a visitor, session and page view to events across multiple traces.',
    details: [
      'withWebAnalytics adds otel.analytics. Once permitted, it manages visitor and session identity, page views, campaign attribution, engagement and error collection. Use track for a goal, setView for a view name and rotateSession to start a fresh session.',
      'A page view can contain several traces. Group them by view.id, then follow session.id across navigation. The preset applies withWebAnalytics first and withWebEvents second. Add form model and JSX integrations separately.',
      'To cover startup after consent, embed earlyWebAnalyticsScript() or call installEarlyWebAnalytics(). This buffers views and errors locally for up to 15 seconds. Recheck permission before handing readEarlyWebAnalytics() to the early option. Discard the buffer on withdrawal.',
    ],
    api: [
      'withWebAnalytics',
      'withWebAnalyticsPreset',
      'track',
      'pageView',
      'setView',
      'rotateSession',
      'earlyWebAnalyticsScript',
      'installEarlyWebAnalytics',
      'readEarlyWebAnalytics',
    ],
    link: '/guides/opentelemetry/',
  },
  events: {
    title: 'Web events',
    summary:
      'Collect clicks, forms, scroll and impressions on a browser telemetry client with web analytics.',
    details: [
      'Attach collectors directly to Analytics Lite, after withWebAnalytics on a telemetry client, or through withWebAnalyticsPreset. Each collector attaches to the active view and removes listeners when it ends.',
      'Use withWebEvents() for all four collectors, pass false for unwanted groups or compose them individually. Mark targets with stable public names. Clicks include outbound links and downloads. A field visit reports focus duration, input count and exit reason without the field value.',
      'Scroll adds maximum depth and time to reach thresholds to engagement. By default an impression counts once per element per view after at least half the element stays visible for one second.',
      'With Lite, a collector replaces the matching built-in handler. Field visits and impressions travel as compact rows. Use a telemetry client with JSX for interaction IDs.',
    ],
    api: [
      'withWebEvents',
      'withWebClicks',
      'withWebForms',
      'withWebScroll',
      'withWebImpressions',
      'app.field_visit',
      'app.impression',
    ],
    link: '/guides/opentelemetry/',
  },
  consent: {
    title: 'Privacy',
    summary:
      'Decide what each collector may record before it sees the first URL or event.',
    details: [
      'For the browser and automatic clients, bind an existing permission atom with withConsent or use withGDPR. The built-in reatomGDPR form keeps edits as drafts until submission. Analytics and diagnostics have separate permissions. Lite uses setConsent.',
      'Install withUrlSanitization before eager collectors. Filter URLs, substitute route templates, mask UUIDs, allow specific query keys and drop fragments. Review UTM tags, custom event attributes and explicit logs independently.',
      'Set captureValues to false to omit automatic value bodies. For stricter string scrubbing use strictValueCapture. During development checkSensitiveNames can warn about risky model names.',
      'Withdrawal invalidates queued work covered by that permission. Records already sent cannot be recalled.',
    ],
    api: [
      'withConsent',
      'withGDPR',
      'reatomGDPR',
      'DEFAULT_GDPR_CATEGORIES',
      'withUrlSanitization',
      'strictValueCapture',
      'checkSensitiveNames',
      'captureValues',
    ],
    link: '/guides/opentelemetry/api/',
  },
  network: {
    title: 'Network',
    summary:
      'Follow a fetch or XHR from the browser through a server span and back.',
    details: [
      'withBrowserNetworkMonkeypatch wraps fetch and XHR to create client spans. Select trusted origins for traceparent propagation, exclude URLs with ignoreUrl and choose public request attributes.',
      'Pass aggregateRequests() as the aggregate option. Overlapping calls with the same parent, method and sanitized URL can share a span within one view and interaction. It reports counts, p50, p95, maximum latency and bounded failure examples. Pass timings: requestTimings() to add latency buckets and network phases. Transfer sizes and phases require matching Resource Timing entries.',
      'A server can continue a validated traceparent and return context in Server-Timing. Format it with formatServerTimingTraceparent. On document navigation, readServerTimingTraceparent reads the header metric for parsing with otel.parseTraceparent().',
    ],
    api: [
      'withBrowserNetworkMonkeypatch',
      'aggregateRequests',
      'requestTimings',
      'propagateTraceparent',
      'formatServerTimingTraceparent',
      'readServerTimingTraceparent',
      'Server-Timing',
    ],
    link: '/guides/opentelemetry/api/',
  },
  diagnostics: {
    title: 'Diagnostics',
    summary:
      'Compare browser errors, interaction delays and document performance in context.',
    details: [
      'Add browser metadata for environment and build information. Observe exceptions and rejected promises, selected console levels or Content Security Policy violations. Browser actions can identify repeated, ineffective or error-producing clicks.',
      'withBrowserPerformance observes document navigation. Opt into individual resources or select initiators. withWebVitals reports CLS, FCP, INP, LCP and TTFB. Group the numeric web_vital.value by metric name. SPA navigation does not reset document metrics.',
      'For Lite, liteMonitoring() collects error categories, Web Vitals, navigation and resource timings of at least one second or with an exposed 400–599 status. Browser timing restrictions can hide fast failures.',
    ],
    api: [
      'withBrowserMetadata',
      'withBrowserActions',
      'withBrowserErrors',
      'withBrowserConsoleMonkeypatch',
      'withBrowserCsp',
      'withBrowserPerformance',
      'withWebVitals',
      'liteMonitoring',
    ],
    link: '/guides/opentelemetry/api/',
  },
  delivery: {
    title: 'OTLP & Faro',
    summary:
      'Batch logs and spans, retry delivery and prioritize important records under pressure.',
    details: [
      'Apply withOTLP to the browser or automatic client. Separate queues batch logs and spans. otlpTransport sends OTLP/HTTP to /v1/logs and /v1/traces. Check otel.otlp.stats() for retries, drops and delivery failures.',
      'Enable priority to favor exceptions and conversions over state updates when a queue fills. A scoring function can assign application-specific priorities. Request a flush before a lifecycle boundary.',
      'withFaro composes withOTLP and faroTransport with the default endpoint disabled. It uses the same otlp slot and an existing Faro receiver. For both destinations, add faroTransport to withOTLP. Use logMeasurement for a numeric log after checking permission.',
    ],
    api: [
      'withOTLP',
      'withWatchHealth',
      'otlpTransport',
      'withFaro',
      'faroTransport',
      'logMeasurement',
      'priority',
      'otlp.stats',
    ],
    link: '/guides/opentelemetry/backends/',
  },
  gateway: {
    title: 'Lite gateway',
    summary:
      'Validate Lite’s compact JSON on the server and forward it as OTLP Logs.',
    details: [
      'Lite batches rows and sends them to your endpoint with best-effort delivery and no retries. Keep the converter on the server so the browser can skip OTLP encoding and exporter code.',
      'Limit the request to 16 KiB before buffering. Pass the raw JSON and a server-chosen service name to analyticsLiteToOtlp. Validate the version, row types, ranges and allowed attributes. The compact format carries goal names and engagement data without field values.',
      'Reject malformed batches. The converter returns an OTLP Logs payload. Your server forwards it to the collector. No span exporter is required for this path.',
    ],
    api: ['analyticsLiteToOtlp', 'OTLP Logs', '/v1/logs'],
    link: '/guides/opentelemetry/backends/',
  },
  sinks: {
    title: 'Sinks',
    summary: 'Give the small tracer local history, remote delivery or both.',
    details: [
      'Create a bounded history with reatomRecordSink(limit). Pass records.sink to the tracer and read records() to inspect recent activity. Old entries leave the window as new records arrive.',
      'Use reatomOTLPSink for standalone export or reatomFaroSink for a Faro receiver. The latter uses faroTransport and leaves session management to your application.',
      'combineSinks(records.sink, remote.sink) lets each destination accept or reject a record independently. Flushing waits for all sinks. The tracer owns the lifetime of every sink it receives.',
    ],
    api: [
      'reatomRecordSink',
      'combineSinks',
      'reatomOTLPSink',
      'reatomFaroSink',
    ],
    link: '/guides/opentelemetry/kernel/',
  },
  context: {
    title: 'Trace context',
    summary:
      'Distinguish a span’s single parent from the many causes of a reactive update.',
    details: [
      'A trace groups related operations. Each span has at most one parent. A computed total can depend on both a price change and a quantity change. reatom.frame.id identifies each frame and reatom.cause.ids preserves all recorded causes. Span links can connect work across traces.',
      'traceVar carries the active trace and span IDs in a Reatom frame. Preserve the frame with await wrap(promise) or wrap(callback). Use bind(callback) when you need the frame without abort handling.',
      'Use runWithSpanContext to enter an existing external span on the browser or automatic client. A view can include several traces, and an interaction can connect a DOM event, a submit action and a request.',
    ],
    api: [
      'traceVar',
      'runWithSpanContext',
      'wrap',
      'bind',
      'traceparent',
      'reatom.frame.id',
      'reatom.cause.ids',
      'view.id',
      'session.id',
    ],
    link: '/handbook/async-context/',
  },
} satisfies Record<
  string,
  {
    title: string
    summary: string
    details: string[]
    api: string[]
    link?: string
  }
>

export type NodeId = keyof typeof catalog

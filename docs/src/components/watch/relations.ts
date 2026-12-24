import type { NodeId } from './catalog'

// Outgoing edges describe API contracts, not the bundler's import graph.
// A requirement can be supplied by the caller (a model or a host capability).
// Includes lists default composition. Options are arguments, integrations are
// independent features that can work together. Keep each edge in one direction.
export type Extension = {
  group: NodeId
  owner?: string
  exported?: string
  summary: string
  requires?: string[]
  hosts?: string[]
  includes?: string[]
  options?: string[]
  integrations?: string[]
}

export const extensions: Record<string, Extension> = {
  // Core, state and actions
  atom: {
    group: 'core',
    summary:
      'Read an atom by calling it. Change its value with .set(). Each root holds its own state for the same atom definition.',
    requires: ['context'],
    includes: ['extend'],
  },
  computed: {
    group: 'core',
    summary:
      'Derive a value on demand. Reatom tracks the inputs read on each run, so a change of branch changes the dependencies.',
    requires: ['context'],
    includes: ['extend'],
    integrations: ['atom'],
  },
  action: {
    group: 'core',
    summary:
      'Run a command in a named frame. Calls are observable even when two invocations produce the same result.',
    requires: ['context'],
    includes: ['extend'],
  },
  effect: {
    group: 'core',
    summary:
      'Subscribe to a computation that performs side effects. Keep it in a managed scope or call .unsubscribe() to stop it.',
    includes: ['computed', 'withAbort'],
  },
  context: {
    group: 'core',
    summary:
      'Start a root with context.start(). Give each server request its own root to isolate state, subscriptions and pending work.',
  },
  variable: {
    group: 'core',
    summary:
      'Carry a value such as a trace ID through a tree of calls. .run(value, fn) makes it available inside that scope.',
    requires: ['context', 'action'],
  },
  extend: {
    group: 'core',
    summary:
      'Apply extensions left to right with model.extend(...). Each can use capabilities added earlier while the model keeps its identity.',
  },
  reatomNumber: {
    group: 'state',
    summary:
      'Create a numeric atom with actions such as .increment() and .decrement(). The count stays readable as a regular atom.',
    requires: ['atom'],
  },
  reatomRecord: {
    group: 'state',
    summary:
      'Keep a record in a single atom. Update several keys together when those fields share one lifecycle.',
    requires: ['atom'],
  },
  reatomLinkedList: {
    group: 'state',
    summary:
      'Create and remove item models with stable identities. A field array uses this to keep existing rows alive across edits.',
    requires: ['atom'],
  },
  reatomListView: {
    group: 'state',
    summary:
      'Read a window of a list or array using reactive offset and limit values. The items projection can skip size-only changes.',
    requires: ['computed'],
    integrations: ['reatomLinkedList'],
  },
  withConnectHook: {
    group: 'state',
    summary:
      'Start work when a model gains its first subscriber. Return cleanup for disconnect. The callback has an abort scope.',
    includes: ['withAbort', 'withCallHook'],
    integrations: ['effect'],
  },
  withCallHook: {
    group: 'core',
    summary:
      'Observe each action invocation with its result and arguments. Use this when repeated identical results still matter.',
    requires: ['action'],
  },
  withChangeHook: {
    group: 'state',
    summary:
      'React to a state change with the new and previous values. Equal values under Object.is skip the hook.',
    requires: ['extend'],
    integrations: ['atom', 'computed'],
  },
  getCalls: {
    group: 'core',
    summary:
      'Read action calls in a reactive computation. Inspect their params and payloads to distinguish repeated events.',
    requires: ['action'],
    integrations: ['computed', 'effect'],
  },
  withTransaction: {
    group: 'state',
    summary:
      'Collect rollback callbacks for an action call. Opt participating state into rollback with withRollback().',
    requires: ['action', 'variable'],
    integrations: ['withAsync'],
  },
  log: {
    group: 'admin',
    summary:
      'Mark a point in the current frame. The automatic tracer can turn Core LOG calls into records alongside state changes.',
    requires: ['action'],
  },

  // Async work, including order-sensitive extension chains
  withAsyncData: {
    group: 'async',
    summary:
      'Keep the latest successful payload in .data(). Stale work is cancelled by default. For reads, attach this to an async computed.',
    includes: ['withAbort', 'withAsync'],
    integrations: ['computed', 'wrap'],
  },
  withAsync: {
    group: 'async',
    summary:
      'Expose pending work, errors and completion actions on a promise-returning model. Enable status explicitly for .status().',
    includes: ['action'],
    integrations: ['withAbort', 'wrap'],
  },
  wrap: {
    group: 'async',
    summary:
      'Use await wrap(promise) at each async boundary. Wrap callbacks handed to external APIs to retain the frame and observe cancellation.',
    requires: ['context', 'abortVar'],
  },
  withAbort: {
    group: 'async',
    summary:
      'Give an operation a cancellation scope. The default cancels earlier calls when a new one starts. Select a different strategy for concurrency.',
    requires: ['abortVar'],
    integrations: ['wrap'],
  },
  withCache: {
    group: 'async',
    summary:
      'Reuse async results by key. If combining extensions, apply withAsync or withAsyncData before the cache.',
    integrations: [
      'withAsyncData',
      'withAsync',
      'retryComputed',
      'reatomPersist',
    ],
  },
  withSuspense: {
    group: 'async',
    summary:
      'Read an async computed through .suspended(). Pending promises and errors reach the nearest boundary, useful for one-time startup.',
    requires: ['wrap'],
    integrations: ['computed'],
  },
  abortVar: {
    group: 'async',
    summary:
      'Find the cancellation controller for the current scope. Inside a route loader, pass abortVar.require().signal to fetch.',
    requires: ['variable'],
  },
  retryComputed: {
    group: 'async',
    summary: 'Invalidate and reevaluate a computed resource after a failure.',
    requires: ['computed'],
    integrations: ['withAsyncData'],
  },
  take: {
    group: 'async',
    summary:
      'Wait for the next update or action call. Use await wrap(take(target)) inside asynchronous actions.',
    integrations: ['action', 'wrap'],
  },
  settled: {
    group: 'async',
    summary:
      'Read a fulfilled promise, return the fallback while pending, or throw its rejection.',
    integrations: ['withSuspense'],
  },

  // Application models and adapters
  reatomForm: {
    group: 'forms',
    summary:
      'Build a form from fields and add a submit action. It runs validation before the submit handler and keeps the async outcome.',
    includes: ['reatomFieldSet', 'withAsyncData'],
    integrations: ['reatomFieldArray'],
  },
  reatomField: {
    group: 'forms',
    summary:
      'Model one input with focus, edits and validation. Bind it with model:field in Reatom JSX so changes pass through the field lifecycle.',
    requires: ['atom'],
  },
  reatomFieldSet: {
    group: 'forms',
    summary:
      'Group fields, lift plain values into field models and combine their focus and validation state. Field sets can nest.',
    includes: ['reatomField', 'withAbort'],
  },
  reatomFieldArray: {
    group: 'forms',
    summary:
      'Give repeating inputs stable row models. Removing a row leaves the focus and validation of other rows intact.',
    requires: ['reatomLinkedList'],
    integrations: ['reatomField', 'reatomFieldSet'],
  },
  reatomRoute: {
    group: 'router',
    summary:
      'Match a URL template and expose typed parameters. The route loader follows the active match and can cancel work when the user leaves.',
    requires: ['urlAtom'],
    includes: ['withAsyncData'],
    integrations: ['withSearchParams'],
  },
  urlAtom: {
    group: 'router',
    summary:
      'Read the current URL and drive navigation. A path change can start a new page view even if the matched route stays the same.',
    requires: ['atom'],
  },
  searchParamsAtom: {
    group: 'router',
    summary:
      'Project the query string into a reactive record. Change one key without rebuilding the entire URL by hand.',
    requires: ['urlAtom', 'computed'],
  },
  withSearchParams: {
    group: 'router',
    summary:
      'Synchronize an atom with a query key. Choose how to parse and serialize it, and whether writes replace history entries.',
    requires: ['searchParamsAtom'],
    includes: ['withChangeHook'],
  },
  reatomPersist: {
    group: 'persist',
    summary:
      'Create a reusable persistence extension from a storage adapter. Choose a stable key and validate stored snapshots when restoring them.',
    requires: ['atom'],
    includes: ['withConnectHook'],
  },
  withLocalStorage: {
    group: 'persist',
    summary:
      'Keep a preference across visits. Reuse a storage key only for compatible data and handle changes to the saved shape.',
    requires: ['reatomPersist'],
  },
  withSessionStorage: {
    group: 'persist',
    summary:
      'Restore a draft after reload within the same tab. Browser session storage and an analytics session ID have different lifetimes.',
    requires: ['reatomPersist'],
  },
  withIndexedDb: {
    group: 'persist',
    summary:
      'Back a model with IndexedDB. Account for the asynchronous read when presenting the initial state.',
    requires: ['reatomPersist'],
  },
  withBroadcastChannel: {
    group: 'persist',
    summary:
      'Share updates across open browser contexts on the same origin. A message channel alone cannot restore state on a later visit.',
    requires: ['reatomPersist'],
  },
  withCookie: {
    group: 'persist',
    summary:
      'Persist a small value in a cookie accessible to JavaScript. Choose a path and expiry that match the preference.',
    requires: ['reatomPersist'],
  },
  reatomComponent: {
    group: 'ui',
    owner: '@reatom/react',
    exported: 'reatomComponent',
    summary:
      'Track the atoms read by a React component and render it again when they change.',
    requires: ['computed'],
  },
  useAtom: {
    group: 'ui',
    owner: '@reatom/react',
    exported: 'useAtom',
    summary: 'Read or update an atom in the current React component.',
    requires: ['atom'],
  },
  useAction: {
    group: 'ui',
    owner: '@reatom/react',
    exported: 'useAction',
    summary: 'Bind a command to the current React frame.',
    requires: ['action'],
  },
  bindField: {
    group: 'ui',
    owner: '@reatom/react',
    exported: 'bindField',
    summary: 'Connect a field model to React input props.',
    requires: ['reatomField'],
  },
  'preact.reatomComponent': {
    group: 'ui',
    owner: '@reatom/preact',
    exported: 'reatomComponent',
    summary: 'Render tracked state in a Preact component.',
    requires: ['computed'],
  },
  'preact.bindField': {
    group: 'ui',
    owner: '@reatom/preact',
    exported: 'bindField',
    summary: 'Connect a field to a Preact control.',
    requires: ['reatomField'],
  },
  installAutoTracking: {
    group: 'ui',
    owner: '@reatom/preact',
    exported: 'installAutoTracking',
    summary: 'Install automatic tracking for Preact components.',
    requires: ['computed'],
  },
  createReatomVue: {
    group: 'ui',
    owner: '@reatom/vue',
    exported: 'createReatomVue',
    summary: 'Supply the current Reatom frame to a Vue application.',
    requires: ['context'],
  },
  reatomRef: {
    group: 'ui',
    owner: '@reatom/vue',
    exported: 'reatomRef',
    summary:
      'Read an atom through a Vue ref. Writable atoms also accept changes.',
    requires: ['atom'],
  },
  'vue.useAction': {
    group: 'ui',
    owner: '@reatom/vue',
    exported: 'useAction',
    summary: 'Bind a command to the current Vue frame.',
    requires: ['action'],
  },
  withSolid: {
    group: 'ui',
    owner: '@reatom/solid-js',
    exported: 'withSolid',
    summary: 'Expose a Reatom model as a Solid accessor.',
    requires: ['extend'],
  },
  'solid-js.useAtom': {
    group: 'ui',
    owner: '@reatom/solid-js',
    exported: 'useAtom',
    summary: 'Connect Solid components to reactive state.',
    requires: ['atom'],
  },
  'vue.useFrame': {
    group: 'ui',
    owner: '@reatom/vue',
    exported: 'useFrame',
    summary: 'Read the Reatom frame provided to the Vue application.',
    requires: ['context'],
  },
  'solid-js.useFrame': {
    group: 'ui',
    owner: '@reatom/solid-js',
    exported: 'useFrame',
    summary: 'Read the current Reatom frame in Solid.',
    requires: ['context'],
  },
  withReatomElement: {
    group: 'ui',
    owner: '@reatom/lit',
    exported: 'withReatomElement',
    summary: 'Track model reads during a Lit element update.',
    requires: ['context'],
  },
  watch: {
    group: 'ui',
    owner: '@reatom/lit',
    exported: 'watch',
    summary: 'Subscribe to an atom inside a Lit template.',
    requires: ['atom'],
  },
  mount: {
    group: 'ui',
    summary:
      'Attach a native JSX tree to a host. Call the returned unmount function to disconnect the observer and release subscriptions.',
    requires: ['bind'],
  },
  jsxEvent: {
    group: 'ui',
    summary:
      'Reatom JSX dispatches DOM handlers through this action. Pass it to withJsxInteractions to connect work started by the handler.',
    requires: ['action'],
    includes: ['log'],
  },
  withJsxInteractions: {
    group: 'ui',
    summary:
      'Pass jsxEvent to share an interaction ID with actions inside the handler. This bridge works without web analytics.',
    requires: ['jsxEvent', 'createCaptureEngine'],
    integrations: ['withWebForms'],
  },
  withFormAnalytics: {
    group: 'forms',
    summary:
      'Attach after web analytics. Group validation, submission and outcome by attempt ID. An invalid attempt can end before any request.',
    requires: ['reatomForm', 'withWebAnalytics'],
    integrations: ['withJsxInteractions', 'withWebForms'],
  },

  // Local and remote inspection
  createAdminDevtools: {
    group: 'admin',
    summary:
      'Inspect Core frames in an overlay. Use .show() and .hide() to control the panel from the application.',
    requires: ['mount', 'context'],
  },
  createAdminApp: {
    group: 'admin',
    summary:
      'Mount the Core frame inspector in a host element you own. The result exposes the Admin model and an unmount function.',
    requires: ['mount', 'context'],
  },
  connectAdmin: {
    group: 'admin',
    summary:
      'Subscribe to new local records from a telemetry instance. Keep the connection to pause, resume or dispose it. Earlier records are not backfilled.',
    includes: ['reatomOtlpAdmin'],
    integrations: [
      'reatomOpentelemetry',
      'reatomBrowserTelemetry',
      'mountAdminView',
    ],
  },
  mountAdminView: {
    group: 'admin',
    summary:
      'Mount the OTLP inspector for an Admin model. Pass a live connection for controls, or inspect records supplied by a provider.',
    requires: ['reatomOtlpAdmin', 'mount'],
  },
  reatomOtlpAdmin: {
    group: 'admin',
    summary:
      'Explore recorded logs and spans. For remote history, supply a paginated provider with stable IDs across overlapping pages.',
    requires: ['context'],
  },

  // Two clients share one engine. The kernel and Lite have separate lifetimes.
  reatomBrowserTelemetry: {
    group: 'browser',
    summary:
      'Start spans and write logs explicitly. Add browser observers or an exporter as needed. This client leaves application models alone.',
    includes: ['createCaptureEngine'],
    integrations: [
      'withWebAnalyticsPreset',
      'withBrowserPerformance',
      'withOTLP',
    ],
  },
  withReactiveSpanEvents: {
    group: 'auto',
    summary:
      'Add bounded atom and computed updates to the open action span. Call spanEvent with a fixed milestone name. Update logs remain searchable in Loki.',
    requires: ['reatomOpentelemetry'],
    integrations: ['withOTLP'],
  },
  reatomOpentelemetry: {
    group: 'auto',
    summary:
      'Set up before defining models. Actions produce spans, changed atoms and computeds produce logs, and initialization stays quiet.',
    includes: ['createCaptureEngine'],
    integrations: ['reatomRoute', 'log', 'withWebAnalyticsPreset', 'withOTLP'],
  },
  createCaptureEngine: {
    group: 'engine',
    summary:
      'Internal factory shared by Browser and Auto tracing. It owns capture policy, trace context, local history and the optional exporter slot.',
    requires: ['atom', 'variable'],
    options: ['strictValueCapture'],
  },
  withAttributes: {
    group: 'engine',
    summary:
      'Project reactive application state into attributes such as a plan name. The client can snapshot those attributes when an operation starts.',
    requires: ['createCaptureEngine'],
    includes: ['computed'],
  },
  runWithSpanContext: {
    group: 'context',
    summary:
      'Run work under an existing external span. Invalid or absent context leaves the callback free to run without adopting a parent.',
    requires: ['createCaptureEngine'],
    integrations: ['wrap', 'bind'],
  },
  bind: {
    group: 'context',
    summary:
      'Return a callback that re-enters its frame. Use wrap instead when the callback should also honor cancellation.',
    requires: ['context'],
  },
  reatomTelemetry: {
    group: 'kernel',
    summary:
      'Trace manual spans and logs. Supply one sink, either your own, a built-in history or delivery sink, or a combination made with combineSinks.',
    requires: ['atom', 'variable', 'attributes'],
    options: [
      'reatomRecordSink',
      'reatomOTLPSink',
      'reatomFaroSink',
      'combineSinks',
    ],
  },
  withActionTracing: {
    group: 'kernel',
    summary:
      'Install once on the small tracer to time future public actions in its root. Disposing the tracer removes the registration.',
    requires: ['reatomTelemetry'],
    includes: ['withCallHook'],
    integrations: ['captureAttributes'],
  },
  withActionSpans: {
    group: 'kernel',
    summary:
      'Extend one action with a small tracer. An optional capture callback can choose which parameters, result or error to record.',
    requires: ['reatomTelemetry', 'action'],
    integrations: ['captureAttributes'],
  },
  attributes: {
    group: 'kernel',
    summary:
      'Prepare an immutable set of named scalars. Values must be strings, booleans or finite numbers. Accessors and nested input are rejected.',
  },
  captureAttributes: {
    group: 'kernel',
    summary:
      'Prepare a bounded snapshot of explicit fields, including nested values. Use a stricter capture factory to scrub patterns inside strings.',
    options: ['strictValueCapture'],
  },
  reatomRecordSink: {
    group: 'sinks',
    summary:
      'Keep recent records locally. Pass the .sink member to the tracer and read the model for its bounded history.',
    requires: ['action'],
  },
  reatomOTLPSink: {
    group: 'sinks',
    summary:
      'Deliver kernel records over OTLP. It shares queue and retry machinery with the browser exporter but runs independently of that client.',
    options: ['otlpTransport', 'faroTransport'],
  },
  reatomFaroSink: {
    group: 'sinks',
    summary:
      'Send kernel records to a Faro receiver using the OTLP sink with the default endpoint disabled. Your application owns session rotation.',
    includes: ['reatomOTLPSink', 'faroTransport'],
  },
  combineSinks: {
    group: 'sinks',
    summary:
      'Offer a record to several sinks independently. A full delivery queue can decline a record while local history still accepts it.',
    integrations: ['reatomRecordSink', 'reatomOTLPSink', 'reatomFaroSink'],
  },

  // Both analytics hosts expose a view lifecycle to the same collectors.
  reatomAnalyticsLite: {
    group: 'lite',
    summary:
      'Read consent and the current view from a computed. Track goals after permission and send compact JSON to your own endpoint.',
    requires: ['computed', 'action'],
    options: ['liteMonitoring'],
    integrations: ['analyticsLiteToOtlp'],
  },
  liteMonitoring: {
    group: 'lite',
    summary:
      'Pass as the Lite monitoring option to add errors, Web Vitals, navigation and slow or failed resource timings. Fetch and XHR stay untouched.',
  },
  analyticsLiteToOtlp: {
    group: 'gateway',
    summary:
      'Server only. Validate compact rows and convert them to OTLP Logs. Lite sends goal names and anonymous submission counts without field values.',
  },
  withWebAnalyticsPreset: {
    group: 'analytics',
    summary:
      'Install web analytics first, then the four event collectors. Disable individual collectors with false. Form models and JSX use separate bridges.',
    includes: ['withWebAnalytics', 'withWebEvents'],
  },
  withWebAnalytics: {
    group: 'analytics',
    summary:
      'Manage visitor, session, view, attribution and engagement after consent. Registered routes select urlAtom. A host router can report views manually.',
    requires: ['createCaptureEngine'],
    options: ['readEarlyWebAnalytics'],
    integrations: ['urlAtom', 'withConsent', 'withGDPR', 'withUrlSanitization'],
  },
  earlyWebAnalyticsScript: {
    group: 'analytics',
    summary:
      'Generate an inline script for the page head. It embeds the early collector only when consent is explicitly granted.',
    includes: ['installEarlyWebAnalytics'],
  },
  installEarlyWebAnalytics: {
    group: 'analytics',
    summary:
      'Start a short-lived buffer before the main client loads. Recheck permission before handing over views and errors.',
  },
  readEarlyWebAnalytics: {
    group: 'analytics',
    summary:
      'Pass the result to the early option to consume buffered observations. Install the buffer directly or through the inline script.',
    integrations: ['installEarlyWebAnalytics', 'earlyWebAnalyticsScript'],
  },
  withWebEvents: {
    group: 'events',
    summary:
      'Compose four collectors over one view lifecycle, provided by either Analytics Lite or withWebAnalytics. Each can be configured or disabled independently.',
    includes: [
      'withWebClicks',
      'withWebForms',
      'withWebScroll',
      'withWebImpressions',
    ],
    hosts: ['withWebAnalytics', 'reatomAnalyticsLite'],
  },
  withWebClicks: {
    group: 'events',
    summary:
      'Track named clicks, outbound links and downloads on the active view. Use public names for targets and count each interaction once.',
    hosts: ['withWebAnalytics', 'reatomAnalyticsLite'],
  },
  withWebForms: {
    group: 'events',
    summary:
      'Observe marked DOM forms and field visits. Report focus time and edit counts without collecting field values. No form model is required.',
    hosts: ['withWebAnalytics', 'reatomAnalyticsLite'],
  },
  withWebScroll: {
    group: 'events',
    summary:
      'Attach maximum depth and threshold timings to view engagement. A new page view starts a new measurement.',
    hosts: ['withWebAnalytics', 'reatomAnalyticsLite'],
  },
  withWebImpressions: {
    group: 'events',
    summary:
      'Measure when a marked element stays visible. By default, half the element must be visible for one second, once per element per view.',
    hosts: ['withWebAnalytics', 'reatomAnalyticsLite'],
  },

  // Privacy and URL policy
  withConsent: {
    group: 'consent',
    summary:
      'Bind an application-owned permissions atom before capture. Analytics and diagnostics can have different grants. Choose one consent source.',
    requires: ['createCaptureEngine'],
    integrations: ['atom'],
  },
  withGDPR: {
    group: 'consent',
    summary:
      'Create a consent form or supply an existing one. Bind the submitted choices to the client before installing collectors.',
    requires: ['createCaptureEngine'],
    includes: ['reatomGDPR'],
  },
  reatomGDPR: {
    group: 'consent',
    summary:
      'Keep checkbox edits as drafts until submit. Only the submitted snapshot grants permission. Set persist to false to avoid local storage.',
    includes: ['reatomForm', 'DEFAULT_GDPR_CATEGORIES', 'withLocalStorage'],
  },
  DEFAULT_GDPR_CATEGORIES: {
    group: 'consent',
    summary:
      'Start with analytics, diagnostics and marketing switched off. A custom set of categories can replace these defaults.',
  },
  withUrlSanitization: {
    group: 'consent',
    summary:
      'Install before collectors read a URL. Allow query keys explicitly and replace page paths with public route templates. Missing matches omit the URL.',
    requires: ['createCaptureEngine'],
    options: ['reatomRoutePattern'],
  },
  reatomRoutePattern: {
    group: 'router',
    summary:
      'Adapt a route resolver to return a public template such as /orders/:id. The adapter leaves navigation state untouched.',
    integrations: ['reatomRoute'],
  },
  strictValueCapture: {
    group: 'consent',
    summary:
      'Provide a stricter capture factory to mask patterns inside strings and limit nested snapshots. Review explicit logs and attributes separately.',
  },
  checkSensitiveNames: {
    group: 'consent',
    summary:
      'Warn about sensitive model names in development when values can be captured. A warning does not redact the data.',
    requires: ['createCaptureEngine'],
    integrations: ['reatomOpentelemetry'],
  },

  // Browser diagnostics and distributed traces
  withBrowserNetworkMonkeypatch: {
    group: 'network',
    summary:
      'Wrap fetch and XHR to create client spans. Allow traceparent only for trusted destinations. Use the aggregate option to group overlaps.',
    requires: ['createCaptureEngine'],
    options: ['aggregateRequests'],
    integrations: ['withUrlSanitization', 'withBrowserActions'],
  },
  aggregateRequests: {
    group: 'network',
    summary:
      'Group overlapping requests that share a parent, method and sanitized URL within a view and interaction. The span reports counts and latency. Enable anomalies to retain errors, cancellations and slow requests as timestamped events.',
  },
  requestTimings: {
    group: 'network',
    summary:
      'Add mergeable latency buckets and Resource Timing phases to grouped requests. Check timing coverage before interpreting the sample.',
    requires: ['aggregateRequests'],
  },
  formatServerTimingTraceparent: {
    group: 'network',
    summary:
      'Format an existing traceparent as a Server-Timing metric on a server response. Validate the trace context before forwarding it.',
    integrations: ['reatomTelemetry'],
  },
  readServerTimingTraceparent: {
    group: 'network',
    summary:
      'Read the traceparent metric from the document navigation entry. Parse and validate the string before using it as a parent.',
    integrations: ['formatServerTimingTraceparent', 'runWithSpanContext'],
  },
  withBrowserActions: {
    group: 'diagnostics',
    summary:
      'Observe explicitly named interactions and look for activity after clicks. Detect repeated, ineffective or error-producing clicks.',
    requires: ['createCaptureEngine'],
  },
  withBrowserErrors: {
    group: 'diagnostics',
    summary:
      'Capture exceptions and unhandled rejections. Limit the rate, deduplicate repeats and decide whether to retain messages and stacks.',
    requires: ['createCaptureEngine'],
    integrations: ['withUrlSanitization'],
  },
  withBrowserConsoleMonkeypatch: {
    group: 'diagnostics',
    summary:
      'Wrap selected console levels while preserving the original calls. Review logged values before letting them enter diagnostic records.',
    requires: ['createCaptureEngine'],
    integrations: ['withUrlSanitization'],
  },
  withBrowserCsp: {
    group: 'diagnostics',
    summary:
      'Record Content Security Policy violations. Policy text and samples can contain private data, so details are off by default.',
    requires: ['createCaptureEngine'],
    integrations: ['withUrlSanitization'],
  },
  withBrowserMetadata: {
    group: 'diagnostics',
    summary:
      'Attach browser and build information to records. Page URL capture is optional. This extension creates no visitor identity.',
    requires: ['createCaptureEngine'],
    integrations: ['withUrlSanitization'],
  },
  withBrowserPerformance: {
    group: 'diagnostics',
    summary:
      'Collect document navigation timing. Enable resource timing separately to inspect the loading of scripts, images and other requests.',
    requires: ['createCaptureEngine'],
    integrations: ['withWebVitals', 'withUrlSanitization'],
  },
  withWebVitals: {
    group: 'diagnostics',
    summary:
      'Report CLS, FCP, INP, LCP and TTFB from document observers. A client-side route transition does not reset document metrics.',
    requires: ['createCaptureEngine'],
  },

  // Export and transport
  withWatchHealth: {
    group: 'delivery',
    summary:
      'Report delivery deltas and pending records at busy checkpoints. Capture and queue drops overlap. Do not sum them.',
    requires: ['withOTLP'],
  },
  withOTLP: {
    group: 'delivery',
    summary:
      'Batch spans and logs in separate queues. Set priority to favor exceptions and conversions under load. One client has one exporter slot.',
    requires: ['createCaptureEngine'],
    options: ['otlpTransport', 'faroTransport'],
  },
  otlpTransport: {
    group: 'delivery',
    summary:
      'Send batches over OTLP/HTTP to a collector. Add a transport explicitly when configuring multiple destinations.',
  },
  withFaro: {
    group: 'delivery',
    summary:
      'Send to a Faro receiver using the shared OTLP exporter with its default endpoint disabled. Delivery statistics stay on .otlp.',
    includes: ['withOTLP', 'faroTransport'],
    integrations: ['withWebAnalytics'],
  },
  faroTransport: {
    group: 'delivery',
    summary:
      'Convert captured records into Faro envelopes for an existing receiver. Supply its absolute endpoint, typically ending in /collect.',
  },
  logMeasurement: {
    group: 'delivery',
    summary:
      'Write named numeric values through the public log path. Check category permission and explicit attributes before calling.',
    integrations: [
      'reatomBrowserTelemetry',
      'reatomOpentelemetry',
      'faroTransport',
    ],
  },
}

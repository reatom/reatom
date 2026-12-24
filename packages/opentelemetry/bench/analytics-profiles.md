# Browser analytics profiles

Run `node tools/measure-analytics-profiles.mjs` from `packages/opentelemetry`
with workspace dependencies installed. No build, network access or site checkout
is needed. The script bundles each entry in memory against the current workspace
sources. It includes initialization, collectors, delivery and a flush, with a
`signup` call for analytics. It measures code size only. No entry runs.

To measure installed archives, pass the path to a consumer project with Core,
JSX and OpenTelemetry installed, for example `pnpm size:analytics /path/to/app`.
This mode resolves package exports and checks for a single bundled Core copy.
It uses the same fixture entries and esbuild version as the workspace run.

Sizes are bytes of production ES2022 browser ESM after esbuild minification,
then gzip level 9 or Brotli quality 11 applied independently. Shared builds
externalize only `@reatom/core` to measure the incremental cost for a Reatom
app. Bundled builds include its used exports for a standalone install.
The benchmark verifies an external core import in every shared build and
core code in every standalone bundle, including Lite.

The design targets are 5,000 bytes gzip for analytics,
15,000 for monitoring and 35,000 for debugging. A positive status shows excess
gzip bytes. Shared Lite and debugging budgets are enforced. The standalone
comparison includes the core overhead and is informational. Existing
[Size Limit checks](../.size-limit.json) remain independent.

- Lite sends compact events to `/analytics`. Enabling links, downloads and
  forms changes runtime flags. Both entries must fit 5,000 bytes gzip.
  The selected scroll extension also has a 5,000-byte budget. A separate
  measurement shows the cost of adding all four DOM collectors, including
  field visits and impressions. It checks which modules survive tree shaking.
  Opting into `liteMonitoring()` adds errors, Web Vitals, navigation and
  resource timings within a combined 15,000-byte budget. Resource Timing
  reports requests taking at least a second or exposing an HTTP status of
  400 or above. It leaves fetch and XHR untouched. The script checks
  emitted modules to exclude the server converter and OTLP export code.
- Browser profiles deliver OTLP directly. The preset adds clicks, forms,
  scroll and impressions to web analytics. Monitoring includes errors, fetch
  and XHR instrumentation, Web Vitals, navigation and resource timing.
  Debugging uses automatic Reatom tracing and OTLP.
- Site profiles approximate the Reatom portion of 16lab with JSX interactions,
  URL sanitization, metadata, actions, aggregated requests, navigation timings,
  Web Vitals and automatic tracing. The preset replaces standalone error
  collection and adds early buffer reading and Astro transitions. Both omit
  Faro SDK, inline bootstrap and application-specific policies. These are
  standalone bundles, so actual page chunk sizes can differ.

# @reatom/admin

Product-grade Reatom debugging workspace for live activity tracing and replay
analysis.

`@reatom/admin` turns the early tracing primitives in this repository into a
full investigation surface:

- live in-page devtools
- replayable exported sessions
- record filters and filter expressions
- timeline analysis
- causal graph exploration
- state explorer and structured inspector panels

## What ships now

```mermaid
flowchart TD
  A[Reatom runtime] --> B[Reporter]
  B --> C[Store]
  C --> D[Analytics]
  C --> E[Timeline workspace]
  C --> F[Cause graph workspace]
  C --> G[State explorer]
  C --> H[Replay export and import]
  C --> I[Settings]
```

## Installation

```sh
npm install @reatom/admin
```

## Quick start

### Mount the full in-page devtools

```ts
import { createAdminDevtools } from '@reatom/admin'

const adminDevtools = createAdminDevtools({
  initVisibility: true,
  maxFrames: 20000,
  metadata: {
    app: 'checkout-web',
    environment: 'development',
  },
})
```

### Mount the admin application into your own host element

```ts
import { createAdminApp } from '@reatom/admin'

const target = document.getElementById('admin-root')!

const { admin, unmount } = createAdminApp(target, {
  maxFrames: 10000,
  metadata: {
    app: 'backoffice-console',
  },
})
```

## Investigate a capture

Open **Timeline** to follow live events. **Pause** holds incoming records until
you choose **Resume**. The status bar shows the source or capture status.
In **Causal**, **Waterfall** and **Log**, both the status bar and the minimized
strip show how many records match the filters out of the total captured
(e.g. `12 of 40`). Neither count includes synthetic rows.
Use **Pause** or **Resume** in the minimized strip to control live capture.
Choose **Show** to reopen the panel.

Open **Session** (the … button) to export a capture, import a replay,
clear records, connect a remote source or check delivery and drop diagnostics.
After clearing, use **Undo** in the toast to restore the capture.

Search by **Name** or **Value**, toggle **Errors**, or open **Kinds** to
filter record types and show mount logs, aborted operations or suspense.
**Advanced** opens the filter editor.

## Product surfaces

### Timeline

**Causal** opens first and shows recorded relationships alongside event names
by default. Turn on **Time** to add the timing column. Use the arrows on an
overflowing continuation strip to reach more offscreen events.
Choose **Waterfall** for an expandable tree, **Log** for a
flat list, or **Paths** for the median page sequence across consented sessions.
Below 435px of timeline width, use the **Timeline mode** dropdown.

Selecting a record stops **Follow** while capture continues. **N new** counts
new timeline events across record modes, including events hidden by filters.
Completing a pending span adds no second event. Choose **Follow** to jump to
the latest record and resume following. Remote provider pages disable Follow.

#### Inspect a Waterfall event

1. Expand a branch or use **Expand all**. Drag the name divider to resize it,
   or focus it and use Left and Right. Double-click the divider or press Home
   while it has focus to reset it.
2. Double-click a row or choose **Zoom to event** in its details. Drag the
   ruler to pan. Use **−** and **+** or Ctrl/Cmd + wheel over the rows to zoom.
   Double-click the ruler or choose **Fit** to restore the full time range.
3. In **Cause Chain**, choose **Causes** or **Effects**, then select a related
   event. Waterfall opens its parent branches. If filters hide the event, its
   details stay open and **Reveal** resets filters. Use **Back** and **Forward**
   (Alt+Left and Alt+Right) to retrace selections.

Record details open beside the timeline or in a bottom drawer when the admin
is narrower than 680px. Open a value's … menu to **Copy value**, **Copy path**
or **Log to console**. Copy includes collapsed and paginated entries. Structured
copies stop at 250,000 visited values or a depth of 200 and report **Too large**
if exceeded. Console logging passes the path and original inspected value
directly to the browser.

### State and JSON

In **State**, click the timeline icon before an atom key to select and scroll
to the write that supplied its value. This exits **Paths** and uses the active
record mode (**Causal**, **Waterfall** or **Log**). Causal shows the matching
span when it merges the write into that span. The jump can clear filters or
a filter expression that hides the write.

In **JSON**, closing braces and brackets line up with their parent keys.
Expand a collection to read entries when a narrow preview shows only `…`.

### Analytics view

**Sessions** opens first for local development and replay investigations. Search
all captured sessions, sort by start, captured duration, page views or errors,
and open a chronological journey containing logs, spans, exceptions and
measurements. The list and journey display up to 100 rows per page. Select a
record to use the existing inspector, or open the whole captured session in
Timeline. Filters, selection and scroll position survive navigation back.

An explicit `session.id` in attributes or resource identifies a recorded session.
Records without an explicit identity appear as **Diagnostic capture**, grouped
conservatively by source and resource, including service and instance. A trace
joins a recorded session only when it has one unambiguous owner within that
boundary. No visitor, browser identity, timestamps or consent is inferred.
Captured duration spans the earliest through latest recorded timestamp; it is
not a claimed complete session lifetime. Remote results remain partial (latest
500 records per signal). Page counts use actual `app.page_view` logs; error
counts use captured error records, without expanding suppression counts.
Measurements are logs with `eventName: 'measurement'`, a string
`measurement.type`, and a numeric `measurement.values` map.

**Overview** retains consented web analytics aggregates:

- visitors, sessions, page views, engagement, bounce, and errors
- trend of session starts
- pages, entry pages, exit pages, and sources
- a row scopes those sessions or opens Paths

### Cause graph workspace

Select a record with a frame ID and choose **Open in Graph** from **Cause
Chain**. Switch between ancestors, descendants and the full graph.

## Public API

```ts
import { createAdmin, createAdminApp, createAdminDevtools } from '@reatom/admin'
```

### `createAdmin(options?)`

Creates the full admin runtime without mounting a UI.

Useful when you want to drive the product from your own host shell or tests.

### `createAdminApp(target, options?)`

Mounts the product shell into a specific DOM element.

### `mountAdminView(host, admin, connection, options?)`

Mount the native Admin view in a connected host inside `ADMIN_FRAME.run(...)`.
The panel starts closed with its **Open Reatom Admin** launcher visible. Set
`initialOpen: true` to show the panel immediately, including permanently visible
embedded views. `initialOpen` is a construction option, not reactive state;
subsequent Open, Close and Minimize interactions belong to the native shell.

```ts
ADMIN_FRAME.run(() =>
  mountAdminView(host, admin, connection, {
    floating: true,
    initialOpen: true,
  }),
)
```

`createOtlpAdminApp(target, options, records, viewOptions)` forwards the same
view options. Existing integrations that need the previous immediately open
behavior should pass `initialOpen: true`. A direct `OtlpApp` also starts closed
unless its caller supplies a `closed` atom.

This native-view default does not change legacy `createAdminApp` or
`createAdminDevtools` behavior.

### `connectAdmin(otel, options?)`

Feeds an in-page `@reatom/opentelemetry` capture instance directly into Admin. Call it
in the app frame and mount the view with `mountAdminView`.

The SDK is a native settings atom. `connectAdmin` observes its readonly
`records` and `stats` children; use `otel()`/`otel.set(...)` for live
settings and `.resource` for construction-time producing-service metadata.
Canonical safe records enter Admin directly, without an OTLP encode/decode round
trip. Local capture works with no endpoint or exporter. Root stats describe
capture; optional `otel.otlp.stats()` describes delivery. Isolated-root views and
the aggregate Admin stream do not create separate exporter queues. OTLP file and
replay import remain supported. JSON export writes bigint as decimal strings and
bytes as numeric arrays, without mutating typed captured values. Optional
telemetry features are applied through native `.extend(with...)` and collect
eagerly without an Admin subscriber. See the
[telemetry setup](../opentelemetry/README.md) for composition and consent ordering.

- `localValues` (default `true`) is written to `otel().localValues` through `otel.set(...)` while
  connected and restored on `dispose()`. Admin records then carry the live
  params, payload, state and errors (`recordValues(record)`). Overview,
  History, the State tree and search use them. The record
  JSON tab, the records download, JSON exports and MCP stay on the safe captured
  attributes.
- `connection.localValues` is a writable atom (`boolean | 'all'`) for a
  settings switch. Register a boolean atom created in `ADMIN_FRAME` with
  `registerLocalWorkOption` to show it in the Settings tab's Local work section.
  `examples/chat/src/devtools.ts` shows the wiring.
- **Settings → Live values → Live values limit** controls how many newest
  records keep original values. The default is **0 (unlimited)**. The setting
  persists locally and applies immediately. Older records fall back to captured
  attributes when a positive limit is exceeded; raising the limit cannot restore
  discarded references. A store's explicit `localValuesLimit` overrides this preference.
  `connection.localValuesTrimmed` turns `true` once older records fall back to
  masked attributes.
- Two Local work switches are registered while connected. "Warn about lost
  trace context" writes `otel().warnContextLoss` through `otel.set(...)` (default: the instance value,
  or on when it is absent). "Split long traces" (default on) writes the
  connect-time `maxSpansPerTrace` / `maxTraceMs`, or `Infinity` for both when
  off.
- Both switches persist per user. A stored value wins over the instance at
  connect. `dispose()` restores the previous tracing options and unregisters
  the switches.
- `connection.warnContextLoss` and `connection.splitLongTraces` are writable
  boolean atoms. `tracingSettings: false` skips the switches and leaves those
  SDK settings untouched.

### `createAdminDevtools(options?)`

Creates the docked in-page devtools shell with a corner resize grip, minimize
in the toolbar (collapses to a floating pill), and show/hide capabilities. The
product chrome is a dense toolbar (brand, Live/Replay source, recording toggle,
session actions) with an inline metrics strip rather than oversized summary
cards.

## Built-in test strategy

The package is designed to be tested with realistic user scenarios. Storybook
interactions use [Kahraman](https://github.com/apphane-dev/kahraman) through the
project adapter in [`.storybook/helpers`](.storybook/helpers), with conventions
documented in [`.storybook/README.md`](.storybook/README.md).

- unit tests for the reporter, store, filters, timeline, and graph
- Kahraman-driven Storybook interaction stories that simulate real debugging
  journeys with real example applications
- high-level Storybook investigations that validate:
  - admin-first instrumentation setup
  - captured action and atom activity
  - replayable inspection flows
  - user-visible debugging workflows
- long-form gallery integration journeys (`Integration/Gallery`) that
  mix app curation (view modes, search, selection, favorites, lightbox) with
  timeline, graph and filter inspection across 25–50
  sequential steps per story

The [Waterfall browser story](src/stories/otlp/causal.stories.ts) expands
50,000 records, checks that fewer than 40 rows mount at the tested size, and
exercises zoom, cause navigation and filtering. A [model test](src/gantt/reatomGantt.test.ts)
separately opens a 50,000-level chain. These checks cover behavior and window
size without establishing a throughput or frame-rate target.

## Development scripts

```sh
pnpm --filter @reatom/admin storybook
pnpm --filter @reatom/admin test:unit
pnpm --filter @reatom/admin test:stories
pnpm --filter @reatom/admin test:stories:smoke
pnpm --filter @reatom/admin test:stories:visual
pnpm --filter @reatom/admin test
```

## Multi-agent workflow

Parallel agent sessions coordinate through [`workflow/README.md`](workflow/README.md)
and [`workflow/backlog.yaml`](workflow/backlog.yaml). Every feature follows
Storybook e2e TDD with programmatic assertions and visual screenshot baselines.

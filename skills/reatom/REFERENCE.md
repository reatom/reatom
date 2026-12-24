---
title: 'Reatom full framework documentation summary'
description: 'A short overview of all Reatom features'
---

# Reatom full framework documentation summary

This documentation for `@reatom/core@1001` package and some ecosystem around it.

## Goal and fit

- From small widgets to complex SPAs, one universal model.
- Portable state and logic across frameworks and runtimes.
- Simple testing and mocking with explicit context tools.
- Isomorphic and SSR-friendly with predictable async control.
- Composable primitives, minimal API surface, high leverage extensions.

This summary is intentionally **compact**. The full handbook and reference cover deeper API
details, recipes, and adapters in [site](https://v1001.reatom.dev) `/docs/start/*`, `/docs/handbook/*`, and `/docs/reference/*`.

## Core primitives and mental model

Reatom build on top of main single main primitive - "atom", that manage **immutable** state. Other primitives inherits atom:

- **computed**: lazy derived state with dependency tracking
- **effect**: computed that auto-subscribes for side effects
- **action**: callable event, also observable
- **extend**: attach capabilities, methods, or middleware

### Minimal core example

```ts
import { atom, computed, action, effect, wrap } from '@reatom/core'

// define simple changeable state
const list = atom<Item[]>([], 'list')
// put the atom name in the second argument for better debugging

// define action for imperative side effects or complex mappings
const fetchList = action(async (filters: { page: number }) => {
  return await wrap(api.getList(filters))
}, 'list.fetch')
// note how we chain relative atoms and actions names

// extend atom with actions or just methods
const page = atom(0, 'list.page').extend(
  (target /* <-- target is the extendable atom */) => ({
    reset() {
      // update atom with "set" method
      target.set(0)
    },
    prev() {
      // update atom with current state mapping with callback in "set"
      target.set((value) => Math.max(0, value - 1))
    },
    next() {
      target.set((value) => value + 1)
    },

    // assign other relative atoms if needed
    isPrevAvailable: computed(
      () => target() > 0,
      `${target.name}.isPrevAvailable`,
    ),
    isNextAvailable: computed(
      () => target() < list().length - 1,
      `${target.name}.isNextAvailable`,
    ),
  }),
)

// Run effect to fetch list when page changes
effect(() => {
  const filters = { page: page() }

  fetchList(filters)
}, 'list.effect')
```

The code bellow shows Reatom abilities - it simple and clean.

But this example has some bad practices:

- The page atom bind methods instead of actions. It is not critical, but recommended to use actions any data transformations and state updates.
  > Important: do not create "identity" actions that just forward data to atoms. Direct **atom.set** is preferred and still keeps nice logging and debugging via async context.
- Manual data fetching / getting / querying is **antipattern** in Reatom. It is much better for idempotent operations, even with async data, use `computed`.

```ts
const list = computed(async () => {
  const filters = { page: page() }
  return await wrap(api.getList(filters))
}, 'list')
```

It's cleaner and more efficient, as the computed subscribes and refetch the list only when have a subscription. But how to get the result state from the promise and track loading and error states? Reatom provides **withAsyncData** extension for this.

### extend example

```ts
import { atom, computed, withAsyncData } from '@reatom/core'

const page = atom(1, 'list.page')

const list = computed(async () => {
  const filters = { page: page() }
  return await wrap(api.getList(filters))
}, 'list').extend(withAsyncData({ initState: [] }))
```

Now we have extra atoms and actions to manage the list resource:

- **list.data()**: the fetched list data
- **list.ready()**: false by default and when the list is loading, true when the list is loaded
- **list.error()**: the error if the list fetching failed
- **list.retry()**: retry the list fetching (computeds can retry without `cacheParams`)
- **list.reset()**: reset the list fetch and data to the initial state
  > you can use `list.data.reset` separately to reset the data only
- **list.status()**: union of loading / error / data states — **opt-in**, available only when extended with `{ status: true }`; otherwise use `.ready()` / `.error()`

Also withAsyncData used `withAbort` under the hood, that prevent race conditions.

**Important**: computed + withAsyncData is the main recommended way to fetch data with Reatom.

> **Feature agent default**: when adding async read/query data for a feature, component, widget, page, or route-adjacent model, start with `computed(async () => ...)` extended by `withAsyncData()`. Do not begin with `effect`, `ref`, or imperative mount-time fetch code unless you have a specific reason. Use `action(...).extend(withAsync())` for mutations / commands instead.

`withAsyncData` accepts partial parameters:

- `initState` - undefined by default
- `mapPayload` - function to transform the payload into the data state, "identity" by default
- other options from `withAsync`

`withAsyncData` is superset of `withAsync` (+ `withAbort`), that used for async operations in general.

## withAsync

The base extension for async mutations and side effects.

Accepted options:

- `parseError` - function to transform the error into a specific error type
- `emptyError` - the initial error state
- `resetError` - when to reset the error state
- `status` - whether to enable the `status` atom (false by default for performance reasons)
- `cacheParams` - whether to enable caching of the last called parameters (false by default to prevent mem leaks), used by `retry` action

```ts
import { action, withAsync, wrap } from '@reatom/core'

const submit = action(async (payload: MyForm) => {
  const response = await wrap(
    fetch('/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  )
  if (!response.ok) {
    throw new Error(`Failed to submit: ${response.statusText}`)
  }
}, 'myForm.submit').extend(withAsync())
```

Key points

- **submit.error()** - the same base atom
- **submit.ready()** true by default for withAsync
- **submit.status()** - **opt-in**, requires `withAsync({ status: true })`; otherwise use `.ready()` / `.error()`
- **submit.retry()** - **opt-in for actions**, requires `withAsync({ cacheParams: true })`; without it `retry` throws at call time. Computeds (`withAsyncData`) can retry without this option.
- **submit.onFulfill**, **submit.onReject**, **submit.onSettle** - additional actions for precise logging and tracking, that can be "hooked" with `withCallHook` for additional logic (available in `withAsyncData` too)
- **withAsync** does not add abort by default, add **withAbort** if needed

> Note: `.status()` is opt-in via `{ status: true }`; action `.retry()` is opt-in for actions via `{ cacheParams: true }`. Both default to `false` for performance / memory reasons. See the reatom-review skill `SKILL.md` "common rewrites" section for the full rule.

## Batch queues and automatic retry

`withQueue<T>(options?)` batches an action whose first parameter is `T[]`.
Call `.push(item)` to admit individual items; directly calling the action still
runs its body directly. `withAsyncQueue<T>(options?)` is the async-action form
with optional `retry(error, retryIndex)` policy. These extensions batch arrays;
they do not schedule arbitrary promise-producing calls or implement HTTP policy.

```ts
import { action, withAsync, withAsyncQueue, wrap } from '@reatom/core'

declare function saveItems(items: string[]): Promise<void>

const send = action(async (items: string[]) => {
  await wrap(saveItems(items))
}, 'items.send').extend(
  withAsync(),
  withAsyncQueue<string>({
    interval: 1000,
    maxSize: 100,
    maxQueue: 1000,
    concurrency: 1,
    retry: (_error, retryIndex) =>
      retryIndex <= 2 ? 250 * retryIndex : undefined,
  }),
)

send.push('first') // boolean: accepted or dropped
const settled = await wrap(send.flush())
```

`saveItems` above is an application-owned async operation. For HTTP, the caller
must classify response status, Retry-After and idempotency; a resolved HTTP error
response is not automatically a rejected action.

| Queue option     | Default / contract                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `interval`       | `1000` ms; nonnegative safe timer interval.                                                                              |
| `maxSize`        | `100` items per batch.                                                                                                   |
| `maxQueue`       | `1000` total admitted items, including in-flight items.                                                                  |
| `overflow`       | `'drop-newest'`; `.push` returns false and increments dropped at capacity.                                               |
| `leading`        | `false`; true sends immediately when idle, with no cooldown. A synchronously settled batch permits another leading send. |
| `trailing`       | `true`; schedule interval drains. Full batches and flush demands can still run with false.                               |
| `concurrency`    | `1` in-flight batch.                                                                                                     |
| `pauseWhile`     | Optional synchronous predicate; true pauses normal sends. Call `.wake()` after external conditions change.               |
| `flushTimeoutMs` | `30000`; deadline for a flush caller, without releasing active capacity.                                                 |

`.queue()` is a readonly snapshot of waiting items; `.stats()` returns readonly
`{ queued, inFlight, dropped }` item counts. `.flush(): Promise<boolean>` snapshots
the admitted prefix (waiting and active items) and resolves true when those items
settle, including body rejection; true is not a delivery-success result. Later
pushes do not extend that waiter. Deadline/disposal resolves false; timeout does
not release a body lease or permit extra concurrency. Flush respects `pauseWhile`.

`.takeForUnload()` returns undefined while any batch is busy, otherwise a lease
`{ items: readonly T[], release(): void }` over the newest waiting batch,
regardless of pause. The caller sends it and releases it on actual settlement;
release is idempotent. `.dispose()` drops waiting items, removes the timer and
resolves waiters false; active work keeps its capacity until settlement. Queue
state/timers belong to each Reatom root. Context reset invalidates old work on
its next wake; immediate synchronous reset cleanup is not promised.

`withAsyncRetry(policy)` also works independently on async actions. Its callback
receives `(error, retryIndex)` with a 1-based index and returns a finite
nonnegative delay in milliseconds or `undefined` to reject finally. Abort errors
never retry; callback throws/invalid delays reject finally. Each retry uses the
same parameters inside one invocation and one `withAsync` lifecycle. It works
with `withAbort` cancellation; when composed with a queue, the queue retains the body lease until actual settlement;
an uncooperative body can outlive the public aborted caller. Raw IO hidden behind
an abort-racing body needs its own application/transport lease.

Install `withAsync` before `withCache`, and install both cache and
`withAsyncRetry` before `withQueue`/`withAsyncQueue`. Wrong cache/retry ordering
throws at definition. Prefer `withAsyncQueue({ retry })` to compose retry and
batching in the supported order. These extensions reject computed targets.

## **wrap** rules

**wrap** preserves async context for actions, effects, and atom updates. It is important to use wrap everywhere, even if it not necessary and can't brake something, it increase logs tracing and debugging capabilities.

Rules of thumb

- Use **wrap** on every async boundary that touches atoms or actions.
- Use **wrap** for promise results and callbacks after await or in then.
- Do not chain after **wrap**. Wrap each step.

Bad

- `await wrap(fetch(url)).then((res) => res.json())`
- `fetch(url).then((res) => !res.ok && error.set(res.statusText))`
- `addEventListener('click', () => doSome())`
- `withCallHook(wrap(() => doSome()))` - bad, do not wrap callbacks inside reatom methods and hooks

Good

- `await wrap(fetch(url).then((res) => res.json()))`
- `fetch(url).then(wrap((res) => !res.ok && error.set(res.statusText)))`
- `addEventListener('click', wrap(() => doSome()))`, or even better `onEvent(button, 'click', () => doSome())`
- `withCallHook(() => doSome())`

## Primitives quick usage

A nice helpers to manage typical data structures and values.

```ts
import { clock, reatomBoolean, reatomEnum, reatomTimer } from '@reatom/core'

// Atom with boolean state and handful actions
const isModalOpen = reatomBoolean(false, 'isModalOpen')
isModalOpen.setTrue()
isModalOpen.setFalse()
isModalOpen.toggle()

// Atom with powerful type inference, useful for replacing native enums
const priority = reatomEnum(['low', 'medium', 'high'], 'priority')
priority() // 'low' | 'medium' | 'high'
priority.enum // { low: 'low', medium: 'medium', high: 'high' }

// actions
priority.reset()
priority.setLow()
priority.setMedium()
priority.setHigh()

// Countdown — e.g. block OTP resend for 30s
const otpTimer = reatomTimer('otpTimer')
await otpTimer.start(30_000)

// Wall clock — ticks every second while subscribed (sibling of rAF)
clock.subscribe((now) => console.log(new Date(now).toISOString()))
```

Notes

- **reatomBoolean** adds **setTrue**, **setFalse**, and **toggle** to keep updates semantic.
- **reatomEnum** is perfect for literal list union inference in TypeScript.
- **reatomTimer** is for countdowns like an OTP resend or a session expiry. It ticks only while counting, and flows can `await` it to learn how it ended instead of polling.
- **reatomListView** is a window over a `reatomLinkedList`, a `reatomListMap` list, or an array atom: `reatomListView(logs, { offset: firstRowAtom, limit: rowsAtom })`. Both lens fields are required atoms. `view()` is `{ items, offset, size }`, and `view.items` stays quiet while the window keeps the same nodes. It does not copy nodes, so row identity survives scrolling, and for linked lists it preserves its cursor across both tail appends and head prepends.
- **reatomListVirtual** is a cursor-based incremental `reatomListView` driven by scroll geometry, for long scrolling lists: `reatomListVirtual(rows, { itemSize: 24, overscan: 6 })`. It allocates no `Float64Array` prefix-sum table; instead it maintains a tracked window cursor and built-in identity and pixel scroll anchoring across appends, prepends, reorderings, and measurements. It exposes `scrollOffset`, `scrollTo`, `viewportSize`, `padding` (spacer sizes), `totalSize`, and `stickyInset` for a `position: sticky` wrapper that never scrolls into a blank area. `itemSize` is a number, numeric atom, or per-item estimate, and `measure(item, size)` corrects it while anchoring visible items. `stickToEnd` (an own atom or one you pass) follows new items until the user scrolls away. `scrollToIndex(index, align?)` and `scrollToItem(item, align?)` align like `scrollIntoView` (`'start' | 'center' | 'end' | 'nearest'`), while `captureAnchor()` and `restoreAnchor(anchor)` capture and restore visible item/pixel anchors. `reatomListMap(virtual, render)` keeps a rendered node per item while it stays in the window, and `bindScroller` is a JSX `ref` that connects the scroll container.
- **clock** is for "now"-dependent UI such as relative times or deadlines. One shared tick drives every reader and stops when nothing is shown. Use **reatomClock** for another interval, `hot` when logic must keep time with nothing subscribed, and `fresh` when a value one tick stale is visible, for example after reopening a panel.

Good practice

- Always name **atoms**, **actions**, and **computed** values for tracing and logging.
- Use **action** for complex flows and side effects, **atom.set** for local updates.
- Avoid one-line actions that only forward data to atoms. Direct **atom.set** is
  preferred and still keeps a clear cause via async context.
- Prefer **computed** for derived values, **effect** for side effects.

Tricky parts

- **computed** is lazy: it recalculates only when it is connected.
- **effect** tracks dependencies and auto-clean on abort or unmount.

### Linked-list derivations

`reatomLinkedList` stores object or function nodes with intrusive links. Root
actions own structural edits; `LinkedListSource<Node>` is the readonly surface
accepted by mapped/filtered lists, `reatomListView`, and `reatomListVirtual`.

For reactive uniform row heights, pass a numeric atom/computed directly as
`itemSize: rowHeight` to `reatomListVirtual`. Numeric atoms retain uniform arithmetic;
ordinary functions are per-item estimators. Measurements still correct estimates
while keeping the visible items in place.

A supplied `stickToEnd` atom resumes following when native downward scrolling
returns to the bottom. Lists with their own default paused atom stay paused;
model navigation to the bottom does not resume them.

```ts
import {
  atom,
  computed,
  reatomLinkedList,
  reatomListFilter,
  reatomListMap,
  reatomListReduce,
} from '@reatom/core'

const records = reatomLinkedList((id: number) => ({ id }), 'records')
const first = records.create(1)
const [second, third] = records.insertMany([{ id: 2 }, { id: 3 }], first)
records.moveMany([second!, third!], null) // one contiguous run, now at the head

const minimum = atom(0, 'minimum')
const predicate = computed(() => {
  const min = minimum()
  return (record: { id: number }) => record.id >= min
}, 'records.predicate')
const visible = reatomListFilter(records, predicate, 'records.visible')
const rows = reatomListMap(
  visible,
  (record) => ({
    record,
    expanded: atom(false, `record#${record.id}.expanded`),
  }),
  'records.rows',
)
const oddRows = reatomListFilter(rows, (row) => row.record.id % 2 === 1)
const expandedCount = reatomListReduce(rows, (row) => Number(row.expanded()))
```

`insertMany(nodes, after)` accepts actual absent nodes, whereas `createMany`
accepts factory argument tuples and appends. `after === null` means the head.
`moveMany` requires present nodes in contiguous source order and an anchor outside
that run. Both validate before relinking; empty runs and moves already at their
destination emit no structural change. Moving k nodes validates and records the run in O(k). Relinking the
run takes O(1) writes at its boundaries.

Every commit publishes `changes`, a log of five kinds: `insert { nodes, after }`
(`create`/`createMany` record the tail they append to), `remove { nodes }`,
`move { nodes, after }` for a contiguous run, `swap { a, b }` and `clear`.
`after === null` is the head. Versions are unique across lists, and sequential
mutations within the same tick automatically chain into one incremental commit,
so `changesSince(rememberedVersion, state)` is the only continuity check a
consumer needs: `[]` for the same state, the ordered changes for consecutive
same-tick commits, and `null` when commits from earlier ticks were skipped or
the list was replaced, so rebuild from the links. A derived list that a commit
leaves unchanged keeps its previous state. `initiateFromState` throws for
members of the current list: reorder them with `move`/`moveMany` instead of
replacing the state.

Walk from `source().head` with `getListNext(source, node)` or from
`source().tail` with `getListPrev(source, node)`. Both return `null` at the
boundary and accept an already-read list state for loops. Use `source.array()`
when an external API needs an array.

`source.has(node)` checks membership in O(1). `compareListNodes(source, a, b)`
returns -1, 0, or 1 for present nodes and throws for a missing member. The first
comparison of distinct nodes builds a shared order index. Cached comparisons
cost O(1). Updating labels for a run costs O(k) while gaps remain, with an O(n)
fallback for relabeling or missed commits.

Import comparison, mapping, filtering, and reduction separately from
`@reatom/core` so a plain list can omit unused features.

Filters are no-shadow and incremental: they own separate intrusive links on the
original nodes without maintaining a shadow copy of the source list. Plain
predicates are static; a computed predicate tracks global configuration and
returns a new function when membership needs retesting. Evaluating that function
is untracked: changing a row atom alone does not retest membership. Include an
explicit content revision in the prepared computed when row payload edits must
invalidate filtering. Connected structural replay consumes source `changes`
incrementally and tests only inserted candidates. Finding a visible anchor walks
hidden predecessors in the source list; predicate edits, `clear`, and missed
versions scan the current source in O(n). Retained passing nodes are never
removed merely to reconcile a predicate edit.

A map makes one model per origin and keeps it in its own state (per context) by
default (`cache: true`), so an origin that leaves the list, for example hidden
by a filter or dropped by a `clear`, and comes back gets the same model, and a
JSX model is the same element, which resubscribes when it is attached again. A
different object with the same ID is a different origin. The recommended chain
`reatomListMap(reatomListFilter(reatomListMap(list, toState), test), toView)` keeps both the row
state and the row element across filter edits. Pass `{ cache: false }` in
`reatomListMap(source, cb, { cache: false })` to evict models on `remove`, `clear`, and
reconciliation so returning origins create a fresh model and removed origins do
not retain cached models (useful when origins stay alive elsewhere, such as an
entity store or undo history). Nothing is written to the origin: cached models
are collected with the map, or one by one with their origins. A cached map that
lives on over retained origins keeps a model (a whole DOM row for a view map)
for each of them; either pass `{ cache: false }` or create the map where its
rows are used, e.g. in the component, so it goes away with them. A failed update
does not cache the models it made. `onCreate`/`onRemove` describe membership
transitions, including a cached model coming back, so don't dispose a model in
`onRemove` when caching is enabled. `onMove`/`onSwap` describe order changes,
and `onClear` runs when the map replays a `clear`. A map that skipped the commit
with the clear reconciles with `onRemove`/`onCreate` instead. These hooks
describe list membership, not DOM mount lifetimes.
`reatomListMap(virtual, render)` keeps one rendered node per visible occurrence.
A row that leaves the window and comes back is rendered again.

`reatomListReduce(source, select, name?)` sums numeric contributions. For example,
`reatomListReduce(basket, item => item.priceInCents() * item.quantity())`
tracks each item's price and quantity independently. A quantity edit subtracts
the saved cost and adds the new cost. Removing a row subtracts its saved cost
and drops its dependencies. A reorder leaves the total alone.

For a custom order-independent aggregate pass `{ initial, add, remove, name? }`
as the third argument. Both functions receive the current accumulator and one
contribution and return the next accumulator. Make `remove` the inverse of `add`
and keep values immutable. Only `select` tracks reads. The computed visits the
list on invalidation, reusing cached selectors and skipping unchanged values.

Nodes belonging to one list factory cannot be shared across evaluation contexts.
Use a factory/`initSnapshot` to allocate fresh nodes in each context; reusing an
`initState` node array across contexts throws before relinking. An arbitrary
enclosing `withRollback` after a successful list commit does not snapshot
intrusive links, and old list states are not immutable order snapshots.

### Pagination

Use `reatomIndexPagination` for one-based page numbers or
`reatomCursorPagination` for opaque tokens. Each creates a standalone model.
Read its atoms from a query or a local view. Both expose `pageSize` (default
100), `prev()`, `next()`, `prev.disabled()`, `next.disabled()` and `reset()`.
Disabled actions do nothing. Creating the model performs no IO.

#### Page numbers and local data

```ts
import {
  atom,
  reatomIndexPagination,
  reatomListView,
  withComputed,
} from '@reatom/core'

const rows = atom(
  Array.from({ length: 96 }, (_, id) => ({ id })),
  'rows',
)
const paging = reatomIndexPagination({ pageSize: 10, windowSize: 5 })
paging.total.extend(withComputed(() => rows().length))
const view = reatomListView(rows, {
  offset: paging.offset,
  limit: paging.pageSize,
})

paging.index.set(6)
paging.pages() // [4, 5, 6, 7, 8]
view.items() // IDs 50 through 59
paging.last()
paging.next.disabled() // true
```

`total` counts items. Pass a known count in the options, set it from a response
or derive it as above. `pageCount()` rounds up and `index()` clamps to the last
available page. With zero items, the index stays at 1 and `pages()` is empty.
With an unknown total, `next` stays enabled, `last` is disabled, and the button
window ends at the current page. `first()` goes to 1. `reset()` restores the
configured starting index. Use `paging.pages()` for numbered buttons and
`paging.index.set(number)` for a direct jump.

#### An async resource with a virtual viewport

```ts
import {
  abortVar,
  computed,
  reatomIndexPagination,
  reatomListVirtual,
  withAsyncData,
  wrap,
} from '@reatom/core'

type Row = { id: string }
declare function readRows(
  offset: number,
  limit: number,
  signal: AbortSignal,
): Promise<{ items: Row[]; total: number }>

const paging = reatomIndexPagination({ pageSize: 50 })
const resource = computed(async () => {
  const page = await wrap(
    readRows(paging.offset(), paging.pageSize(), abortVar.require().signal),
  )
  paging.total.set(page.total)
  return page.items
}, 'rows').extend(withAsyncData({ initState: new Array<Row>() }), (target) => ({
  paging,
  list: reatomListVirtual(target.data, { itemSize: 32, paging }),
}))
```

Bind the scroller and render the virtual items as usual. Scrolling to a
scrollable page's bottom invokes `next`, and scrolling back to the top invokes
`prev`. The current page stays visible during the request. When the source is
replaced, the viewport starts at the opposite edge. Mount and resize alone
never trigger navigation. Keep buttons available for pages that fit entirely
in the viewport. Omit `paging` for manual navigation.

#### Cursor navigation

```ts
import {
  computed,
  reatomCursorPagination,
  withAsyncData,
  wrap,
} from '@reatom/core'

declare function readPage(
  cursor: string | null,
  limit: number,
): Promise<{ items: string[]; after: string | null; before?: string | null }>

const paging = reatomCursorPagination<string>({ pageSize: 25 })
const messages = computed(async () => {
  const page = await wrap(readPage(paging.cursor(), paging.pageSize()))
  paging.setPage(page)
  return page.items
}, 'messages').extend(withAsyncData({ initState: new Array<string>() }))
```

The initial cursor defaults to `null`. `setPage` supplies the adjacent tokens
for the current response. `after: null` disables Next. Omit `before` to navigate
back through visited cursors, or pass `before: null` to disable Previous.
`prevCursor()` and `nextCursor()` return `undefined` for an unavailable move.
A return to the initial page can use `null`. Both `0` and `''` are valid tokens.
Use `goTo(token)` to start a new history. Reset or change page size to return
to the configured starting cursor. Supply `key` for object cursors.

#### Accumulating pages in a linked list

Use `withPagination(model, source, key)` when earlier pages must stay resident.
The adapter uses the model's page size and position rules. Its range and
requests belong to the list. Use `list.pagination.seek`, `before` and `after`
to load that range. The standalone navigation actions do not fetch records.

```ts
import {
  abortVar,
  reatomIndexPagination,
  reatomLinkedList,
  withPagination,
  wrap,
} from '@reatom/core'

type Log = { id: string; message: string }

declare function readLogs(
  sourceId: string,
  page: number,
  limit: number,
  signal: AbortSignal,
): Promise<{ items: Log[]; total: number }>

const reatomLogList = (sourceId: string) =>
  reatomLinkedList((row: Log) => row, `logs.${sourceId}`).extend(
    withPagination(
      reatomIndexPagination(100),
      async ({ position, limit }) =>
        await wrap(
          readLogs(sourceId, position, limit, abortVar.require().signal),
        ),
      (row) => row.id,
    ),
  )
```

The source receives `{ position, direction, limit }`, where `direction` is
`'seek'`, `'before'`, or `'after'`. It returns a promise of a page or an ordinary
async computed returning that page, including a resource extended with
`withAsyncData`. A promise source runs directly. Pass `abortVar.require().signal`
to transport work and use `await wrap(...)` when continuing into Reatom calls.

Pages contain `items` in canonical source order, even when loading before the
range. Numeric pages must provide `after`, `hasAfter`, or `total` so exhaustion
can be determined. Explicit `before`/`after` take precedence over inferred
positions. `total` is an optional non-negative integer supplied by the server.

For opaque positions, use
`reatomCursorPagination<Cursor>(pageSize = 100, name?, key?)`. Every cursor page
must explicitly return both `before` and `after`: `null` means exhausted,
whereas `0` and `''` are valid positions. Object cursors need a stable key,
for example `reatomCursorPagination<{ token: string }>(100, 'logs.cursor',
cursor => cursor.token)`. Entity keys and cursor keys serve different purposes.

Inside a route loader or scoped action, use these operations:

```ts
const logs = reatomLogList('production')
const pageNodes = await wrap(logs.pagination.seek(128))
await wrap(logs.pagination.before()) // prepend page 127
await wrap(logs.pagination.after()) // append page 129
await wrap(logs.pagination.seek(128)) // reuse resident nodes without fetching
```

`seek`, `before`, and `after` resolve to the page's canonical nodes and expose
the usual `.pending()`, `.error()`, `.retry()`, and `.abort(reason?)` surfaces.
An exhausted edge resolves to an empty array. `pagination.abort(reason?)`
cancels requests while retaining committed entities; `pagination.reset()` also
clears the list and range metadata. Edge loading requires an initialized seek.

`pagination()` returns `{ initialized, position, before, after, total?, revision }`.
`position` is the selected seek position; `before` and `after` describe the outer
resident boundaries. Fetching an adjacent page does not navigate the URL.
`view().size` counts local projected entities, not the remote `total`; there are
no synthetic rows for unloaded records. Changing `model.pageSize` or editing the
root list outside pagination makes metadata uninitialized until the next seek.

A resident seek preserves the range. A nonresident seek replaces it. New
entities are shallow copies of source records, keeping intrusive links local to
each context. Overlapping IDs retain their existing nodes and payloads; payload
updates need an explicit consumer policy. Providers must supply stable entity
keys, consistent ordering (including sort ties), and advancing cursors. Cursor
expiry and snapshot consistency also belong to the provider contract. The range
accumulates until replacement/reset; eviction and caching across route visits
are separate policies.

Before and after requests have independent frontiers. Concurrent consumers of
the same request share transport work; cancelling one consumer releases only
its lease, and the last cancellation aborts the request. Superseded responses
cannot commit even if the transport ignores its abort signal. Consumer indexes
or payload reconciliation can compose through ordinary
`pagination.commit.extend(withMiddleware(factory, 'computed'))`. `commit` is a
guarded internal response boundary: middleware intercepts authorized commits,
but calling it directly is not a page-insertion API.

#### View demand and scroll anchors

`reatomListVirtual` is cursor-based and incremental: it maintains no `Float64Array`
prefix-sum table, uses O(1) arithmetic for unmeasured uniform sizes, updates
incrementally on tail appends, head prepends, and `measure(item, size)` calls,
and includes built-in identity and pixel scroll anchoring out of the box.
`reatomListView` similarly preserves its linked-list cursor across both tail appends
and head prepends (shifting its cursor offset by the prepended count) instead of
rescanning from the list head.

`withListLoading(pagination, { prefetch: 10, maxPages: 3 })` optionally adds bounded
directional loading to a View, including a filtered/projected Virtual:

```ts
import {
  reatomListFilter,
  reatomListVirtual,
  withListLoading,
} from '@reatom/core'

const logs = reatomLogList('production')
const visible = reatomListFilter(logs, (row) => row.message.includes('error'))
const virtual = reatomListVirtual(visible, {
  itemSize: 24,
  overscan: 6,
}).extend(withListLoading(logs.pagination, { prefetch: 10, maxPages: 3 }))

// In the route/init scope that owns the displayed list:
const stopLoading = virtual.loading.start()
// The returned cleanup is idempotent; owner abort also releases this lease.
// Call stopLoading() when that scope ends early.
```

Repeated `loading.start()` calls share one connection with independent leases.
Use `loading.before()` or `.after()` for explicit directional demand. Each
demand stops after `maxPages`; `.paused()` signals that the window still needs
records, and `.continue()` resumes the remembered direction. Bind that action
to a Continue control. Empty, filtered-out, and overlap-only pages consume the
budget rather than draining an unbounded source. Opening a historical position
and subsequent scrolling choose demand direction from the visible window.

Built-in scroll anchoring preserves the first visible entity and its fractional
pixel offset across prepends, insertions/removals above the viewport,
reorderings, and size measurements whenever scrolled past `0` and not pinned by
`stickToEnd` (active `stickToEnd` takes priority). `reatomListVirtual` also exposes:

- `scrollToItem(item, align?)` — scrolls to a specific item if present in the
  source (`align` defaults to `'start'`, supports `'start' | 'center' | 'end' | 'nearest'`).
- `captureAnchor()` — returns `{ item, index, offset }` for the first actually
  visible entity (excluding overscan), or `null` when nothing is visible or the
  viewport is zero-sized.
- `restoreAnchor(anchor)` — restores a captured anchor with fractional pixel
  offset, locating the same item when present and falling back to `anchor.index`
  when removed.

#### Route ownership and URL positions

Keep the dataset model in a parent route loader. A child selects a URL position
by explicitly awaiting the parent loader and then seeking; it returns the
target nodes for the View's restoration step. This keeps resident nodes alive
while navigating between positions within the same dataset.

```ts
import { reatomRoute, wrap } from '@reatom/core'

const datasetRoute = reatomRoute({
  path: 'sources/:sourceId/logs',
  async loader({ sourceId }) {
    return reatomLogList(sourceId)
  },
})

const pageRoute = datasetRoute.reatomRoute({
  search: {
    decode: ({ page = '1' }: { page?: string }) => {
      const index = Number(page)
      if (!Number.isSafeInteger(index) || index < 1)
        throw new Error('Invalid page')
      return { page: index }
    },
    encode: ({ page }: { page: number }) => ({ page: String(page) }),
  },
  async loader({ page }) {
    const list = await wrap(datasetRoute.loader())
    const nodes = await wrap(list.pagination.seek(page))
    return { list, nodes }
  },
})

pageRoute.go({ sourceId: 'production', page: 128 })
```

Restore the View position only after target entities appear in its projected
rows; a raw list index may differ after filtering/mapping. A URL page or cursor
identifies a requested location, an anchor identifies a visible entity/pixel,
and resident boundaries describe fetched data. Persist these separately.
Prefetching changes boundaries without rewriting browser history.

Parent and child search codecs do not automatically compose. If a dataset key
uses search fields, explicitly include/preserve the required fields in the
child codec and navigation. `go.relative` supplies route-relative navigation;
it is not a patch operation for arbitrary current URL search parameters.

#### Admin remote OTLP consumer

Admin accepts `options.provider` with `initialPosition: string` and
`query({ position, direction, limit, filter, signal })`. Queries return
`{ items: [{ id, record }], before, after, total? }`; occurrence IDs must remain
stable across page overlap. `record` is a real OTLP record, with optional event
name, trace/span identifiers, and event time. Missing trace fields do not create
placeholder spans; missing event time can use observed time.

`providerActive` controls provider ownership, and `connectProvider()` explicitly
connects it. Clear, live, and replay transitions deactivate the provider;
changing filters does not reconnect it. The real Admin stories in
`packages/admin/src/stories/otlp/pagination.stories.ts` cover remote navigation,
overlap/selection, deferred edges, retry/supersession, and bounded empty-page
loading through the Continue control.

## Atomization

Atomization means: keep immutable structure as plain data, but lift mutable fields
into atoms.

Rule of thumb

- Mutable properties -> atoms.
- Readonly properties -> primitives.

Simple example

```ts
import { atom, type Atom } from '@reatom/core'

type UserDto = { id: string; name: string }
type UserModel = { id: string; name: Atom<string> }

const user = atom<UserModel | null>(null, 'user').extend((target) => ({
  fromDto(dto: UserDto) {
    const name = atom(dto.name, `user.name`).extend(
      withChangeHook((name) => api.updateUserName(dto.id, name)),
    )
    return user.set({ id: dto.id, name })
  },
}))

// after fetch:
// user.fromDto(dto)
// later in UI or actions: user()?.name.set('New name')
```

Showcase: list updates without full array recreation

```ts
import { action, atom } from '@reatom/core'

const users = atom<Array<UserModel>>([], 'users').extend((target) => ({
  fromDto(dto: Array<UserDto>) {
    return target.set(
      dto.map((user) => ({
        id: user.id,
        name: atom(user.name, `users#${user.id}.name`),
        // note, we can "atomize" action too!
        remove: action(() => {
          target.set((state) => state.filter((u) => u.id !== user.id))
          api.deleteUser(user.id)
        }, `users#${user.id}.remove`),
      })),
    )
  },
}))
```

This pattern avoids O(n) immutable name changes for each field edit and keeps updates
focused on exactly the changed part. This data and actions modelling helps to archive the best part of OOP principles without the complexity of classes and so on.

**Bad pattern**: normalize backend data, create separate additional list of elements states ("selected" / "checked" and so on).
**Good pattern**: atomize backend data, expand each element with additional atoms for local states ("selected" / "checked" and so on).

**Atomization is a main pattern with Reatom**, use it actively for dynamic editable structures, create factories for complex data structures and actions, nest and compose them for complex features.

Some naming tips:

- use "reatomSome" / "reatomOther" as a shortcut to "createSomeAtom" / "createOtherAction", "reatomMyForm" instead of "createMyForm"
- duplicate the depth of the structure in the name, like "users.paging.current", use `#${ID}` pattern for dynamically created atoms and actions, like `goods.list#${id}.addToCart`.
- Put the parent name to the factory to support proper name nesting, like `reatomUser(userDto, 'users' + userDto.id)`

## Lifecycle and extension hooks

### **withConnectHook**

Runs a callback in "effect" phase when an atom gets its first subscriber, and auto-cleans on disconnect.

Use **withConnectHook** to lazy-start background work when data is actually needed.

Useful cases:

- Start polling only while a screen is mounted or data is subscribed.
- Attach and detach external listeners, websockets, or subscriptions.

Features:

- Run `effect` / `onEvent` inside, they will be aborted on disconnect
- Use `wrap` inside, it will be aborted on disconnect
- use `abortVar.subscribe(cb)` to subscribe for disconnect, or just return the cleanup callback
- `withDisconnectHook(cb)` is a shortcut to `withConnectHook(() => () => cb())`

Tricky:

- **withConnectHook** fires only on the first subscriber.

Example:

```ts
import { computed, withAsyncData, withConnectHook } from '@reatom/core'

const data = computed(async () => {
  /*  */
}, 'data').extend(
  withAsyncData(),
  // polling example
  withConnectHook(async (target) => {
    while (true) {
      await wrap(sleep(1000)) // will be aborted on disconnect
      target.retry()
    }
  }),
)
```

### **withChangeHook**

Runs a callback in "hooks" phase on every state change.

Good for stable cross-module wiring, not for dynamic factories.

Useful cases

- Synchronize the atom state to outer resource / consumer.

Tricky

- Do not use for atoms synchronization, use "computed" / "withComputed" instead
- Use **effect** with **ifChanged** for dynamic contexts.
- Fires only on successful updates. If **set** throws (validation, parse, etc.), the hook is not called — use **withErrorHook** instead.

### **withCallHook**

Runs a callback in "hooks" phase on every action call.

Same as **withChangeHook**, but for actions with good params and payload inference.

### **withCssTransition** and **cssTransition**

Animate the view change that an async action or atom makes, with the native View
Transition API of the browser.

```ts
import {
  action,
  atom,
  cssTransition,
  withCssTransition,
  wrap,
} from '@reatom/core'

const openedPhoto = atom<null | Photo>(null, 'openedPhoto')

const openPhoto = action(async (id: string) => {
  const photo = await wrap(loadPhoto(id))
  openedPhoto.set(photo)
}, 'openPhoto').extend(withCssTransition())

// Put this string in a stylesheet, with any renderer.
const css = [
  cssTransition('root', { group: 'animation-duration: 180ms;' }),
  cssTransition('gallery', {
    group: 'animation-duration: 180ms; animation-timing-function: ease-out;',
  }),
].join('\n')
```

`root` is the default transition of the whole document. For one element, set
`view-transition-name: gallery` on it in CSS. Only one visible element can have a
name at a time.

The gate delay and the animation duration are two different times:

| Time               | Set by                                  | Meaning                                                             |
| ------------------ | --------------------------------------- | ------------------------------------------------------------------- |
| Gate delay         | `withCssTransition(200)`                | How long the browser holds the old view before it takes the new one |
| Animation duration | `animation-duration` in `cssTransition` | How long the visible animation runs after that                      |

- `withCssTransition()` opens the gate when the promise settles, also on an error or an abort.
- `withCssTransition(200)` opens the gate 200 ms after the call, or a little later if the browser is busy, even if the promise settles earlier or later. If the view changes after the gate, that change is not animated.
- `withCssTransition(200, element)` animates one element, in browsers with `element.startViewTransition`.

Tricky

- The page does not repaint while the gate is closed, and its buttons and links do not get clicks. Use it for short work, or load the data first. Browsers cancel the animation after about 4 seconds, and the source continues.
- The browser takes the old view in the next frame. If the source changes the view before that, for example because it has nothing to load, there is nothing to animate from. Wait for the frame first: `await wrap(new Promise((r) => requestAnimationFrame(() => setTimeout(r))))`.
- React commits on its own schedule, so the default gate can open before the new view is in the DOM. See the example below. `@reatom/jsx` updates the DOM in time.
- A new promise replaces the running animation of the same target. It does not abort its work, use **withAbort** for that.
- `cssTransition` turns off only the named animation for reduced motion. Add `cssTransition('root', {})` to turn off the page fade too.
- The browser sets `mix-blend-mode` of the `old` and `new` parts with its own animation. To change it, write `mix-blend-mode: normal !important;`.
- Without View Transitions support or a DOM, the source runs as usual and the view changes at once.

With React, a longer delay is only an approximation for ordinary updates. It does
not guarantee a commit, for example in `startTransition` or with a lazy view. The
reliable way is a source that settles when the new view is in the DOM:

```tsx
const photoShown = action(() => {}, 'photoShown')

const openPhoto = action(async (id: string) => {
  openedPhoto.set(await wrap(loadPhoto(id)))
  // Wait until the view is in the DOM, but not longer than a second.
  await wrap(Promise.race([take(photoShown), sleep(1000)]))
}, 'openPhoto').extend(withAbort(), withCssTransition())

const PhotoView = reatomComponent(() => {
  const photo = openedPhoto()
  const onShown = useAction(photoShown)
  useLayoutEffect(() => void onShown(), [photo, onShown])
  return <img src={photo?.src} />
}, 'PhotoView')
```

The time limit and **withAbort** open the gate if the view never appears, so the page
does not stay blocked.

### **withInit** and **isInit**

Attach dynamic initial state after creation and detect init phase.

```ts
import { atom } from '@reatom/core'

// No need to use withInit for regular atoms, just put the state creation callback, instead of init state
const date = atom(() => new Date(), 'date'))
```

```ts
import { reatomSet, withInit } from '@reatom/core'

// Use withInit to attach lazy initial state to an existing atom
const someSet = reatomSet(new Set<Some>(), 'someSet').extend(
  withInit((state) => {
    const snapshot = localStorage.getItem('someSet')
    return snapshot ? new Set(JSON.parse(snapshot)) : state
  }),
)
// btw, it is better to use withLocalStorage for the store sync
```

`isInit()` useful in computed or change hook.

### **withComputed**

Adds writable computed behavior to a changeable atom: it derives next state from
reactive reads, but still lets direct writes pass through the same state.

```ts
import { atom, withComputed } from '@reatom/core'

type Tab = { id: string }

const tabs = atom<Array<Tab>>([], 'tabs')
const currentTab = atom<Tab | null>(null, 'currentTab').extend(
  // focus on the last tab, when the atom initialized or the tabs list changed
  withComputed((state) => tabs().at(-1) ?? state),
)
```

```ts
import { atom, withComputed } from '@reatom/core'

const search = atom('', 'search')
const page = atom(1, 'page').extend(
  withComputed(() => {
    search() // do not use the search state, but drop the page state on search change
    return 1
  }),
)
```

## Event sampling and orchestration

Reatom treats actions as reactive events. Combined with `take`, `onEvent`, `race`, and `abortVar`, you write procedural async flows that read state, await events, and handle concurrency — with automatic abort and cleanup.

### **take**

Awaits the next atom update or action call inside an async action/effect. Resolves with the new value (atom) or payload (action).

- `await wrap(take(someAtom))` — next state change
- `await wrap(take(someAction))` — next call payload
- Second arg is a selector, not a filter: whatever it returns resolves the wait — `false` and `null` included — and if the current value already maps without throwing, `take` returns the result synchronously instead of a promise. Throw `throwAbort()` inside it to skip a value and keep waiting; `(x) => x !== null` never waits. Cancelling the wait when the action is aborted is `wrap`'s job, not the selector's.

```ts
if (!formIsValid()) {
  await wrap(take(formIsValid, (valid) => valid || throwAbort()))
}
await wrap(fetch('/api/submit', { method: 'POST' }))
```

### **onEvent**

Bridges DOM/external events into Reatom's abort-aware context. Listeners auto-clean on abort or disconnect. A better version of `addEventListener`!

- `onEvent(target, type, cb)` — subscribe, returns unsubscribe
- `onEvent(target, type)` — returns a promise, resolves on next event

```ts
const webhookPromise = onEvent(paymentEvents, 'payment.completed')
await wrap(fetch('/api/charge', { method: 'POST', body }))
const confirmation = await wrap(webhookPromise)
```

### **race** and **abortVar.createAndRun**

`abortVar.createAndRun(fn, ...args)` — runs `fn` and returns a `ControlledPromise` with an attached `AbortController`. `race(...controlledPromises)` — resolves with the first to settle, aborts all others with reason `"race"`. All code after `wrap` in losing functions never executes.

```ts
const a = abortVar.createAndRun(translateGoogle, text, lang)
const b = abortVar.createAndRun(translateDeepL, text, lang)
const result = await wrap(race(a, b))
```

### **withAbort** strategies

- `withAbort()` / `withAbort('last-in-win')` — default: aborts previous call when a new one starts (debounce-like)
- `withAbort('first-in-win')` — ignores new calls while previous is running (throttle-like)
- `withAbort('manual')` — no auto-abort; call `action.abort()` yourself (polling, long-running)
- `withAbort('finally')` — aborts all child operations when the action completes, including fire-and-forget ones

> **Debounce without debounce:** Reatom replaces traditional `debounce(fn, ms)` with a procedural pattern — put `await wrap(sleep(ms))` before the work inside an action with `withAbort()`. Each new call aborts the sleeping previous one, giving the same delay-then-execute behavior but with natural control flow: conditional delays, immediate value extraction, and full debuggability. See the [Sampling handbook](/docs/handbook/sampling) for a side-by-side comparison.

> **Note:** Abort errors (e.g. from route loaders on navigation away, or `withAbort` when cancelling) may appear as unhandled rejections in the console. This is not a bug in Reatom — it usually means an async/promise somewhere in the chain is not caught. Sometimes these can be safely ignored (e.g. aborted fetches when navigating away).

### **framePromise**

Returns a promise that resolves/rejects with the current action or atom frame's final result. Attach `.catch` / `.finally` at the top of the body instead of wrapping everything in try-catch. An alternative of `using` in some cases.

```ts
const processOrder = action(async (orderId: string) => {
  framePromise().catch((error) => showErrorNotification(error))

  const order = await wrap(fetchOrder(orderId))
  await wrap(chargeCustomer(order))
  return order
}, 'processOrder')
```

### **ifChanged** and **getCalls**

Use inside **computed** or **effect** to react only to actual changes or new calls.

- `ifChanged(atom, cb)` — runs `cb` only when atom value changed since last run
- `getCalls(action)` — returns calls from the current batch (not a history store)

### Combined example

```ts
import {
  action,
  atom,
  effect,
  getCalls,
  ifChanged,
  onEvent,
  take,
  wrap,
} from '@reatom/core'

type CheckoutRequest = { orderId: string; requestedAt: number }

const checkoutRequested = action((orderId: string): CheckoutRequest => {
  return { orderId, requestedAt: Date.now() }
}, 'checkout.requested')
const confirmButton = atom<HTMLButtonElement | null>(null, 'confirmButton')
const lastOrderId = atom('', 'lastOrderId')

const checkoutFlow = action(async () => {
  const request = await wrap(take(checkoutRequested))
  const response = await wrap(fetch(`/api/orders/${request.orderId}/pay`))
  const payload: { receiptId: string } = await wrap(response.json())
  const element = confirmButton()
  if (element) {
    await wrap(onEvent(element, 'click'))
  }
  lastOrderId.set(payload.receiptId)
  return payload.receiptId
}, 'checkout.flow')

effect(() => {
  ifChanged(lastOrderId, (nextId) => {
    if (nextId) console.log({ lastOrderId: nextId })
  })
}, 'checkout.lastOrderId')

effect(() => {
  getCalls(checkoutRequested).forEach(({ payload }) => {
    console.log({ checkoutRequested: payload.orderId })
  })
}, 'checkout.requested.calls')
```

Tricky

- **take** and **onEvent** return promises — always `await wrap(...)` them inside async actions or effects.
- **getCalls** only returns calls in the current batch, it is not a history store.
- **ifChanged** only inside **effect** or **computed** with a few dependencies.
- **race** requires `ControlledPromise` from `abortVar.createAndRun`, not plain promises.

## Memoization: **memo** and **memoKey**

**memo** creates internal computed state inside a **computed** or **action**, scoped to the
host atom. **memoKey** stores arbitrary per-atom values by key.

```ts
import { computed, memo, memoKey } from '@reatom/core'

type Order = { total: number }
type ApiClient = { baseUrl: string }

const orders = computed((): Order[] => [], 'orders')

const stats = computed(() => {
  const items = orders()
  const total = memo(() => items.reduce((sum, item) => sum + item.total, 0))
  return { total }
}, 'orders.stats')

const client = computed(() => {
  return memoKey('client', (): ApiClient => ({ baseUrl: '/api' }))
}, 'api.client')
```

Tricky

- Use **memo** only inside **effect** or **computed** with a few dependencies.
- **memo** uses the first callback only. Use stable closures.
- Use a custom key when the same callback body is used multiple times.

## Forms: base usage and reactive validation

Forms are built from fields, field sets, and a **submit** action.

Key primitives

- **reatomField**: single field with state, value, focus, validation, disabled
- **reatomFieldSet**: grouped fields with aggregate focus and validation
- **reatomForm**: field set plus submit, schema validation, and form options

### Base form with schema and submit

```ts
import { reatomField, reatomForm, wrap } from '@reatom/core'
import { z } from 'zod'

type AuthResult = { token: string }

const registerForm = reatomForm(
  {
    email: '',
    password: '',
    confirmPassword: reatomField('', {
      validate({ state }) {
        if (state.length > 0 && state === registerForm.fields.password()) {
          return undefined
        }
        return 'Passwords do not match'
      },
    }),
    handle: reatomField('', {
      async validate({ state }) {
        // this function executes in abortable context
        await wrap(sleep(300)) // debounce

        const response = await wrap(fetch(`/users/${state}`))

        if (response.status === 200) {
          return 'Handle already taken'
        }
        if (response.status === 404) {
          return undefined
        }
        return 'Error checking handle'
      },
    }),
  },
  {
    name: 'registerForm',
    validateOnBlur: true,
    schema: z.object({
      email: z.string().email(),
      password: z.string().min(8),
      confirmPassword: z.string().min(1),
    }),
    onSubmit: async (values): Promise<AuthResult> => {
      const response = await wrap(
        fetch('/api/register', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(values),
        }),
      )
      const payload: AuthResult = await wrap(response.json())
      return payload
    },
  },
)
```

Reactive validation note

- The validate callback tracks atoms it reads after the first trigger.
- This enables dependent validation without manual wiring.

Submit notes

- **submit** is async and expects errors to be thrown.
- **submit.error()** holds the latest error.
- **form.reset()** cancels submit and resets submitted state.

### React binding

```tsx
import { reatomComponent, bindField } from '@reatom/react'
import { registerForm } from './registerForm'

export const RegisterForm = reatomComponent(() => {
  const { fields, submit, validation } = registerForm
  const ready = submit.ready()
  const error = submit.error()

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <input type="email" {...bindField(fields.email)} />
      <input type="password" {...bindField(fields.password)} />
      <input type="password" {...bindField(fields.confirmPassword)} />
      <button type="submit" disabled={!ready}>
        Create account
      </button>
      {validation().errors.length > 0 && <div>Fix validation errors</div>}
      {error && <div>{error.message}</div>}
    </form>
  )
}, 'RegisterForm')
```

Tricky

- Validation errors for schema are distributed by path.
- Triggered state for field sets is true only when all fields were triggered.

## Routing

**reatomRoute** creates route atoms: reactive state that matches URL patterns, extracts typed params, loads data, and composes into layouts. Everything is auto-cancellable and reactive.

### Routes, nesting, search, validation

```ts
import { reatomRoute, urlAtom, wrap } from '@reatom/core'
import { z } from 'zod'

// simple path — returns {} when matched, null when not
const homeRoute = reatomRoute('')
// path with params — returns { userId: string } or null
const userRoute = reatomRoute('users/:userId')
// optional param
const postRoute = reatomRoute('posts/:postId?')

// reading state
userRoute() // { userId: '123' } | null
userRoute.exact() // true only when URL is exactly /users/123
userRoute.match() // true when URL starts with /users/123

// navigation
userRoute.go({ userId: '123' }) // push to /users/123
userRoute.go({ userId: '123' }, true) // replace history entry
userRoute.path({ userId: '123' }) // build URL string without navigating
// urlAtom intercepts <a> clicks for SPA navigation by default, use .path() in href

// nested routes — chain .reatomRoute(), paths auto-compose, params inherit
const dashboardRoute = reatomRoute('dashboard')
const usersRoute = dashboardRoute.reatomRoute('users')
const userEditRoute = usersRoute.reatomRoute(':userId').reatomRoute('edit')
// userEditRoute.go({ userId: '123' }) → /dashboard/users/123/edit

// search params with zod — query string validation and transform
const goodsRoute = reatomRoute({
  path: 'goods/:category',
  search: z.object({ sort: z.enum(['asc', 'desc']).optional() }),
})
// goodsRoute.go({ category: 'tech', sort: 'asc' }) → /goods/tech?sort=asc
// goodsRoute() → { category: 'tech', sort: 'asc' }

// search-only routes (no path) preserve current pathname — great for global modals
const dialogRoute = reatomRoute({
  search: z.object({ dialog: z.enum(['login', 'signup']).optional() }),
})
// user at /profile/123 → dialogRoute.go({ dialog: 'login' }) → /profile/123?dialog=login
// nested search-only routes navigate to parent path if user is elsewhere

// params validation and transform with zod (or any Standard Schema)
const issueRoute = reatomRoute({
  path: 'issue/:issueId',
  params: z.object({ issueId: z.string().regex(/^\d+$/).transform(Number) }),
})
// issueRoute.go({ issueId: '123' }) → issueRoute() returns { issueId: 123 } (number!)
// if validation fails → route returns null
// URL params are always strings — use .transform() or z.coerce for type conversion
```

### Loaders — auto data fetching

Route loaders are async computeds with `withAsyncData` built-in. They run when route matches, auto-abort on navigation away. Nested loaders await parents and receive merged params. Effects inside loaders also auto-abort on navigation.

Loader API (same as `withAsyncData`): **route.loader.data()**, **.ready()**, **.error()**, **.retry()**, **.status()**. Without explicit loader, `await wrap(route.loader())` returns validated params.

### Render and outlet — component composition

Routes define `render` for framework-agnostic component composition. `render(self)` receives the route: `self()` for params (non-null inside render), `self.loader` for the loader data. Works with any renderer (tagged templates, JSX, hyperscript).

Two kinds of routes:

- **Layout routes** (`layout: true`) — render on any match, use `self.outlet()` to wrap child content. Use for shells, sidebars, protection layers.
- **Page routes** (default, also called **feature routes**) — render only on exact match. When a child is active, the page steps aside and its content bubbles up to the nearest layout's `outlet()`.

Typical app structure: root layout → optional auth/protection layers (also layout) → page routes. Entire app renders from root: `computed(() => layoutRoute.render())`.

### Protected routes and modal gates

Protected routes use `params()` callback returning `null` to block the route and all descendants. Reactive: re-runs when read atoms change — use for auth, roles, feature flags, wizards. Protection routes are layout routes — they forward children via `outlet()`. Stack layers by nesting: layout → auth → admin → feature.

Modal gate — route without URL path, `params(arg)` callback controls activation via `.go({ data })` / `.go()` (deactivate). State in memory, no URL pollution.

> **Antipattern**: manual `if (!route.match()) return null` checks in components (like a `UsersPage` that reads route state and conditionally renders). Use the `render` option instead — it handles mounting/unmounting and loader state automatically.

### urlAtom and global state

`urlAtom.go('/path')` navigates, `urlAtom()` reads `{ pathname, search, hash }`, `urlAtom.catchLinks(false)` disables SPA link interception, `urlAtom.routes` is a registry of all created routes. `isSomeLoaderPending` tracks global loading state across all route loaders.

### Full SPA example

Setup logging system:

```ts
// setup.ts — import this file before others in the repo root!
import { connectLogger, log } from '@reatom/core'
if (import.meta.env.MODE === 'development') connectLogger()
declare global {
  var LOG: typeof log
}
globalThis.LOG = log
```

`log` forwards args to `console.log` when `connectLogger()` is active. Helpers:

```ts
LOG('debug', payload) // group title: "LOG"
LOG.label('fetch payload', response) // group title: "fetch payload"
LOG.state('user', data) // logs only when `data` changes for that name
```

Routes:

```ts
// routes.ts
import { computed, reatomRoute, withAsyncData, wrap } from '@reatom/core'
import { z } from 'zod'

type User = { id: string; name: string; role: string }

// layout — no path, always active, renders outlet
export const layoutRoute = reatomRoute({
  layout: true,
  render({ outlet }) {
    return html`<div>
      <header>My App</header>
      <main>${outlet()}</main>
    </div>`
  },
})

// public login page
export const loginRoute = layoutRoute.reatomRoute({
  path: 'login',
  render() {
    return html`<form>Login Form</form>`
  },
})

// auth state
const user = computed(async () => {
  const token = localStorage.getItem('token')
  if (!token) return null
  return await wrap(fetch('/api/me').then((r) => r.json()))
}, 'user').extend(withAsyncData())

// protected route — blocks all children when not authenticated
export const protectedRoute = layoutRoute.reatomRoute({
  layout: true,
  params() {
    const userData = user.data()
    if (!userData) {
      if (user.ready() && !loginRoute.match()) loginRoute.go()
      return null
    }
    if (loginRoute.match()) dashboardRoute.go()
    return userData
  },
  render(self) {
    return self.outlet()
  },
})

export const dashboardRoute = protectedRoute.reatomRoute({
  path: 'dashboard',
  render() {
    return html`<h1>Dashboard</h1>`
  },
})

// users list with search params and loader
export const usersRoute = protectedRoute.reatomRoute({
  path: 'users',
  search: z.object({
    q: z.string().optional(),
    page: z.string().regex(/^\d+$/).transform(Number).default('1'),
  }),
  async loader({ q, page }) {
    const response = await wrap(
      fetch(`/api/users?q=${encodeURIComponent(q ?? '')}&page=${page}`),
    )
    return await wrap(response.json())
  },
  render(self) {
    const { isPending, data } = self.status()
    if (isPending) return html`<div>Loading users...</div>`
    return html`<section>
      <h1>Users</h1>
      <ul>
        ${data.items.map(
          (u: User) =>
            html`<li>
              <a href="${userRoute.path({ userId: u.id })}">${u.name}</a>
            </li>`,
        )}
      </ul>
    </section>`
  },
})

// user detail with validated params and loader
export const userRoute = usersRoute.reatomRoute({
  path: ':userId',
  params: z.object({ userId: z.string().regex(/^\d+$/) }),
  async loader({ userId }) {
    const response = await wrap(fetch(`/api/users/${userId}`))
    return (await wrap(response.json())) as User
  },
  render(self) {
    const { isFirstPending, data, error } = self.status()
    // do not show loading for revalidation
    if (isFirstPending) return html`<div>Loading user...</div>`
    if (error) return html`<div>Error: ${error.message}</div>`
    return html`<section>
      <h2>${user.name}</h2>
      <div>${user.role}</div>
    </section>`
  },
})

// modal gate — state in memory, no URL pollution
export const confirmModal = protectedRoute.reatomRoute({
  params({ message }: { message?: string }) {
    return message ? { message } : null
  },
  render(self) {
    return html`<dialog open>${self().message}</dialog>`
  },
})
// confirmModal.go({ message: 'Sure?' }) → opens, confirmModal.go() → closes
```

```ts
// App.ts — entire app rendering from root route
const App = computed(() => html`${layoutRoute.render()}`)
```

Route loaders are async computed with auto-cancel. The **factory pattern** (creating atoms/forms inside loaders) gives global accessibility with automatic cleanup — best of both local and global state.

## URL sync and persistence helpers

### **withSearchParams** for list filters

```ts
import { atom, withSearchParams } from '@reatom/core'

type Sort = 'popular' | 'new' | 'price'

const query = atom('', 'catalog.query').extend(withSearchParams('q'))
const page = atom(1, 'catalog.page').extend(
  withSearchParams('page', {
    parse: (value) => Number(value ?? '1'),
    serialize: (value) => (value === 1 ? undefined : String(value)),
  }),
)
const sort = atom<Sort>('popular', 'catalog.sort').extend(
  withSearchParams('sort', (value) =>
    value === 'new' || value === 'price' || value === 'popular'
      ? value
      : 'popular',
  ),
)
```

### **withLocalStorage** for preferences

We can add the localStorage sync for any application or library atom.

```ts
import { themeAtom, withLocalStorage } from '@reatom/core'

themeAtom.extend(withLocalStorage('theme'))
```

Use CSS `light-dark()` for custom colors that follow the selected scheme.

## Suspense notes

Use suspense for global initialization, not for dynamic page data.

- **withSuspense** adds **.suspended()** that throws promise for Suspense.
- **withSuspenseInit** turns async init atoms into sync after init.
- **withSuspenseRetry** retries actions that touch suspended atoms.
- Use **preserve** to keep previous data during refresh.
- Avoid non-idempotent side effects inside **withSuspenseRetry**.

## Transactions notes

Transactions support optimistic updates with rollback.

- **withRollback** on atoms tracks state changes.
- **withTransaction** on actions triggers rollback on errors.
- **action.rollback()** rolls back only the last call of that action.
- **action.stop()** commits the last call and clears rollback queue.
- Abort does not trigger rollback.

Example

```ts
import {
  action,
  atom,
  withAsync,
  withRollback,
  withTransaction,
  wrap,
} from '@reatom/core'

type Todo = { id: string; title: string }

const todos = atom<Todo[]>([], 'todos').extend(withRollback())

const saveTodo = action(async (todo: Todo) => {
  todos.set((items) => [...items, todo])
  const response = await wrap(
    fetch('/api/todos', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(todo),
    }),
  )
  const result: Todo = await wrap(response.json())
  return result
}, 'todos.save').extend(withAsync(), withTransaction())
```

## SSR and testing

- **context.start** creates isolated contexts for SSR requests or tests.
- **clearStack** forces explicit **wrap** usage, useful for strict isolation, not recommended by default.
- **context.reset** clears the default global context between tests run (if you not using clearStack).

## v3 migration highlights

- Implicit context is default since v1000; **ctx** is not used.
- **ctx.schedule**(promise) -> **wrap**(promise)
- **ctx.spy**(atom) -> **atom**()
- **ctx.get**(atom) -> **peek**(atom)
- **atom**(callback) -> **computed**(callback)
- **atom**(ctx, value) -> **atom.set**(value)
- **ctx.spy**(atom, cb) -> **ifChanged**(atom, cb)
- **ctx.spy**(action, cb) -> **getCalls**(action).forEach(cb)
- **reatomAsync**(cb) -> **action**(cb).extend(**withAsync**())
- **reatomResource**(cb) -> **computed**(cb).extend(**withAsyncData**())
- **reaction** -> **effect**
- **atom.onChange**(cb) -> **atom.extend**(**withChangeHook**(cb))
- **onConnect**(atom, cb) -> **atom.extend**(**withConnectHook**(cb))
- **withConcurrency** -> **withAbort**
- **onCtxAbort** -> **abortVar.subscribe**

## Other APIs (not detailed here)

This list is intentionally brief. See the full handbook and reference for
additional features, recipes, adapters, and edge cases in the docs: https://v1001.reatom.dev/reference/TOPIC_NAME.

Core

- **addGlobalExtension** for global cross-cutting behavior
- **withActions** for attaching methods as actions
- **withMiddleware** and **withParams** for middleware and parameter transforms
- **bind** for lightweight context binding
- **context**, **clearStack**, **mock**, **anonymizeNames** for isolation and testing
- **isAtom**, **isAction**, **isComputed**, **isConnected**, **named** for introspection

Extensions

- **withAbort** for abortable actions and computeds
- **withErrorHook** for reacting to failed updates and action calls
- **withMemo** to stabilize computed outputs
- **withDynamicSubscription** to avoid unnecessary connections
- **withSuspense** and **withSuspenseRetry** for Suspense integration
- **addChangeHook**, **addCallHook**, and **addErrorHook** for dynamic hook wiring
- **withDisconnectHook** for explicit disconnect actions

Methods

- **abortVar** and **variable** for async context variables
- **peek** for non-reactive reads
- **schedule** and **retry** for controlled reevaluation
- **deatomize** to unwrap atoms into plain objects
- **reatomLens** and **reatomObservable** for interop patterns
- **framePromise** and **getStackTrace** for advanced debugging
- **isCausedBy** to guard against self-triggered updates
- **retryComputed** to reevaluate a computed atom. Note that computed without dependencies will be never reevaluated without this method.

Routing (extras beyond the main Routing section above)

- **searchParamsAtom** and **withSearchParams** for standalone URL search state sync
- **urlAtom** hooks, link interception config, hash routing
- **is404** for unmatched URL detection
- **isSomeLoaderPending** for global loading indicator across all route loaders

Primitives

- **reatomArray**, **reatomBoolean**, **reatomEnum**, **reatomNumber**, **reatomString**
- **reatomMap**, **reatomSet**, **reatomRecord**, **reatomLinkedList**
- **reatomListView** for an `offset` / `limit` window over a linked list or an array atom
- **reatomListVirtual** for a virtualized list: a view driven by scroll position, item sizes, and the viewport

Persistence

- **reatomPersist** for custom storage adapters
- **withLocalStorage** and **withSessionStorage** for web storage
- **withIndexedDb** for IndexedDB persistence
- **withBroadcastChannel** for cross-tab sync
- **withCookie** and **withCookieStore** for cookie-backed state
- **createMemStorage** for in-memory persistence in tests

Web

- **onLineAtom** for network status
- **visibilityAtom** for page visibility (`document.visibilityState`)
- **reatomMediaQuery** for media query binding
- **reatomWebSocket** for websocket state
- **rAF** for requestAnimationFrame scheduling
- **withCssTransition** and **cssTransition** for native View Transitions
- **fetch** wrapper for consistent context usage

Utils

- General helpers for equality, abort errors, timers, and typed helpers

<!-- // TODO react and so on -->

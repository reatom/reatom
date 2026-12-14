# Bidirectional pagination

Started 2026-10-24; implementation and critical review 2026-11-05.

## Constraints

- Open a numeric page such as 128, or a known opaque cursor, directly.
- Extend the loaded sequence at either end while keeping entity identities.
- Compose with existing LinkedList, View, Virtual and route loaders.
- Provide replaceable index/cursor policies and asynchronous loading.
- Keep optional pagination and demand loading removable from consumer bundles.
- Demonstrate actual remote OTLP log navigation in Admin Storybook.

## Decision

`reatomLinkedList(...).extend(withPagination(policy, source, key))` owns the
resident interval and incremental entity index. The source returns a promise or
an ordinary async computed; the built-in query uses `withAsyncData`. There is no
separate `withPageLoader` framework or callback registry.

`reatomIndexPagination` supplies one-based numeric page positions and normalizes
explicit continuation/has-more/total metadata. `reatomCursorPagination` preserves
opaque positions and requires explicit continuations. Null means exhausted;
zero and empty strings remain valid cursors. Object cursors supply a stable key.

`seek` reuses resident pages; a nonresident seek starts a new interval. `reset`
invalidates the interval. Before and after have independent requests/frontiers.
Shared requests own a detached controller and reference-counted consumers.
Cancelling the last consumer removes the request before aborting it, permitting
an immediate replacement. External source versions and page-size changes make
the published metadata uninitialized until a new seek.

Pages are validated before links change. A successful LL batch precedes the
index and boundary publication. Overlap retains existing objects; new entities
are shallow copied to keep intrusive links per context. Payload changes belong
to the consumer. Admin composes its synchronous index/content reconciliation
through ordinary `withMiddleware(..., 'computed')` on the commit action.

View size and offsets remain local. Remote totals are metadata, not synthetic
rows. Parent routes own dataset models; child route loaders await their parent
and seek the URL position. Prefetch never writes the URL. Browser tests exercise
resident Back/Forward and cancellation on route departure.

`withListLoading` binds a projected View to directional demand. Its explicit
start leases share a connection independently of the first caller's lifetime.
Each demand has a bounded page budget and an explicit continuation. Empty,
filtered and duplicate-only pages cannot silently drain an unbounded source.

`reatomVirtual` uses cursor-based incremental windowing (no `Float64Array`
prefix-sum table) with built-in identity and pixel scroll anchoring, plus
explicit `scrollToItem`, `captureAnchor`, and `restoreAnchor` methods. Both
`reatomView` and `reatomVirtual` preserve their linked-list cursor across tail
appends and head prepends (including paginated `insertMany` at either end), so
extending a loaded range does not rescan the hidden linked-list prefix.

## Rejected directions

- Fetch/pagination inside base LL or Virtual: storage and geometry would own
  transport and optional async dependencies.
- App-only pagination: every application would repeat cancellation and merge.
- Mandatory standalone page-resource model: no current consumer justifies a
  second public abstraction; ordinary resources already compose with the source.
- Independent mutable range in both pager and list: concurrent commits would
  have two authorities.
- Route loader as the sole parameterized fetcher: it is bound to the active URL;
  adjacent prefetch must operate independently of browser navigation.

## Verification

Core unit/type tests cover direct index opening, both edge completion orders,
overlap, independent contexts, failures/retry, stale generations, shared request
leases and demand connection leases. Browser tests cover actual scroll geometry
and route history. Admin MSW stories cover remote log navigation, errors and
continuation through empty pages. `tools/check-pagination-bundles.mjs` checks the
built production ESM with consumer fixtures; existing size limits remain gates.

The loaded interval accumulates until reset/nonresident seek. Page eviction and
cross-visit route caching require separate policies. Cursor expiry, stable sort
ties and snapshot consistency belong to the provider contract.

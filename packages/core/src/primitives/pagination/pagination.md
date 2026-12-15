# Pagination

Navigation is useful with a plain array, an async query or a virtual viewport.
Neither factory starts a request or owns a collection. Both expose page size,
Previous and Next actions with reactive disabled flags, and reset.

- `reatomIndexPagination({ index, total, pageSize, windowSize })` stores a
  one-based index. It derives a zero-based offset, page count and a bounded
  window of button numbers. Local tables can derive the total from their rows
  and feed offset and page size to `reatomListView`.
- `reatomCursorPagination({ cursor, pageSize, key })` stores the current token
  and the adjacent steps. Supplying only an after token preserves local back
  history. An explicit before token takes precedence. Changing page size starts
  a fresh history.
- `reatomListVirtual(data, { itemSize, paging })` can turn replacement pages on
  scroll. A page turn waits for a new source before aligning the viewport.
  Only explicit scrolling initiates navigation. Use buttons for short pages.

## Accumulating a range

`reatomLinkedList(...).extend(withPagination(model, source, key))` is optional.
It keeps a resident interval and an entity index for applications such as
Admin's remote timeline. The adapter runs a promise source directly or keeps
a supplied async computed connected for the duration of a request. Its
before/after boundaries belong to the whole interval. Prefetch at either
end leaves the selected page alone.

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

`reatomListVirtual` uses cursor-based incremental windowing (no `Float64Array`
prefix-sum table) with built-in identity and pixel scroll anchoring, plus
explicit `scrollToItem`, `captureAnchor`, and `restoreAnchor` methods. Both
`reatomListView` and `reatomListVirtual` preserve their linked-list cursor across tail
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
overlap, independent contexts, failures/retry, stale responses, shared request
leases and demand connection leases. Browser tests cover actual scroll geometry
and route history. Admin MSW stories cover remote log navigation, errors and
continuation through empty pages. `tools/check-pagination-bundles.mjs` checks the
built production ESM with consumer fixtures; existing size limits remain gates.

The loaded interval accumulates until reset/nonresident seek. Page eviction and
cross-visit route caching require separate policies. Cursor expiry, stable sort
ties and snapshot consistency belong to the provider contract.

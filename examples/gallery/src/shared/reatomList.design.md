# Derived gallery lists

The gallery renders image rows, filmstrip entries, discovered EXIF filters and
visible EXIF columns from computed arrays. The arrays contain unique values.
Their order changes while existing items should keep their mounted elements.

Virtualized image rows use `reatomVirtual.reatomMap()` directly. For the other
three lists, `reatomList` translates array changes into linked-list inserts,
removals and moves. Its source is read inside an effect, its structural writes run in a
named action and its watcher stops when the list disconnects. Components use
the regular `.reatomMap()` API.

## Alternatives considered

- Reactive array JSX recreates surviving rows and loses their DOM identity.
- `reatomView` accepts arrays but provides an array window without a linked-list
  mapping API. Virtual scrolling adds geometry these consumers do not need.
- A new core collection API would expand the task into a library feature.
- Reusing the existing gallery synchronizer keeps the adaptation local and
  leaves rendering and structural changes to Reatom primitives.

The adapter retains wrappers only for present values. Removal deletes a wrapper,
so returning values get fresh mapped elements after the previous DOM lifetime
has ended. The map belongs to each component-created list instance.

The browser regressions in `Lightbox.stories.tsx` and
`ProgressiveImages.stories.tsx` check retained button, filter, header and cell
identity, focus retention, and column removal followed by reintroduction.

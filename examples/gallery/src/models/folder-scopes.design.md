# Gallery model lifetimes

## Cached scan

The gallery route loader caches five entries for up to five minutes. Its
synchronous prefix reads the location, root generation and recursion setting.
Cache hits also run that prefix, so file IO and model creation start only after
the first wrapped await. A new root gets a fresh generation even when its files
have the same names.

A scan owns one entry per visited directory. Paths are local to that scan.
The scanner appends files within a directory and reuses its file array when
only a child changes. The owner appends handles for the new tail and keeps
the previous sorted projection while the file array stays unchanged.
Reopening a root starts a new scan, even for an identical path. The sidebar
can discover subdirectories without creating any image handles.

A completed recursive scan can serve descendant routes. A shallow view omits
the children of its branch. When opening a parent, the scanner reuses complete
child scans, lists the remaining directories, and drops missing branches.
Parent scopes delegate file ownership to those children. Active, incoming and
cached routes keep their owners alive transitively. The cache change hook
cancels the expiry timer of each removed entry, including length evictions.
An expired active scan stays alive until navigation leaves it.

## Active branch

`galleryView` is a computed factory keyed by the active scan and selected
branch. Each branch starts with its own preview range. The nested collection
reads the latest scan batch and sorted arrays. The nested filter reads the
search and filter inputs once per projection. Neither operation resets the
viewport. A branch switch stops the old background loader and cancels work
that still belongs to it.

The virtual grid and scrubber need indexed access. Each image handle carries
its last slot in the active array. `visibleImages.position(image)` checks the
object at that slot before returning it, so a filtered or replaced handle
cannot select a different image. Only the active projection writes the slot.

### Selection

File order during discovery assigns each handle to a group of up to 256
images within one directory. A group owns a `reatomSet` of selected handles.
Sorting preserves membership. A directory can be reused by its parent scan
without sharing a selection group with a sibling. The active branch always
contains complete groups, even when a search hides most members.

`selectImage(image)` toggles membership. A mounted control reads
`image.selected()`. Select all adds visible handles once per group. Clear
empties the groups in the current branch, including hidden selections.
The toolbar sums group sizes. With a partial selection and an active filter,
it checks the cached selected handles against the visible slots. Commands
that need the actual photos get them in display order. A count alone can
skip indexing entirely for an empty or complete selection.

One foreground subscription covers the viewport, current photo and preload
neighbor. Its effect reads the underlying projection to avoid subscribing to
its own connection hook. A shared handle keeps its demand across route changes.

## Media and viewer

Favorites, EXIF keys and media are lazy. Sorting by file metadata and
filtering by size share a scan's lightweight file information reader. The
area reader parses preview metadata. Both group concurrent requests in
batches of up to 32. A slow batch publishes ready keys at most once per
16 ms while waiting. Filters can show partial results. The sort waits for
all requested keys in the directory before moving rows. Deactivation aborts
pending work, and completed batches remain available on a return visit.

When an image leaves the working set, the scan can keep its
thumbnail in a byte-limited cache and release its media queries. Reopening
the file transfers the preview back to the same handle. Scope deactivation
cancels unfinished producers while retaining completed file and thumbnail data.

`image.media.viewer()` creates display queries only for viewing, preloading or
export. Disconnecting or deactivating the viewer aborts the requested queries,
revokes object URLs and releases decoded images and canvases. The lightbox
session owns zoom, pan, controls and playback. Navigation keeps that session
open and replaces the photo-specific display target and copy operation.
Closing the lightbox ends the session even when the same file reopens before
the next render.

## Regression coverage

The route tests cover shared branches, progressive scans, aborted work,
separate contexts, expiry and eviction. Preview and image tests check
priority changes, late results, reconnection, and thumbnail reuse. Lightbox
stories exercise native image decoding, zoom, navigation and filmstrip focus.

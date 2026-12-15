# `reatomListVirtual` design log

Started 2026-10-15 from a review of `reatomListView` and the admin `reatomGantt` against [On Rendering Diffs](https://pierre.computer/writing/on-rendering-diffs). Implemented: cursor-based incremental `reatomListVirtual` in core (with built-in identity and pixel scroll anchoring, `scrollToItem`, `captureAnchor`, and `restoreAnchor`), `reatomGantt` and the admin `GanttChart` migrated to it, and a linked-list cursor in `reatomListView` preserved across both tail appends and head prepends.

## Problem

Virtualization was split between two places that both did the wrong half:

- `reatomGantt` owned `firstRow`, `rowsPerScreen`, and a row-count `padding`. These were scroll state expressed in rows.
- `GanttChart.tsx` owned the rest: a `ResizeObserver` for `rowsPerScreen`, a scroll listener for `firstRow`, an rAF loop that aligned `scrollTop` back to `firstRow`, a follow-live effect, pixel spacers, and a 40-line linked list that mirrored the window so `@reatom/jsx` would move row elements instead of recreating them.

None of that was Gantt-specific, and the next virtualized list (the chat example, an activity log) would copy it.

## Constraints

1. `reatomGantt` is built on `reatomListView` (PR 1249 note): list, then view, then Gantt.
2. The middle layer holds the main complexity of virtualized rendering and will be published for other Reatom users.

## Layers

```mermaid
flowchart LR
  source["Row source: array atom or reatomLinkedList"]
  view["reatomListView: index window"]
  virtual["reatomListVirtual: scroll geometry drives the window"]
  gantt["reatomGantt: rows, tree, time axis, selection"]
  chart["GanttChart: markup only"]
  source --> view
  view --> virtual
  virtual --> gantt
  gantt --> chart
```

`reatomListVirtual` returns the view itself, extended. Everything that reads a view (`virtual()`, `virtual.items`) keeps working, and the scroll API is added on top.

## What the article contributed

| Article technique                                        | Where it landed                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Native scroll, inverse sticky to avoid blanking          | `stickyInset`: the `top`/`bottom` of a sticky wrapper, `min(0, viewport - rendered)`. A browser test checks that the rendered block covers the viewport right after a 10 000 px jump, before the window updates.                                                                                                                                                                                                                                                    |
| Cheap first-pass estimates                               | `itemSize` as a number or numeric atom (O(1) arithmetic, no array) or a per-item function (pure estimates cached per item identity)                                                                                                                                                                                                                                                                                                                                 |
| Measured deltas                                          | `measure(item, size)`, keyed by item identity (`WeakMap` for objects/functions, `Map` for primitives) so the size survives filtering and reordering. Measuring an item at its estimate keeps the O(1) path. Pending measure deltas apply incrementally without rescanning the list.                                                                                                                                                                                 |
| Cursor-based incremental windowing (zero `Float64Array`) | Instead of allocating a `Float64Array` prefix-sum table, `reatomListVirtual` tracks a window cursor (`headNode`, `headIndex`, `beforeSize`, `windowSize`, `totalSize`). Incremental updates handle tail appends, head prepends, and `measure` deltas in place, and scroll movement walks from the nearest of `head`, `tail`, or the tracked cursor. `reatomListView` likewise preserves its linked-list cursor across both tail appends and head prepends.                  |
| Model-owned scroll anchoring, `overflow-anchor: none`    | Built-in identity and pixel scroll anchoring tracks the first visible item (excluding overscan) and its fractional offset, adjusting `scrollOffset` across prepends, insertions/removals above the viewport, reorderings, and `measure` changes while scrolled past `0` (active `stickToEnd` takes priority). `captureAnchor()`, `restoreAnchor(anchor)`, and `scrollToItem(item, align?)` expose explicit navigation. `bindScroller` sets `overflow-anchor: none`. |
| Element pooling to avoid churn                           | `reatomListMap(virtual, render)` keeps a rendered node per item while it stays in the window; `@reatom/jsx` moves those nodes. A shell pool across different items is a follow-up.                                                                                                                                                                                                                                                                                               |
| Shared options instead of per-item copies                | Already the pattern: rows read `gantt.bar(row)` and `gantt.depth(row)` from shared atoms.                                                                                                                                                                                                                                                                                                                                                                           |

Not applicable here: string detaching, worker highlighting, horizontal virtualization.

## Decisions and rejected options

- **Pixel units, not rows.** The DOM reports pixels, and variable sizes need them. The Gantt default `itemSize: 1` keeps row units for headless tests.
- **`scrollOffset` is a read-only computed, `scrollTo` writes.** Rejected: an atom with `withComputed` clamping, because `withComputed` does not run on every `set` (checked in a throwaway test: `set(Infinity)` stored `Infinity`). Rejected: a computed with a custom `set`, because computeds already have `set`. `scrollTo` mirrors `element.scrollTo`.
- **Clamped like `scrollTop`.** A shrink keeps the clamped offset, and turning `stickToEnd` off keeps the pinned position. The previous computed state remembers the effective offset until a new `scrollTo` request.
- **`stickToEnd` accepts an external atom.** Admin passes `followLive`, which other screens also toggle. A `scrollToIndex` before the end and a user scroll up through `bindScroller` set it to `false`, which replaces the follow and unfollow effects in `GanttChart`.
- **`overscan` counts items.** Same mental model as other virtualizers. A size-based overscan for very uneven items is a possible follow-up.
- **`bindScroller`, not `bind`.** Atoms are functions, so `bind` collides with `Function.prototype.bind`, and `extend` refuses it.
- **Writes to `scrollTop` wait for the next frame,** so spacers rendered in the same update already have their height; otherwise the browser clamps the write and the next scroll event would turn off `stickToEnd`. Writes are skipped when the model only echoes the last reported DOM offset, so momentum scrolling is never pulled back.
- **Gantt API.** `firstRow`, `rowsPerScreen`, `padding`, and `view` are replaced by `gantt.virtual`. `scrollToTime` now clamps to the last full screen instead of leaving one row at the top, and `scrollToRow` delegates directly to `virtual.scrollToItem(node, 'nearest')`.

## Verification

- Core unit tests `reatomListVirtual.test.ts`, type tests `reatomListVirtual.test-d.ts`, and `reatomListView.test.ts` (including tail-append and head-prepend cursor preservation).
- Core browser tests `reatomListVirtual.test.browser.ts` (Chromium via Playwright): viewport and scroll binding, programmatic scroll position, `stickToEnd` following appends and turning off on a user scroll, built-in anchoring, and the inverse sticky invariant.
- Admin unit tests and the XO Gantt and OTLP Storybook stories. "Scroll keeps rows mounted" now scrolls past the overscan before expecting the first row to unmount.

## Follow-ups

- A `measureElement(item)` ref helper with one shared `ResizeObserver`, so variable-size lists need no observer code.
- A horizontal axis for `bindScroller`.

## Responsive grids and resize anchoring, 2026-12-13

The gallery used a derived array containing only the first image of each row.
With five columns, image 200 starts a row. With three, the row starts at 198.
The old anchor disappeared from the derived array, so the fallback kept the old
row index and displayed a different part of the folder. Rebuilding the array
also cost a pass over every row on each change in column count.

`reatomListVirtual(images, { columns, itemSize: pitch, overscan: 4 })` accepts a
positive integer or numeric atom for `columns`. The source, window offset and
navigation indices refer to individual items. Pitch includes the row gap and
overscan counts whole rows. The uniform path rounds the item count up to include
a partial final row. It retains the original item's index within the first
visible row through repeated reflows. Per-item measurements cannot define a
uniform row pitch, so multiple columns require a uniform size.

The gallery measures CSS tracks, captions, padding and the sticky table header.
It sets `viewportSize` and calls `bindScroller(element, { observeViewport: false })`.
The existing Gantt and causal timeline bindings keep automatic observation.
Browser scroll anchoring cannot identify an item after its node leaves the
window. Restoring a pixel percentage loses identity after a reorder, and
manually restoring row starts drifts on successive changes in column count.

Chromium's native clamp to a shorter scroll range used to override the pending
anchor write. The binding ignores that clamp while a correction is pending.
Row and column resize corrections run after synchronous spacer updates and
before paint, with the animation frame still available for delayed layout.
The core grid tests cover array and linked-list identity, navigation and
partial rows. The gallery's Virtual Scrolling story checks the same image
within two pixels on successive frames across an auto-fill breakpoint.

# The Object Is Its Own Handle: Three Ways to Model 8,000 Photos

Every frontend codebase has a version of this click handler:

```ts
// You already hold `image`. Why turn it into an index so another function can look it up again?
onClick={() => selectLightboxIndex(visibleIndexMap().get(image))}
```

We do this out of habit. We pass numeric indices, string IDs, and lookup maps across components, actions, and worker queues — even when the caller already holds the exact object it wants to operate on.

In a small list, that habit is invisible. In a local photo gallery with **8,000 photos** in a single folder, a virtual grid, a filmstrip, live search, multi-selection, and concurrent image decode queues, it quietly dominates both your architecture and your runtime profile.

To see what happens when you break the habit — and where breaking it goes wrong — we refactored the same Reatom gallery (4,901 lines of production model code) from a shared base commit (`75e024d4`) in two independent directions, then merged what survived into a third:

1. **`Refactor` — Classic performance engineering.** Keep familiar index maps and lookup structures, but optimize the hot paths: lazy atoms, incremental folder scanning, cached selection, and batched metadata queries.
2. **`Refactor+OaH` — Object-as-Handle (OaH).** Treat every domain object as its own handle, identity, and lifecycle owner. Pass `GalleryImage` directly, stamp its active position on a `Symbol` property, reconcile lists by object identity with `reatomListView`, and let queue jobs double as their own abort listeners.
3. **`Combined` (1 + 2) — Synthesis.** Take OaH's handles, list reconciliation, lifecycle cleanup, and lean queues, pair them with `Refactor`'s batching and incremental scans, and push OaH one step further: represent selection as small `Set<GalleryImage>` handle groups instead of per-photo booleans.

The headline results surprised us:

- **21% less CPU from OaH alone** in a controlled A/B test (winning **18 / 18** paired runs) simply by storing each photo's visible position on the photo object instead of maintaining a separate `Map`.
- **89% less connected model heap** in `Combined` (**1.40 MiB** vs. **12.91 MiB** in `Refactor` and **13.06 MiB** in `Refactor+OaH`), because treating photos as handles let us delete 8,000 per-photo selection atoms altogether.
- **81% less filmstrip CPU** on disjoint jumps — though as we'll show, only **11%** came from swapping row wrappers for photo nodes; the rest came from the identity-based list adapter that OaH made possible.
- **Two real scaling cliffs in naive OaH** — a **22 MiB** metadata blowup and a **111 ms** search regression — that only disappeared when we combined OaH with batching and visibility-independent grouping.

This article walks through all three designs, how they relate, where OaH genuinely earns its keep, and where it hits hard limits.

---

## How the three designs relate

`Refactor` and `Refactor+OaH` were not "before and after" — they were competing answers to the same bottlenecks. `Combined` emerged when we measured both side by side and kept only the parts that won on either simplicity or runtime cost.

```mermaid
flowchart LR
  Base["Base gallery<br/>4,901 model lines"]

  Base --> R1["1. Refactor (4,549 lines)<br/>+ Batched metadata (32/query)<br/>+ Incremental scans & sort reuse<br/>+ Visibility-independent selection<br/>- Separate visibleIndexMap<br/>- Custom list sync + wrapper rows<br/>- Priority/URL cleanup leaks"]

  Base --> R2["2. Refactor+OaH (4,374 lines)<br/>+ Photo object as handle & Symbol slot<br/>+ Native reatomListView (11 lines)<br/>+ Computed lightbox lifecycle cleanup<br/>+ Job-as-listener decode queue<br/>- Per-file metadata queries (22 MiB)<br/>- Selection tied to visibility (111 ms)"]

  R1 --> R3["3. Combined (4,465 lines)<br/>• OaH handles, Symbol slot & reatomListView<br/>• Grouped Set&lt;GalleryImage&gt; selection (1.40 MiB)<br/>• Batched metadata + 16 ms partial flush<br/>• Lean decode & RAW worker job handles"]
  R2 --> R3
```

| Metric (8,000-photo folder unless noted)              |           `Refactor` |   `Refactor+OaH` |   `Combined` |
| ----------------------------------------------------- | -------------------: | ---------------: | -----------: |
| Production model lines (base: 4,901)                  |         4,549 (−352) | **4,374 (−527)** | 4,465 (−436) |
| Model heap before subscriptions · MiB                 |                 1.44 |             8.97 |     **1.35** |
| Model heap with visible & selected counts · MiB       |                12.91 |            13.06 |     **1.40** |
| Build folder only · CPU ms                            |             **8.53** |            15.04 |         9.61 |
| Build + connect counts · CPU ms                       |                25.67 |            27.88 |    **10.52** |
| 40 search edits, 0 selected · CPU ms                  |                21.17 |            17.98 |    **13.48** |
| 40 search edits, 8,000 selected · CPU ms              |                28.60 |           111.57 |    **13.14** |
| Select all 8,000 · CPU ms                             |                23.62 |            19.94 |     **2.30** |
| 125 incremental scan updates (64 files each) · CPU ms |               499.64 |           478.42 |   **170.16** |
| Sort 1,024 files by size · extra MiB / CPU ms         | **1.22** / **18.59** |    22.34 / 90.79 | 1.23 / 19.74 |
| 8,000 waiting thumbnails · MiB                        |                13.75 |         **5.51** |     **5.51** |
| Filmstrip: 1,000 disjoint jumps · CPU ms              |                87.48 |            17.30 |    **16.57** |

Every design still wins somewhere: `Refactor` has the fastest cold folder build and the cheapest single-item clear; `Refactor+OaH` has the smallest codebase; `Combined` dominates the workloads people repeat throughout a browsing session.

---

## 1. What should a click carry?

Follow a single interaction across all three designs: you click a photo in the lightbox filmstrip, reverse the sort order, then type into the search box.

Notice what changes and what doesn't. The photo's **position** changes. Its **visibility** may change. Its **identity** does not.

### In `Refactor`: objects masquerading as indices

`Refactor` maintained a `Map<GalleryImageModel, number>` (`visibleIndexMap`) for every visible photo. Clicking a filmstrip thumbnail looked up the photo's index and handed that number to the viewer, which indexed back into the array to retrieve the photo it already had.

That pattern also forced a 39-line custom linked-list synchronizer (`reatomList`) that wrapped every visible item in a row node and reconciled wrapper objects whenever the filmstrip moved. It worked — and having a separate map per view makes multiple simultaneous sort orders trivial — but every search edit paid to rebuild a parallel index.

### In `Refactor+OaH` and `Combined`: the object _is_ the handle

With Object-as-Handle, the filmstrip simply passes the reference it already holds:

```ts
onClick={() => selectLightboxImage(imageNode)}
```

Virtual scrolling and keyboard navigation still need indexed access (`images[index + direction]`), so each `GalleryImage` carries a single hidden `Symbol` property for its last visible slot. Reading a position checks that the slot still belongs to this photo in the active projection:

```ts
export const visibleSlot = Symbol('gallery.slot')

const rows = computed(() => {
  const images = readVisible()
  for (let i = 0; i < images.length; i++) images[i]![visibleSlot] = i
  return images
}, 'gallery.rows')

function positionIn(images: GalleryImageModel[], image: GalleryImageModel) {
  const index = image[visibleSlot]
  return images[index] === image ? index : undefined
}
```

No `Map` allocation. No hashing. No stale-index bug when a filter hides the photo, because `images[index] === image` rejects any slot now occupied by another image.

And once items are stable handles, the 39-line custom list synchronizer collapses into an 11-line adapter over Reatom's built-in `reatomListView`:

```ts
const all = {
  offset: atom(0, 'gallery.list.offset'),
  limit: atom(Infinity, 'gallery.list.limit'),
}

export const reatomList = <T>(items: Computed<readonly T[]>, name: string) =>
  reatomListView(items, all, name)
```

When an 11-photo filmstrip shifts by one, `reatomListMap` reconciles by object identity: the 10 overlapping thumbnails stay untouched, no wrapper objects are allocated, and the synchronization loop disappears.

### Resource ownership comes along for the ride

OaH also clarified who owns preview demand and display URLs. In `Refactor`, explicit state resets left edge cases behind: after opening the lightbox, navigating once, and closing it with a single visible thumbnail, **4 thumbnails remained stuck at high priority**, and disconnecting a viewer left its blob URL alive until deactivation or disposal.

In `Refactor+OaH` and `Combined`, one viewport connection hook derives foreground demand directly from the visible slice, the active `lightboxImage()`, and `lightboxPreloadTarget()`. Closing the lightbox immediately returns high-priority demand to **1**, and disconnecting a viewer revokes its display URL on the spot.

---

## 2. Isolating OaH's actual impact (the honest benchmark)

Full-system benchmarks mix many changes together. If you want to recommend Object-as-Handle to other engineers honestly, you have to isolate what the handle itself saves from what came from other refactors.

We ran two controlled 18-round A/B experiments on otherwise identical `Combined` code.

### Experiment A: `Symbol` slot on the photo vs. separate `Map`

Both variants waited lazily until something requested a position, and both visited every visible photo when the order changed. The _only_ difference was where the index lived: `image[visibleSlot] = i` vs. `map.set(image, i)`.

| Workload (8,000 photos, 18 paired rounds)         | Separate `Map` | Photo `Symbol` slot |   Slot wins |  Difference |
| ------------------------------------------------- | -------------: | ------------------: | ----------: | ----------: |
| **40 search edits, 10 selected + row lookups**    |       20.66 ms |        **16.29 ms** | **18 / 18** |  **−21.2%** |
| **40 search edits, 1,000 selected (counts only)** |       19.46 ms |        **15.65 ms** | **18 / 18** |  **−19.6%** |
| Control: 40 edits, 0 selected (counts only)       |       13.31 ms |            13.45 ms |      6 / 18 | ~0% (noise) |
| Control: 96,000 lookups in a fixed order          |       16.09 ms |            15.51 ms |     16 / 18 |       −3.6% |

The two control cases tell you _why_ the slot wins:

- **When nothing needs positions** (0 selected, counts only), neither version builds an index — so they tie.
- **When the order never changes** (96,000 static lookups), both have a warm index — the difference is tiny.
- **When the order keeps changing** (live search, filtering, sorting), stamping an integer onto an existing property beats hashing and inserting 8,000 object keys into a `Map` every time — cutting CPU by **20–21%** in every single run, while also retaining slightly less memory once indexed (**1.44 MiB** vs. **1.59 MiB**, with only **0.06 MiB** upfront for the slot property).

> **The honest caveat:** An intrusive `Symbol` slot belongs to _one_ active ordering. If your app renders two simultaneous grids over the same photo objects in _different_ sort orders, you need separate position maps (or one slot per named view). OaH is a sharp tool, not a universal law.

### Experiment B: Decomposing the filmstrip's 81% win

In the three-way comparison, `Combined` cut disjoint filmstrip jumps from 87.48 ms to 16.57 ms (**−81%**). Was that OaH? Only partly.

We kept the old linked-list synchronization loop and swapped _only_ wrapper rows for direct photo nodes, then compared both against `reatomListView`:

| Filmstrip workload (18 paired rounds) | Old loop + wrapper rows | Old loop + photo nodes |    `reatomListView` |
| ------------------------------------- | ----------------------: | ---------------------: | ------------------: |
| 1,000 adjacent moves                  |                36.30 ms |               36.05 ms |        **13.82 ms** |
| 1,000 disjoint jumps                  |                87.03 ms |        77.08 ms (−11%) | **16.48 ms (−81%)** |
| 20 reversals of 512 rows              |                41.31 ms |               41.79 ms |         **6.44 ms** |

Direct photo nodes alone saved **11%** on disjoint jumps by avoiding wrapper allocations. The remaining **70 percentage points** came from `reatomListView`'s reconciliation algorithm — which is enabled _because_ items carry stable identity instead of transient wrappers. That's often how OaH pays off in practice: a modest direct win plus the ability to delete an entire layer of adapter code.

---

## 3. The 89% memory cliff: why lazy per-item atoms weren't enough

This was the single biggest surprise of the entire project.

In `Refactor`, building 8,000 image models took only **1.44 MiB** because each photo's `selected` boolean atom was created lazily. That looked like a victory — until the toolbar mounted and subscribed to `visibleImages().length` and `selectedCount()`.

The moment `selectedCount()` read selection across the folder, every single image instantiated its lazy boolean atom, and retained model heap jumped **9×** — from **1.44 MiB to 12.91 MiB**. `Refactor+OaH` created those booleans eagerly and landed in almost the exact same place (**13.06 MiB**).

| Retained model heap · MiB                      | `Refactor` | `Refactor+OaH` |      `Combined` |
| ---------------------------------------------- | ---------: | -------------: | --------------: |
| Before subscriptions                           |       1.44 |           8.97 |        **1.35** |
| **With visible & selected counts connected**   |      12.91 |          13.06 | **1.40 (−89%)** |
| + 128 mounted thumbnail pipelines (pre-decode) |     +13.09 |         +11.89 |          +11.89 |

_(Note the last row for perspective: the 89% saving is on the connected JS model. Mounting 128 thumbnail pipelines still adds 11.89 MiB before decoding starts.)_

### The fix: selection as sets of handles

Once every photo is already a stable handle, why does a photo need its own reactive `selected` atom at all?

This also highlights the difference between **Atomization** and **Object-as-Handle**. Atomization lives _inside_ an entity: it turns mutable fields into atoms so edits preserve the object's reference. Object-as-Handle lives _outside_ the entity: it is the container/API contract that passes and indexes by that reference instead of an index or ID. They pair naturally on editable models, but OaH does **not** require per-item atoms — in fact, skipping per-item atoms while keeping photos as handles is what produced the 89% memory drop here.

In `Combined`, photos in a directory are partitioned into groups of up to **256 handles**, each sharing a single `reatomSet<GalleryImage>()`. An 8,000-photo folder needs just **32 sets** instead of **8,000 atoms**:

```ts
// On GalleryImage — no per-photo boolean atom
selected() {
  return this.selection().has(this)
}

// Toggling touches one set of at most 256 handles
export const selectImage = action((model: GalleryImageModel) => {
  model.selection.toggle(model)
}, 'selectImage')
```

- The toolbar sums `group().size` across 32 sets — **0 per-photo atoms created**, even after scrolling through all 8,000 photos.
- A mounted checkbox reads `image.selected()`, subscribing only to its own 256-item group.
- `Select All` writes each affected set once (**2.30 ms** and **+0.18 MiB**, compared to 19.94–23.62 ms and +1.51–1.96 MiB in the first two designs).

### Fixing `Refactor+OaH`'s search-with-selection cliff

`Refactor+OaH` also had a painful scaling bug: its selection groups depended on `visibleImages()`. As selected photos spread across the folder, every keystroke in the search bar forced more groups to recount. With all 8,000 photos selected, 40 search edits ballooned to **111.57 ms**.

`Combined` keeps selection membership completely independent of visibility and gives `selectedCount` three fast paths:

```ts
export const selectedCount = computed(() => {
  const count = totalSelected()
  if (!count || visibleImages() === currentImages()) return count
  if (count === currentImages().length) return visibleImages().length
  return visibleSelection().length
}, 'selectedCount')
```

1. **Nothing selected (`count === 0`)** → return `0` immediately, no index needed.
2. **Everything selected (`count === currentImages().length`)** → return `visibleImages().length` immediately.
3. **Partial selection** → check only the cached selected handles against `positionIn(rows(), item) !== undefined`.

| 40 search edits · CPU ms        | `Refactor` | `Refactor+OaH` | `Combined` |
| ------------------------------- | ---------: | -------------: | ---------: |
| 0 selected                      |      21.17 |          17.98 |  **13.48** |
| 10 selected                     |      22.05 |          30.20 |  **15.52** |
| 100 selected                    |      21.98 |          43.85 |  **15.39** |
| 1,000 selected                  |      23.18 |          65.22 |  **16.23** |
| **8,000 selected (Select All)** |      28.60 |     **111.57** |  **13.14** |

Hidden photos remain selected when filtered out, and `clearSelection()` clears every active group directly. The only minor tradeoff: repeatedly selecting _one_ photo and clearing it 40 times is slightly faster in `Refactor` (**1.19 ms** vs. **2.43 ms** in `Combined`, **29.33 ms** in `Refactor+OaH`) because `Combined` loops over the 32 group atoms to find non-empty sets. And each group must stay scoped to a single directory so clearing a subfolder never touches its siblings.

---

## 4. One slow file, 63 ready photos: keeping batching without hiding results

When a user sorts or filters 1,024 photos by file size or dimensions, the gallery has to read file metadata asynchronously. Here, naive OaH hit its second major scaling cliff:

| File metadata (1,024 files)         |                  `Refactor` |        `Refactor+OaH` |          `Combined` |
| ----------------------------------- | --------------------------: | --------------------: | ------------------: |
| Sort by size · CPU ms / extra MiB   | **18.59 ms** / **1.22 MiB** |  90.79 ms / 22.34 MiB | 19.74 ms / 1.23 MiB |
| Filter by size · CPU ms / extra MiB | **19.73 ms** / **1.25 MiB** | 114.70 ms / 22.27 MiB | 20.49 ms / 1.26 MiB |
| Ready out of 64 when 1 file stalls  |                          32 |                **63** |              **63** |

Giving every file its own reactive async query (`Refactor+OaH`) worked great for responsiveness — when 1 of 64 files stalled, the other 63 appeared immediately — but it burned **22.34 MiB** and **5–6× more CPU** across 1,024 files.

`Refactor` solved the memory problem by sharing one `computed` + `withAsyncData()` query across up to **32 files**. The catch: one slow file stalled its entire batch, hiding **31 ready neighbors** (only 32 of 64 appeared until the slow file resolved).

`Combined` kept the 32-file batch and added a 16 ms coalesced partial flush inside the batch query:

```ts
// Fast batches resolve and publish once.
// If one file stalls, ready neighbors still appear within 16 ms.
if (!signal.aborted) timer ??= setTimeout(wrap(publish), 16)
```

At the 60 ms checkpoint with one stalled file, `Combined` showed all **63 ready matches** in every run — matching `Refactor+OaH`'s UX while keeping `Refactor`'s **1.23–1.26 MiB** memory footprint. Sorting still waits for the final key so rows don't jump around mid-sort.

---

## 5. Beyond lists: where else handles quietly pay for themselves

Object-as-Handle is often associated with intrusive linked lists, but linked lists are only one case. The same principle — keeping the live reference instead of converting it to an ID, index, or callback token — spans three mechanisms: direct handles (`Set<T>`, `WeakMap<T, Meta>`, `select(item)`), intrusive `Symbol` slots (even on plain arrays), and self-contained capability/listener objects.

In the gallery, that showed up most clearly in cancellable async queues:

- **Thumbnail decode queue (`createDecodeQueue`):** Instead of allocating a job object _plus_ closure callbacks for every queued request, the `Job` instance implements the DOM `EventListener` interface (`handleEvent()`) and passes `this` directly to `signal.addEventListener('abort', this)`. Lease callbacks are only allocated when a job actually reaches a decoder, and a persistent `SetIterator` avoids re-scanning deleted FIFO slots.
  - Result: 8,000 waiting thumbnails dropped from **13.75 MiB** (`Refactor`) to **5.51 MiB** (`Refactor+OaH` & `Combined`, **−60%**), and enqueue-and-drain CPU dropped from **26.52 ms** to **14.68 ms** (**−45%**).
- **RAW preview worker pool (`rawPreviewScanPool`):** `Combined` keeps one `RawPreviewScanJob` handle from enqueue through worker dispatch, storing `job.worker` directly on the job instead of searching arrays and matching promise callbacks on abort.
  - Result: in a synthetic 8,000-job backlog stress test with half cancelled, cancellation + drain CPU fell from **24.26 ms** to **13.63 ms** (**−44%**) at a cost of **0.16 MiB**. _(At realistic queues of ~32 jobs, timings overlap — this is a backlog stress optimization, plus cleaner code.)_

Outside this gallery, the same pattern removes lookup plumbing in **forms** (passing `FieldAtom` instead of `'users.0.email'` paths), **trees** (`expanded = Set<Node>` and direct `parent` links instead of path strings), **transient UI** (returning a toast/modal handle with `.dismiss()` instead of generating IDs), and **DOM observers** (`WeakMap<Element, Model>` instead of `data-id` attributes).

---

## When to reach for Object-as-Handle (and when not to)

After measuring all three versions across 1,251 benchmark runs, here is the practical rule of thumb we actually use now:

**Use Object-as-Handle when:**

- **Callers already hold the item** (click handlers, drag-and-drop, filmstrip navigation, cancellation). Accept `image` or `job` directly — never force callers to convert it to an index or ID and look it up again.
- **One active ordering dominates** and changes frequently (live search, filter, sort). Stamping a `Symbol` slot on the item and verifying `items[index] === item` beats rebuilding a parallel `Map` by ~20% CPU.
- **Derived lists reconcile by identity.** Passing stable handles into `reatomListView` / `reatomListMap` deletes wrapper-row synchronization loops altogether.
- **Membership matters more than per-item reactive state.** Storing handles in bounded `Set` groups beats thousands of per-item boolean atoms by an order of magnitude in memory.
- **Pending async jobs need cancellation.** Let the job object own its abort listener (`handleEvent`) and active resource handle (`job.worker`).

**Do _not_ reach for naive OaH when:**

- **Crossing process or serialization boundaries.** URLs, `localStorage`, network payloads, and worker `postMessage` still need IDs or keys — resolve them to handles once at the boundary instead of threading IDs through the model.
- **Entities are immutable value objects recreated on every edit.** Cloning `{ ...item, title }` breaks identity; pair editable handle models with Atomization so field updates keep the same reference.
- **Multiple simultaneous views need different positions for the same objects.** A single intrusive `Symbol` slot belongs to one ordering; use separate `Map`/`WeakMap`s when two grids show different sorts side by side.
- **Every item would grow heavy per-item async machinery.** Keep reactive queries batched (like our 32-file metadata batches with 16 ms partial flushes) instead of attaching `withAsyncData()` to thousands of individual handles.
- **An aggregate computation would couple to a hot projection.** Keep selection membership independent of visibility so typing in a search box doesn't re-evaluate unrelated state.

---

## Methodology & verification

- **Environment:** Apple M4, Node `24.21.0`.
- **Main three-way comparison:** 15 rotated rounds × 21 workloads × 3 versions (**945** process runs), ensuring each version ran first equally often.
- **Controlled OaH experiments:** 18 paired rounds (**306** process runs) isolating `Symbol` slot vs. `Map` and wrapper rows vs. photo nodes vs. `reatomListView`.
- **Protocol:** Fresh Node process per sample after warm-up. All tables report **median** process CPU time and retained JS heap after forced GC. Inputs were simulated; disk I/O, native image decoding, GPU/native memory, and DOM painting were excluded.
- **Correctness:** All three versions passed TypeScript and their full suites from the same base commit (`75e024d4`):
  - `Refactor`: 315 unit/fixture tests + 80 Chromium stories (4,549 model lines)
  - `Refactor+OaH`: 323 unit/fixture tests + 80 Chromium stories (4,374 model lines)
  - `Combined` (shipped in `examples/gallery`): **331 unit/fixture tests + 80 Chromium stories = 411 passing tests**, production build green (4,465 model lines, **−436** vs. base).

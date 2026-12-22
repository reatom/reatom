# The cost of counting 8,000 photos

In a gallery of 8,000 photos, letting each photo carry its position cut CPU time by 21% across 40 search edits with row lookups. Counting selected photos led to a second, larger saving.

We built two versions of the same Reatom gallery from a common starting point. Refactor made repeated work cheaper. Refactor+OaH used the photo object itself as a handle. The third version, Combined, uses those objects as the contents of small selection sets.

| Retained model heap · MiB  | Refactor | Refactor+OaH | Combined |
| -------------------------- | -------: | -----------: | -------: |
| Before subscriptions       |     1.44 |         8.97 |     1.35 |
| With both counts connected |    12.91 |        13.06 |     1.40 |

Refactor built 8,000 image models in 1.44 MiB. Subscribing to the visible and selected counts brought the total to 12.91 MiB. Reading the selection count forced every image to create its own reactive boolean. The second version created those booleans earlier and reached almost the same total.

### How many sets does the toolbar need?

One directory of 8,000 photos needs 32 sets when each holds up to 256 image handles. The toolbar can add their sizes. A checkbox asks whether its own image is in its set. The combined gallery retained 1.40 MiB with both counts connected, about 89% less than either starting point.

| Opening one folder             | Refactor | Refactor+OaH | Combined |
| ------------------------------ | -------: | -----------: | -------: |
| Build only · CPU ms            |     8.53 |        15.04 |     9.61 |
| Build and connect · CPU ms     |    25.67 |        27.88 |    10.52 |
| Add 128 thumbnail models · MiB |    13.09 |        11.89 |    11.89 |

> The 89% heap saving comes from the complete design, including grouped selection. It covers the connected JavaScript model. Just 128 thumbnail pipelines added another 11.89 MiB before decoding.

## What should a click carry?

Click a photo in a filmstrip, change the sort order, then search for a different file. The photo keeps its identity. Its position and visibility can both change.

### 1. Refactor

Refactor kept a map from every visible photo to its position. The filmstrip looked up a position and passed it to the viewer, which retrieved the photo again. Rebuilding the map cost a full pass over the results. The payoff was predictable lookup and a natural place for each view to keep its own order.

Its strongest idea was separating work that changes at different times. Each group cached its selected photos independently of search. A scan appended only new image handles. A size filter shared its file metadata with a later sort.

### 2. Refactor+OaH

OaH means “object as handle.” The filmstrip already holds the photo. It can pass the same object to the viewer. A virtual grid still needs indexed access, so each photo carries its last visible slot. An identity check rejects a slot that another photo now occupies.

```ts
// The filmstrip passes its existing handle.
selectLightboxImage(image)

// A position lookup checks that the slot still belongs to the photo.
function positionIn(images: GalleryImageModel[], image: GalleryImageModel) {
  const index = image[visibleSlot]
  return images[index] === image ? index : undefined
}
```

The same idea simplified the filmstrip. Reatom’s `reatomListView` gives the mapper the actual items. When the strip moves by one, the ten overlapping entries in an eleven-photo view keep their identity. A separate synchronization loop disappears.

### 3. Combined (1 + 2)

Combined keeps the first design’s grouping strategy and fills each group with handles from the second. The group itself owns selection. A photo exposes a membership check, and `selectImage(image)` toggles it. The toolbar can skip sorting. Commands that need a list of photos receive it in display order.

> The slot belongs to one active ordering. Two simultaneous grids sharing the same objects in different orders would need separate position indexes.

## What did the handle save?

Finding a photo is easy when you already hold it. The expensive part was keeping a separate index up to date as search results changed.

We made a second copy of Combined and changed only how it tracked positions. One copy built a map from photo objects to their positions. The other stored a slot on each photo and verified it against the visible array. Both waited until something asked for a position. Both still visited each visible row when the order changed and a position was needed.

### 21% less CPU across 40 search edits

With ten photos selected, we read up to 96 row positions after each edit in a folder of 8,000. Median CPU fell from 20.66 to 16.29 ms. The photo slot used less CPU in all 18 paired rounds. With 1,000 selected, computing the counts alone required checking visibility. That case saved 20%.

| Position checks · CPU ms              | Separate map | Photo slot | Slot wins |
| ------------------------------------- | -----------: | ---------: | --------: |
| 40 edits, 10 selected + row lookups   |        20.66 |      16.29 |   18 / 18 |
| 40 edits, 1,000 selected, counts only |        19.46 |      15.65 |   18 / 18 |
| 40 edits, none selected, counts only  |        13.31 |      13.45 |    6 / 18 |
| 96,000 lookups in a fixed order       |        16.09 |      15.51 |   16 / 18 |

The control cases explain the result. With no selections and only counts requested, neither version needed an index. With a fixed order, both had a ready index. Reserving the slots cost about 0.06 MiB before the first lookup. Once indexed, the slot version retained 1.44 MiB against 1.59 MiB for the map.

### How much of the filmstrip gain was OaH?

We kept the original linked-list synchronization and used each photo as its own node. Then we measured the production list view, which also removes the synchronization loop. All three kept the overlapping rows in place during adjacent moves.

| Filmstrip · CPU ms       | Wrapper rows | Photo nodes | List view |
| ------------------------ | -----------: | ----------: | --------: |
| 1,000 adjacent moves     |        36.30 |       36.05 |     13.82 |
| 1,000 disjoint jumps     |        87.03 |       77.08 |     16.48 |
| 20 reversals of 512 rows |        41.31 |       41.79 |      6.44 |

> For disjoint jumps, using photo nodes with the old loop saved 11%. The complete list adapter saved 81%. The larger number includes a different reconciliation algorithm. Both tables use 18 rounds, separate from the three-version comparison.

## Why selecting everything can be cheap

The difficult case is a partial selection. When all photos are selected, the visible count already answers the toolbar’s question.

Total CPU milliseconds for 40 search edits. We repeated eight queries five times, checking both counts after each edit. Selections were distributed across a folder of 8,000 photos.

| Photos selected | Refactor | Refactor+OaH | Combined |
| --------------- | -------: | -----------: | -------: |
| 0               |    21.17 |        17.98 |    13.48 |
| 10              |    22.05 |        30.20 |    15.52 |
| 100             |    21.98 |        43.85 |    15.39 |
| 1,000           |    23.18 |        65.22 |    16.23 |
| 8,000           |    28.60 |       111.57 |    13.14 |

With all photos selected, CPU for 40 edits was 28.60 ms in Refactor, 111.57 ms in Refactor+OaH and 13.14 ms in Combined. Refactor+OaH counted selection in groups. A group with a selected photo depended on the visible order. As selected photos spread through the folder, more groups had to recount after each edit. Refactor cached the selected objects, so the cost grew more slowly.

Combined takes three paths. An empty selection returns zero. A complete selection returns the visible length. For a partial selection, the filter checks cached handles against their current slots. Hidden photos stay selected, and Clear empties every group in the active branch.

| Selection and scanning · CPU ms | Refactor | Refactor+OaH | Combined |
| ------------------------------- | -------: | -----------: | -------: |
| Select all 8,000                |    23.62 |        19.94 |     2.30 |
| Deselect 100 individually       |     6.14 |         6.08 |     4.11 |
| 200 toggles with 96 controls    |     7.66 |         8.11 |     4.79 |
| Select one and clear, 40 times  |     1.19 |        29.33 |     2.43 |
| 125 scan updates of 64 files    |   499.64 |       478.42 |   170.16 |
| Reverse name order 20 times     |   123.60 |       131.68 |    57.97 |

Select all writes each affected set once. It retained another 0.18 MiB, compared with 1.96 MiB and 1.51 MiB in the first two designs. Refactor kept an advantage when repeatedly clearing a single selection. Combined checks the active groups even when only one has a member.

> The three-way test uses each gallery’s own count source. Refactor reads the size of its index map. The others read the array length. The position experiment on the previous page holds this difference constant.

## One slow file, 63 ready photos

All three galleries opened the same 1,024 files in the size test. The large difference in retained memory came from how they tracked the results.

| File metadata                    | Refactor | Refactor+OaH | Combined |
| -------------------------------- | -------: | -----------: | -------: |
| Sort by size · CPU ms            |    18.59 |        90.79 |    19.74 |
| Sort by size · extra MiB         |     1.22 |        22.34 |     1.23 |
| Filter by size · CPU ms          |    19.73 |       114.70 |    20.49 |
| Filter by size · extra MiB       |     1.25 |        22.27 |     1.26 |
| Ready out of 64 with one delayed |       32 |           63 |       63 |

Refactor shared one reactive query across up to 32 files. Refactor+OaH used one query per file. The smaller number of queries saved memory, but it created a visibility problem. Holding one read open hid its 31 ready neighbors as well.

Combined keeps the batch. If a read stalls, the batch publishes the completed keys at most once per 16 ms. At the 60 ms checkpoint it showed all 63 available matches in every run. The sort waits for the remaining key so rows keep their order while values arrive.

### Where a handle pays for itself

A thumbnail job in the second and third designs doubles as its abort listener. A live queue iterator can advance past each request once. In the RAW preview pool, Combined also keeps one job from enqueue to dispatch. Its worker reference supports cancellation. A request ID still guards against late messages from the worker.

| Queues and mapped lists            | Refactor | Refactor+OaH | Combined |
| ---------------------------------- | -------: | -----------: | -------: |
| 8,000 waiting thumbnails · MiB     |    13.75 |         5.51 |     5.51 |
| Enqueue and drain · CPU ms         |    26.52 |        14.88 |    14.68 |
| 1,000 adjacent moves · CPU ms      |    35.79 |        14.32 |    14.41 |
| 1,000 disjoint jumps · CPU ms      |    87.48 |        17.30 |    16.57 |
| Cancel half and drain RAW · CPU ms |    24.26 |        23.81 |    13.63 |
| 8,000 pending RAW jobs · MiB       |    11.97 |        11.97 |    12.13 |

> The RAW stress test traded 0.16 MiB for cheaper cancellation and draining. With only 32 pending jobs, the timing ranges overlapped. A deep backlog is a stress case.

## Which design would we keep?

Combined is the version in the gallery. The two earlier designs still show where its costs come from and when a simpler choice can win.

### Refactor wins some small operations

Refactor built the folder in 8.53 ms, ahead of Combined at 9.61 ms. It also had the lowest median for size filtering and sorting. Its separate index is useful when several views need independent positions. The index and per-photo selection subscriptions cost more as soon as the toolbar connects.

### Refactor+OaH has the smallest model

This version removed the most code. It gives the viewport, current photo and preload neighbor one source of foreground demand. Disconnecting the viewer frees display resources. Combined keeps both behaviors. The independent queries in Refactor+OaH are a good fit for a few files, but expensive across a whole folder.

### Combined fits a gallery people browse

Search, progressive scans, selection changes and filmstrip moves recur throughout a session. Combined reduced those costs while keeping the original image objects alive across navigation. Its groups add a constraint. All members must belong to one directory so clearing a child cannot change its siblings. A toggle copies a set of up to 256 entries.

| Scope of the comparison | Refactor | Refactor+OaH | Combined |
| ----------------------- | -------: | -----------: | -------: |
| Production model lines  |    4,549 |        4,374 |    4,465 |
| Unit and fixture checks |      315 |          323 |      331 |
| Chromium stories        |       80 |           80 |       80 |

The shared starting point had 4,901 model lines. Combined has 436 fewer lines than the original and 91 more than Refactor+OaH. All three passed TypeScript and their full suites. The combined production build passed. Test totals differ because the variants have different regression coverage.

### How we measured

We rotated the three versions over 15 rounds of 21 workloads on an Apple M4 with Node 24.21.0. Each sample ran in a fresh process after a warm-up. Tables report median process CPU and retained JavaScript heap after forced garbage collection. Inputs were simulated. Disk access, rendering, native memory and decoding were outside the timed work.

> The main comparison covers three complete implementations. Only the separate 18-round test isolates position storage. The independent reports include every observation and the middle 50% of each distribution.

The accompanying measurement archive contains independent patches from the same base, per-version analysis, 945 process records for the main comparison and 306 for the controlled experiments, plus scripts for replaying both.

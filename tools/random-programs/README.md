# Random programs for lists, pagination and routing

Each program is a list of steps with the public API: writes, reads, subscribers that
come and go, several steps in one tick, `batch`, actions, aborts, answers in any order.
A small model calculates the expected result. It uses no code of the package.

```sh
pnpm --filter @reatom/core exec tsdown
node tools/random-programs/run.mjs list --core packages/core/dist/index.js --seeds 15000
node tools/random-programs/run.mjs pagination --core packages/core/dist/index.js --seeds 30000
node tools/random-programs/run.mjs routing --core packages/core/dist/index.js --seeds 2000
```

A seed always gives the same steps, so two builds can be compared. A failure is
reduced to a short program and printed. Programs run in workers: a worker that does
not answer for 4 seconds, or runs out of memory, is reported as a `hang`.

| Option             | Meaning                                                             |
| ------------------ | ------------------------------------------------------------------- |
| `--from 1000`      | the first seed                                                      |
| `--fault all`      | breaks the build in three places and shows that each fault is found |
| `--set contexts=2` | `list`: two contexts that share the atoms                           |
| `--set rollback=1` | `list`: failed actions with `withTransaction` and `withRollback`    |
| `--set kind=range` | `pagination`: only `index`, `cursor`, `range` or `loading`          |
| `--reduce 0`       | only counts, no reduced programs                                    |

## What the model expects

- **list**: a plain array of the same node objects. Forward and backward links, `size`,
  `array`, `has`, the map by key, `reatomListMap`, `reatomListFilter`,
  `reatomListReduce`, `reatomListView`, `reatomListVirtual`, the hooks of a map, and a
  renderer that applies `changesSince`.
- **pagination**: page numbers, cursor history, and a loaded range with a fake server
  whose data changes. The requests, their aborts, the answer of each call and `pending`.
  For `withListLoading`: an edge that is near loads, and nothing loads after the stop.
- **routing**: a function from the URL to the open routes, their params, the page tree
  and the loader calls. The browser is a small fake with a history, `popstate` and links.
- At the end nothing stays connected.

## Not in the model

- `params` callbacks of routes and their cached params, and custom `urlAtom.sync`.
- Pagination in two contexts. Scroll anchors of `reatomListVirtual` and its DOM part.
- `withSearchParams` adds an empty param (`?s=`) when another param of the page changes.
  The model ignores it, because it would hide other failures.
- After a redirect the model compares only the final state, not the number of loads.

# Random programs for lists, pagination, routing, JSX, forms, persistence and more

Each program is a list of steps with the public API: writes, reads, subscribers that
come and go, several steps in one tick, `batch`, actions, aborts, answers in any order.
A small model calculates the expected result. It uses no code of the package.

```sh
pnpm --filter @reatom/core exec tsdown
node tools/random-programs/run.mjs list --core packages/core/dist/index.js --seeds 15000
node tools/random-programs/run.mjs pagination --core packages/core/dist/index.js --seeds 30000
node tools/random-programs/run.mjs routing --core packages/core/dist/index.js --seeds 2000
```

JSX needs a real browser and one bundle with both packages. jsdom does not report
changes inside of a removed subtree, so it shows leaks that no browser has.

```sh
pnpm --filter @reatom/core exec tsdown && pnpm --filter @reatom/jsx exec tsdown
echo "export * as core from '@reatom/core'; export * as jsx from '@reatom/jsx'" > /tmp/both.ts
esbuild /tmp/both.ts --bundle --format=esm --external:idb-keyval --outfile=/tmp/both.mjs \
  --alias:@reatom/core=$PWD/packages/core/dist/index.js --alias:@reatom/jsx=$PWD/packages/jsx/dist/index.js
node tools/random-programs/run.mjs jsx --browser chromium --core /tmp/both.mjs --seeds 4000
node tools/random-programs/run.mjs forms --core packages/core/dist/index.js --seeds 8000
node tools/random-programs/run.mjs persist --core packages/core/dist/index.js --seeds 10000
```

Transactions, suspense and contexts need only the core. React needs a bundle in the same way as
JSX, which exports `core`, `react` (the package), `React` and `createRoot`.

```sh
node tools/random-programs/run.mjs transaction --core packages/core/dist/index.js --seeds 8000
node tools/random-programs/run.mjs rules --core packages/core/dist/index.js --seeds 3000
node tools/random-programs/run.mjs suspense --core packages/core/dist/index.js --seeds 6000
node tools/random-programs/run.mjs contexts --core packages/core/dist/index.js --seeds 20000
node tools/random-programs/run.mjs react --browser chromium --core /tmp/react.mjs --seeds 4000
```

A seed always gives the same steps, so two builds can be compared. A failure is
reduced to a short program and printed. Programs run in workers: a worker that does
not answer for 4 seconds, or runs out of memory, is reported as a `hang`.

| Option               | Meaning                                                             |
| -------------------- | ------------------------------------------------------------------- |
| `--from 1000`        | the first seed                                                      |
| `--fault all`        | breaks the build in three places and shows that each fault is found |
| `--set contexts=2`   | `list`: two contexts that share the atoms                           |
| `--set rollback=1`   | `list`: failed actions with `withTransaction` and `withRollback`    |
| `--set kind=range`   | `pagination`: only `index`, `cursor`, `range` or `loading`          |
| `--set equal=1`      | `transaction`: the writes repeat the same three values              |
| `--set race=1`       | `rules`: the last submit comes in the tick of the last change       |
| `--set array=1`      | `rules`: an array with an async check changes before the submit     |
| `--set edit=1`       | `rules`: a field changes while the last submit waits                |
| `--set values=1`     | `rules`: the validators read only values                            |
| `--set reads=0`      | `forms`: no validator reads a validation                            |
| `--set reset=0`      | `contexts`: without `reset`, which keeps links on `v1001` (#1425)   |
| `--set late=1`       | `forms`: added items must have the options of the form              |
| `--browser chromium` | runs the programs in tabs of a browser                              |
| `--reduce 0`         | only counts, no reduced programs                                    |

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
- **jsx**: the expected tree is built together with the page, with the identity of each
  node. Text, attributes, `class:*`, `style:*`, `$spread`, `ref`, clicks, typed text,
  focus and selection. An atom is connected exactly when the page shows it.
- **forms**: values, `dirty`, `touched`, `active`, errors and `validating` of each field
  and of the form. `onSubmit` runs only with valid values, only for the last submit and
  never after a reset.
  Half of the validators read their own validation or that of the form. A check that
  repeats without an end stops at a limit and is a failure.
  An async check that reads the form can start again at any time, so only its result
  is compared.
- **rules**: three fields whose validators read the values or the validation of each other,
  sync and async. A form that is sent must be right, a right form must be sent, and no
  check may repeat without an end.
- **persist**: two tabs with one storage. What a tab shows, what the storage has, with
  its version and expiry, and what is there after a reload.
- **contexts**: two contexts that share the atoms. While a computed runs in one of them,
  somebody subscribes, unsubscribes or writes in the other one. Each context has its own
  values, subscribers and connections. An atom is connected exactly when it is used.
- **transaction**: a journal of writes for each atom. The value is the last write that was
  not rolled back. Calls overlap and nest, fail in any order, stop, and roll back by hand.
- **react**: the text of a random tree of components after each step: `reatomComponent`,
  factory components, `useAtom`, `useAction`, `memo`, StrictMode and transitions. An atom
  is connected exactly when a mounted component uses it.
- **suspense**: a reader shows the answer for the present key, the last answer with
  `preserve`, or waits. A write replaces the request of `withSuspenseInit`. The promise of
  a waiting reader always ends, and no rejection stays without a handler.
- At the end nothing stays connected.

## Not in the model

- jsx: `ErrorBoundary`, SVG, `css`, `model:*`, and lists next to other children, which the
  types forbid.
- forms: `schema`, `validateBeforeSubmit`, `disabled` during a check, nested arrays, validators
  that read the validation of another field. With
  `--set reset=1` also a reset of a changed array (#1325).
- contexts: computeds that throw, async atoms, `context.reset`, and more than two
  contexts.
- transaction: custom `onRollback`, several transaction scopes, `withComputed`.
- react: `<Suspense>` with a component that waits next to a transition, `Activity`, two
  contexts and `abortOnUnmount`.
- suspense: an updater function while the first request loads.
- persist: cookies, IndexedDB, BroadcastChannel and a full storage. `--set broken=1` adds
  broken records for an atom with a `migration`, `--set remove=1` a record that another
  tab removes. Both are known faults.
- `params` callbacks of routes and their cached params, and custom `urlAtom.sync`.
- Pagination in two contexts. Scroll anchors of `reatomListVirtual` and its DOM part.
- `withSearchParams` adds an empty param (`?s=`) when another param of the page changes.
  The model ignores it, because it would hide other failures.
- After a redirect the model compares only the final state, not the number of loads.

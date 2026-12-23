# @reatom/sync

**A prototype for discussion. It is not published.**

One Reatom action runs in the browser at once and on the server as the authority. The client sends the call, not the state.

```ts
// model.ts: both sides import it
import { action, atom } from '@reatom/core'
import { recorded, Refusal, share, uid } from '@reatom/sync'

const items = atom<Item[]>([], 'items')

const add = action((name: string, count: number) => {
  const added = recorded('today', () => new Date().toLocaleDateString('sv'))
  const id = uid('item')
  items.set((list) => [...list, { id, name, count, added }])
  return id
}, 'add')

const take = action((id: string, count: number) => {
  const item = items().find((item) => item.id === id)
  if (!item) throw new Refusal('The item is gone')
  if (item.count < count) throw new Refusal(`Only ${item.count} left`)
  items.set((list) =>
    list.map((it) => (it.id === id ? { ...it, count: it.count - count } : it)),
  )
}, 'take')

export const stock = share({ atoms: { items }, actions: { add, take } })
```

```ts
// client.ts
const send = async (request) => {
  const body = JSON.stringify(request)
  const response = await fetch('/sync', { method: 'POST', body })
  if (!response.ok) throw new Error('No answer')
  return response.json()
}
const sync = await connectTab(stock, send, 'stock:ann')
// Call sync() when the server may have news: a live event, `online`, a timer.
```

```ts
// server.ts: inside one transaction of the database
const { record, answer } = receive(stock, readRecord(), request, {
  allow: (name, params) => {
    if (!user.canEdit) throw new Refusal('Read only')
  },
})
writeRecord(record)
```

## How it works

- A client keeps the state the server confirmed (`base`) and its own commands that wait (`pending`). It shows `base` with `pending` run on top. So a refused command disappears, and there is no rollback code.
- The server runs each command once, on its own state, and answers with its revision. That needs one transaction around `receive`. It sends the state only when the client's expectation is wrong. The client sends a digest of that expectation.
- A command that cannot run is refused alone. The commands after it still run.
- **Every command has one outcome: it is saved, or `refused` tells about it.** Until then it is in a journal, on this page or left by a closed tab.
- One exchange of a journal runs at a time. A request says after which command it continues, so the server recognises a lost answer and a repeated request.

## API

| Export                                                   | What it does                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `share({ atoms, actions, codec?, check? }, name?)`       | Makes the actions travel. Returns `journal`, `refused` and `drifted`.             |
| `connectTab(shared, transport, key)`                     | A page in a browser. Keeps the journal on the device, one for each tab.           |
| `connect(shared, transport)`                             | The same without storage, for a test, a script or another platform.               |
| `receive(shared, record, request, { allow?, onError? })` | The server, as a pure function: record and request in, record and answer out.     |
| `recorded(name, read)`                                   | A value from the surroundings, read once on the device and sent with the command. |
| `uid(name)`                                              | A new id that is the same in every run of the command.                            |
| `Refusal`                                                | Throw it when a rule forbids the call. The user may read its message.             |

Both give the `sync` action, `connectTab` as a promise, with `pending()`, `error()` and `stop()`. `stock.journal().pending` lists what the server did not confirm, also while the client is offline. `sync.pending()` counts calls of `sync` that are not finished.

## When a command is not saved

```ts
stock.refused.extend(
  withCallHook(({ name, params, cause, reason }) => {
    /* tell the person */
  }),
)
```

| `cause`   | Meaning                                                                                        | What to say          |
| --------- | ---------------------------------------------------------------------------------------------- | -------------------- |
| `rule`    | A `Refusal`                                                                                    | `reason`             |
| `error`   | The action failed on the server                                                                | Something went wrong |
| `unknown` | The server has no such action, it is newer or older than this page                             | Reload the page      |
| `unsure`  | The server lost its record of this client, and an earlier request may have carried the command | Look if it is there  |

The message reaches the open page once. A page that must not miss it has to store it.

## Changing an action

An open tab keeps the old code, and a saved journal keeps old commands. So a new name, new arguments or a new meaning is a new action. The old one stays in the list for as long as old tabs may live, as a translation:

```ts
const takeOut = action(({ id, count }) => { … }, 'takeOut')
/** Old tabs. Remove it in March. */
const take = action((id, count) => takeOut({ id, count }), 'take')

share({ atoms: { items }, actions: { takeOut, take } })
```

Without the old name the command is refused as `unknown`, and everything around it is saved. Update the server before the pages: it cannot tell an old name from one that it does not know yet.

## Rules for a shared action

1. It is synchronous. Do asynchronous work in an ordinary action, then call the shared one with the result.
2. Everything it reads is an argument, a shared atom, `uid()` or `recorded()`. `check: true` finds most of the rest during development: it runs each call twice, the second time with the global `Date` a year ahead.
3. It checks first and writes after. A `Refusal` on the device restores the shared atoms, but hooks still hear both changes, and local atoms keep theirs.
4. When the intent depends on what the person saw, record that and compare: `recorded('seen', () => item.count) !== item.count`. This also covers a result: record the target the device found.
5. `recorded` stands before any branch, and one name holds one value in the whole command. A run that misses a value is refused.
6. A thing that appears only in some branch gets its own `uid` name. Otherwise the server can give the id of a row to a footer.
7. Arguments, ids and recorded values come from the browser. A date is a claim, not a fact. Check types in the action or in `allow`.

## Undo, import and restore

A write outside a shared action throws, because the server would never hear of it. Give such a change an action of its own that carries what it needs, and let it refuse when the state moved on.

## Tabs

`connectTab` gives each tab its own journal under `key`, and a lock that ends with the tab. A new tab goes on with a journal that nobody holds, so edits survive a reload and a closed window. When the server answers a tab, the tab also sends what closed tabs left, each in its own chain. It needs a secure page and Web Locks.

Wait for `connectTab` before you accept edits. From then on an edit is on the device before its call returns. When the storage is full, the call throws and the edit is undone. Calls also throw while it starts and after `stop()`, which shows the initial state again: the next person in the page sees nothing of the last one. When `connectTab` itself fails, the page can go on with `connect`, without storage.

`key` names the person and the state, for example `stock:ann`. A tab does not show what another tab waits with.

On another platform `journal` is an atom with plain JSON: load it before `connect`, and save it when it changes. Two running clients must not use one journal.

## Limits

- One shared state is one text. The server parses, runs and writes all of it for each exchange with a command.
- Shared atoms must survive the codec. With JSON, a `Map` or a `Date` does not, and an `undefined` field disappears.
- The server keeps one small entry for each journal, together with the state. Do not drop one or restore them apart: a client whose first answer got lost would run its commands twice.
- A server restored from a backup loses what came after it. Its clients go on by themselves, and `unsure` names the commands that were on their way.
- Every edit writes the whole journal, and each open tab has its own copy of the state in the storage. A browser gives a site about 5 MB for that.
- A tab that the browser froze may keep its lock, and its edits wait until it wakes up or closes. A transport needs a timeout: the next exchange starts when the last one ended.
- After a restored backup the revision numbers repeat, so `drifted` can be wrong once.
- `drifted` is a hint. A lost answer loses it, and it says nothing when the client was behind.
- When no journal waits any more and every client has asked the server once more, all copies are equal. That does not mean everybody's intent survived: the later of two renames wins.
- Hooks and effects do not run in a replay, but synchronous middleware such as `withTap` does.

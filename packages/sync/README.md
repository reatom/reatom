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
const sync = connect(stock, (request) =>
  fetch('/sync', { method: 'POST', body: JSON.stringify(request) }).then(
    (response) =>
      response.ok ? response.json() : Promise.reject(new Error('No answer')),
  ),
)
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

- A client keeps the state the server confirmed (`base`) and its own commands that wait (`pending`). It shows `base` with `pending` run on top. Nothing is rolled back.
- The server runs each command once, on its own state, and answers with its revision. It sends the state only when the client's expectation is wrong. The client sends a digest of that expectation.
- A command that throws on the server is refused alone. The commands after it still run.
- One exchange runs at a time. A request says after which command it continues, so a lost answer, a repeated request and two clients with one journal are all recognised by the same rule.

## API

| Export                                                   | What it does                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `share({ atoms, actions, codec?, check? }, name?)`       | Makes the actions travel. Returns `journal`, `refused`, `drifted` and `discard`.  |
| `connect(shared, transport)`                             | The client. Returns the `sync` action with `pending()`, `error()` and `stop()`.   |
| `receive(shared, record, request, { allow?, onError? })` | The server, as a pure function: record and request in, record and answer out.     |
| `recorded(name, read)`                                   | A value from the surroundings, read once on the device and sent with the command. |
| `uid(name)`                                              | A new id that is the same in every run of the command.                            |
| `Refusal`                                                | Throw it when a rule forbids the call. The user may read its message.             |

`stock.journal().pending` lists what the server did not confirm, also while the client is offline. `sync.pending()` counts calls of `sync` that are not finished.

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

## Persistence

`journal` is an atom with plain JSON. Extend it before `connect`:

```ts
stock.journal.extend(withLocalStorage({ key: 'stock', subscribe: false }))
```

Each running client needs its own key. When two clients share a journal, the second one stops with an error and keeps its commands: `sync` rejects with an error named `ForkError` until `discard()`. That call drops the commands here. It cannot take back one that the server already ran.

## Limits

- One shared state is one text. Every exchange parses, runs and writes all of it.
- Shared atoms must survive the codec. With JSON, a `Map` or a `Date` does not, and an `undefined` field disappears.
- A command with an action the server does not know is not lost: the exchange fails until the server knows it, or until `discard()`.
- The server keeps one small entry per client, together with the state. Do not drop one or restore them apart: a client whose first answer got lost would run its commands twice.
- A server restored from a backup loses what came after it. A client with nothing to send takes the old state, another one stops with a `ForkError`.
- `drifted` is a hint. A lost answer loses it, and it says nothing when the client was behind.
- When every client reaches the server and no `ForkError` stands, all copies are equal. That does not mean everybody's intent survived: the later of two renames wins.
- Hooks and effects do not run in a replay, but synchronous middleware such as `withTap` does.

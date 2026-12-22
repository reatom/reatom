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
  const id = uid()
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
- One exchange runs at a time. A command names no number: a request says after which command it continues, so a lost answer, a repeated request and two clients with one journal are all recognised by the same rule.

## API

| Export                                                   | What it does                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `share({ atoms, actions, codec?, check? }, name?)`       | Makes the actions travel. Returns `journal`, `refused`, `drifted` and `discard`.  |
| `connect(shared, transport)`                             | The client. Returns the `sync` action with `pending()`, `error()` and `stop()`.   |
| `receive(shared, record, request, { allow?, onError? })` | The server, as a pure function: record and request in, record and answer out.     |
| `recorded(name, read)`                                   | A value from the surroundings, read once on the device and sent with the command. |
| `uid()`                                                  | A new id that is the same in every run of the command.                            |
| `Refusal`                                                | Throw it when a rule forbids the call. The user may read its message.             |

## Rules for a shared action

1. It is synchronous. Do asynchronous work in an ordinary action, then call the shared one with the result.
2. Everything it reads is an argument, a shared atom, `uid()` or `recorded()`. `check: true` finds the rest during development.
3. It checks that its target is still there, and throws a `Refusal` when it is not.
4. When the intent depends on what the person saw, record that: `recorded('seen', () => item.count)`, then compare it with the current value. Call `recorded` before any branch.
5. Arguments and inputs come from the browser. A date or an id is a claim, not a fact.

## Persistence

`journal` is an atom with plain JSON. Extend it before `connect`:

```ts
stock.journal.extend(withLocalStorage({ key: 'stock', subscribe: false }))
```

Each running client needs its own key. When two clients share a journal, the second one stops with an error and keeps its commands until `discard()`.

## Limits

- One shared state is one text. Every exchange parses, runs and writes all of it.
- Shared atoms must survive the codec. With JSON, a `Map` or a `Date` does not.
- Commands from an action the server does not know are not lost: the exchange fails until the server knows it or the client calls `discard()`.
- All copies end with the same state. That does not mean everybody's intent survived: the later of two renames wins.

/**
 * Random schedules of two clients and one server, for the tests and for
 * `scripts`. Every run follows from its seed.
 */
import { atom, action, context, withCallHook } from '@reatom/core'

import {
  connect,
  type Journal,
  receive,
  recorded,
  Refusal,
  type ServerRecord,
  share,
  type SyncAnswer,
  type SyncRequest,
  uid,
} from './index.ts'

export interface Item {
  id: string
  name: string
  count: number
  added: string
}

/** What the surroundings say, different on every machine. */
export const surroundings = { today: 'nowhere' }

export function stock({ faulty = false } = {}) {
  const items = atom<Item[]>([], 'items')
  /** Every accepted command writes here once: the proof that it ran once. */
  const log = atom<{ id: string; delta: number }[]>([], 'log')
  const notice = atom('', 'notice')

  const find = (id: string) => {
    const item = items().find((item) => item.id === id)
    if (!item) throw new Refusal('The item is gone')
    return item
  }
  const change = (id: string, patch: Partial<Item>) =>
    items.set((list) =>
      list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  const note = (mark: string, delta: number) =>
    log.set((list) => [...list, { id: mark, delta }])

  const add = action((mark: string, name: string, count: number) => {
    const added = faulty
      ? surroundings.today
      : recorded('today', () => surroundings.today)
    const id = uid('item')
    items.set((list) => [...list, { id, name, count, added }])
    note(mark, count)
    notice.set(`Added ${name}`)
    return id
  }, 'add')
  const put = action((mark: string, id: string, count: number) => {
    change(id, { count: find(id).count + count })
    note(mark, count)
  }, 'put')
  const take = action((mark: string, id: string, count: number) => {
    // Written before the check, so a refusal must also undo it.
    note(mark, -count)
    const left = find(id).count - count
    if (left < 0) throw new Refusal('Not enough left')
    change(id, { count: left })
  }, 'take')
  const move = action(
    (mark: string, from: string, to: string, count: number) => {
      take(`${mark}:take`, from, count)
      put(`${mark}:put`, to, count)
    },
    'move',
  )
  const rename = action((mark: string, id: string, name: string) => {
    find(id)
    change(id, { name })
    note(mark, 0)
  }, 'rename')
  /** Takes an item away only as the person saw it. */
  const remove = action((mark: string, id: string) => {
    const { count } = find(id)
    if (recorded('seen', () => count) !== count) {
      throw new Refusal('The count changed')
    }
    items.set((list) => list.filter((item) => item.id !== id))
    note(mark, -count)
  }, 'remove')

  const shared = share({
    atoms: { items, log },
    actions: { add, put, take, move, rename, remove },
  })
  const refusals = atom<string[]>([], 'refusals')
  const drifts = atom(0, 'drifts')
  shared.refused.extend(
    withCallHook((_, [{ params }]) => {
      refusals.set((list) => [...list, params[0] as string])
    }),
  )
  shared.drifted.extend(withCallHook(() => void drifts.set((n) => n + 1)))
  return {
    shared,
    items,
    log,
    notice,
    refusals,
    drifts,
    add,
    put,
    take,
    move,
    rename,
    remove,
  }
}

/** Mulberry32. */
export function random(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const int = (max: number) => Math.floor(next() * max)
  const pick = <T>(list: readonly T[]): T => list[int(list.length)]!
  return { next, int, pick }
}

// A macrotask, so every promise of the library settles between two steps.
const tick = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(null)
  })

export interface Outcome {
  problems: string[]
  issued: number
  accepted: number
  refused: number
  drifts: number
  /** What the schedule contained. */
  seen: Record<
    | 'offline'
    | 'lostRequest'
    | 'lostAnswer'
    | 'lateRequest'
    | 'restart'
    | 'reconnect'
    | 'omitted'
    | 'sent',
    number
  >
}

export interface Faults {
  /** The action reads the date without `recorded`. */
  unrecorded?: boolean
  /** The server forgets which commands it has. */
  forgetful?: boolean
}

export async function runSchedule(
  seed: number,
  { steps = 60, faults = {} as Faults } = {},
): Promise<Outcome> {
  const model = stock({ faulty: faults.unrecorded })
  const { shared } = model
  const { int, pick, next } = random(seed)
  const seen: Outcome['seen'] = {
    offline: 0,
    lostRequest: 0,
    lostAnswer: 0,
    lateRequest: 0,
    restart: 0,
    reconnect: 0,
    omitted: 0,
    sent: 0,
  }
  const problems: string[] = []

  let record: ServerRecord | null = null
  const serve = (request: SyncRequest): SyncAnswer => {
    surroundings.today = 'server'
    // Through JSON, as on a wire and in a database.
    const result = receive(
      shared,
      record && JSON.parse(JSON.stringify(record)),
      JSON.parse(JSON.stringify(request)),
      {
        allow: (name) => {
          if (name === 'add' && model.items().length >= 8) {
            throw new Refusal('The shelf is full')
          }
        },
        onError: (error) => problems.push(`error in an action: ${error}`),
      },
    )
    if (!result.answer.fork) {
      seen.sent++
      if (result.answer.state === undefined) seen.omitted++
    }
    record = faults.forgetful
      ? {
          ...result.record,
          clients: Object.fromEntries(
            Object.entries(result.record.clients).map(([id, client]) => [
              id,
              { ...client, last: request.after! },
            ]),
          ),
        }
      : result.record
    return JSON.parse(JSON.stringify(result.answer))
  }

  interface Message {
    request: SyncRequest
    answer?: SyncAnswer
    /** The client no longer waits. */
    abandoned: boolean
    resolve(answer: SyncAnswer): void
    reject(error: Error): void
  }
  const wire: Message[] = []

  const connectClient = (client: {
    online: boolean
    sync: ReturnType<typeof connect>
  }) => {
    client.sync = connect(
      shared,
      (request) =>
        new Promise((resolve, reject) => {
          if (!client.online) return reject(new Error('offline'))
          wire.push({ request, abandoned: false, resolve, reject })
        }),
    )
  }

  const start = (
    name: string,
    online = true,
    saved?: Journal,
    before?: string[],
  ) => {
    const frame = context.start()
    const client = {
      name,
      frame,
      online,
      issued: [] as string[],
      sync: undefined as unknown as ReturnType<typeof connect>,
    }
    frame.run(() => {
      if (saved) shared.journal.set(saved)
      if (before) model.refusals.set(before)
      connectClient(client)
    })
    return client
  }
  const clients = [start('ann'), start('bob')]
  const poke = (client: (typeof clients)[number]) =>
    client.frame.run(() => void client.sync().catch(() => {}))
  let marks = 0

  const edit = (client: (typeof clients)[number]) =>
    client.frame.run(() => {
      surroundings.today = `${client.name}, step ${marks}`
      const mark = `${client.name}-${marks++}`
      const ids = model.items().map((item) => item.id)
      const kind = ids.length ? int(7) : 0
      const id = ids.length ? pick(ids) : ''
      try {
        if (kind === 0) {
          // The id is used at once, before the server knows it.
          const made = model.add(mark, `item ${mark}`, 1 + int(4))
          client.issued.push(mark)
          if (next() < 0.5) {
            model.rename(`${mark}+`, made, `named ${mark}`)
            client.issued.push(`${mark}+`)
          }
          return
        }
        if (kind === 1) model.put(mark, id, 1 + int(3))
        else if (kind < 4) model.take(mark, id, 1 + int(3))
        else if (kind === 4) model.rename(mark, id, `renamed ${mark}`)
        else if (kind === 5) model.move(mark, id, pick(ids), 1)
        else model.remove(mark, id)
        client.issued.push(mark)
      } catch (error) {
        // Refused here already: nothing is sent.
        if (!(error instanceof Refusal)) problems.push(`edit: ${error}`)
      }
    })

  const settle = (message: Message) => {
    wire.splice(wire.indexOf(message), 1)
    if (message.answer && !message.abandoned) message.resolve(message.answer)
  }

  for (let step = 0; step < steps; step++) {
    const index = int(2)
    const client = clients[index]!
    const dice = next()
    if (dice < 0.4) edit(client)
    else if (dice < 0.5) {
      client.online = !client.online
      if (client.online) poke(client)
      else seen.offline++
    } else if (dice < 0.55) {
      seen.restart++
      const saved = client.frame.run(() => JSON.stringify(shared.journal()))
      const shown = client.frame.run(() => JSON.stringify(model.items()))
      const refusals = client.frame.run(model.refusals)
      client.sync.stop()
      const { issued } = client
      // The old page is gone, its requests are still on their way.
      for (const message of wire) {
        if (message.request.client === JSON.parse(saved).client) {
          message.abandoned = true
        }
      }
      const fresh = start(
        client.name,
        client.online,
        JSON.parse(saved),
        refusals,
      )
      fresh.issued = issued
      clients[index] = fresh
      if (fresh.frame.run(() => JSON.stringify(model.items())) !== shown) {
        problems.push('a restart changed the shown state')
      }
    } else if (dice < 0.57) {
      // Another connection in the same page. Answers to the old one still come.
      seen.reconnect++
      client.sync.stop()
      client.frame.run(() => connectClient(client))
    } else if (dice < 0.61) poke(client)
    else if (wire.length) {
      const message = pick(wire)
      if (message.answer) {
        if (next() < 0.25) {
          seen.lostAnswer++
          message.reject(new Error('lost answer'))
          message.abandoned = true
        }
        settle(message)
      } else if (message.abandoned || next() < 0.75) {
        if (message.abandoned) seen.lateRequest++
        message.answer = serve(message.request)
      } else {
        message.reject(new Error('lost request'))
        if (next() < 0.5) {
          seen.lostRequest++
          settle(message)
        }
        // Otherwise it arrives later, when the client has given up on it.
        else message.abandoned = true
      }
    }
    await tick()
  }

  // Everybody comes back and the network recovers.
  for (const client of clients) client.online = true
  for (let round = 0; round < 6; round++) {
    for (const client of clients) poke(client)
    await tick()
    for (let turns = 0; wire.length && turns < 100; turns++) {
      const message = wire[0]!
      message.answer ??= serve(message.request)
      settle(message)
      await tick()
    }
  }

  const server = record as ServerRecord | null
  if (!server)
    return { problems, issued: 0, accepted: 0, refused: 0, drifts: 0, seen }
  const final = JSON.parse(server.state) as {
    items: Item[]
    log: { id: string; delta: number }[]
  }
  const accepted = final.log.map(({ id }) => id.split(':')[0]!)
  const ran = accepted.filter((id, i) => id !== accepted[i - 1])
  // A move writes two entries, and never only one of them.
  const halves = final.log.filter(({ id }) => id.includes(':'))
  if (
    halves.some(({ id }, i) =>
      i % 2
        ? id !== halves[i - 1]!.id.replace(':take', ':put')
        : !id.endsWith(':take'),
    ) ||
    halves.length % 2
  ) {
    problems.push('a move ran by half')
  }
  const refusals: string[] = []
  let drifts = 0
  for (const client of clients) {
    client.frame.run(() => {
      const journal = shared.journal()
      const shown = JSON.stringify({ items: model.items(), log: model.log() })
      if (shown !== server.state)
        problems.push(`${client.name} shows another state`)
      if (journal.base !== server.state)
        problems.push(`${client.name} keeps another base`)
      if (journal.pending.length)
        problems.push(`${client.name} still has commands`)
      refusals.push(...model.refusals())
      drifts += model.drifts()
      const mine = ran.filter((id) => id.startsWith(client.name))
      const order = client.issued.filter((id) => mine.includes(id))
      if (order.join() !== mine.join())
        problems.push(`${client.name}'s order changed`)
    })
    client.sync.stop()
  }
  const issued = clients.flatMap((client) => client.issued)
  // Every entry has a mark of its own, also the two entries of a move.
  if (new Set(final.log.map(({ id }) => id)).size !== final.log.length) {
    problems.push('a command ran twice')
  }
  if (new Set(refusals).size !== refusals.length)
    problems.push('a refusal was told twice')
  const told = [...ran, ...refusals].sort().join()
  if (told !== [...issued].sort().join()) {
    problems.push('some command was neither accepted nor refused, or both')
  }
  const total = final.items.reduce((sum, item) => sum + item.count, 0)
  if (total !== final.log.reduce((sum, { delta }) => sum + delta, 0)) {
    problems.push('the counts do not match the log')
  }
  if (final.items.some((item) => item.count < 0))
    problems.push('a count below zero')

  return {
    problems,
    issued: issued.length,
    accepted: ran.length,
    refused: refusals.length,
    drifts,
    seen,
  }
}

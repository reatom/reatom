/**
 * Random schedules of two people with several tabs and one server that gets an
 * upgrade. Every run follows from its seed.
 */
import { atom, action, context, withCallHook } from '@reatom/core'

import {
  connectTab,
  type Journal,
  receive,
  recorded,
  Refusal,
  type RefusedCall,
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

/**
 * The app, before and after its upgrade. The new version renamed two actions
 * and changed the arguments of one: `take` is gone, `rename` stays for old
 * tabs.
 */
export function stock({ faulty = false, upgraded = false } = {}) {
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

  const takeOut = action(
    (mark: string, { id, count }: { id: string; count: number }) =>
      take(mark, id, count),
    'takeOut',
  )
  const retitle = action(
    (mark: string, id: string, name: string) => rename(mark, id, name),
    'retitle',
  )

  const shared = share({
    atoms: { items, log },
    actions: {
      add,
      put,
      move,
      rename,
      remove,
      ...(upgraded ? { takeOut, retitle } : { take }),
    },
  })
  const told: RefusedCall[] = []
  /** A message to a page that is gone reaches nobody. */
  const gone = atom(false, 'gone')
  const drifts = atom(0, 'drifts')
  shared.refused.extend(
    withCallHook((call) => void (gone() || told.push(call))),
  )
  shared.drifted.extend(withCallHook(() => void drifts.set((n) => n + 1)))
  return {
    shared,
    items,
    log,
    notice,
    told,
    gone,
    drifts,
    add,
    put,
    take: upgraded
      ? (mark: string, id: string, count: number) =>
          takeOut(mark, { id, count })
      : take,
    move,
    rename: upgraded ? retitle : rename,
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

/** One browser: storage and locks that its tabs share. */
export function browser(everyLock = false) {
  const data = new Map<string, string>()
  const held = new Set<string>()
  const full = { is: false }
  const broken = { is: false }
  /** What one tab sees. After `close` nothing of it runs any more. */
  const tab = () => {
    let closed = false
    const mine = new Set<string>()
    const storage = {
      get length() {
        if (broken.is) throw new Error('There is no storage')
        return data.size
      },
      key: (i: number) => [...data.keys()][i] ?? null,
      getItem: (name: string) => data.get(name) ?? null,
      setItem: (name: string, text: string) => {
        if (closed) return
        if (full.is) throw new Error('The storage is full')
        data.set(name, text)
      },
      removeItem: (name: string) => void (closed || data.delete(name)),
    }
    const request = async (name: string, _: unknown, use: Function) => {
      await null
      if (closed) return new Promise(() => {})
      if (held.has(name) && !everyLock) return use(null)
      held.add(name)
      mine.add(name)
      try {
        return await use({ name })
      } finally {
        if (!closed) {
          held.delete(name)
          mine.delete(name)
        }
      }
    }
    const close = () => {
      closed = true
      for (const name of mine) held.delete(name)
    }
    return { storage, locks: { request } as any, close }
  }
  const journals = () =>
    [...data.values()].map((text) => JSON.parse(text) as Journal)
  return { tab, journals, full, broken }
}

export interface Outcome {
  problems: string[]
  issued: number
  accepted: number
  refused: number
  drifts: number
  /** What the schedule contained. */
  seen: Record<string, number>
}

export interface Faults {
  /** The action reads the date without `recorded`. */
  unrecorded?: boolean
  /** The server forgets which commands it has. */
  forgetful?: boolean
  /** Every tab gets every lock, so two tabs use one journal. */
  noLocks?: boolean
}

export async function runSchedule(
  seed: number,
  { steps = 80, faults = {} as Faults, restores = true } = {},
): Promise<Outcome> {
  const { int, pick, next } = random(seed)
  const seen: Outcome['seen'] = {}
  const count = (what: string) => (seen[what] = (seen[what] ?? 0) + 1)
  const problems: string[] = []
  const version = (upgraded: boolean) =>
    stock({ faulty: faults.unrecorded, upgraded })
  let newest = version(false)
  const versions = [newest]

  let record: ServerRecord | null = null
  let backup: ServerRecord | null = null
  /** Saved edits that went away with a restored backup. */
  const undone = new Set<string>()
  /** The answer as text, or null when the server failed. */
  const serve = (request: SyncRequest): string | null => {
    surroundings.today = 'server'
    try {
      // Through JSON, as on a wire and in a database.
      const result = receive(
        newest.shared,
        record && JSON.parse(JSON.stringify(record)),
        JSON.parse(JSON.stringify(request)),
        {
          allow: (name) => {
            if (name === 'add' && newest.items().length >= 8) {
              throw new Refusal('The shelf is full')
            }
          },
          onError: (error) => {
            if (!`${error}`.includes('Unknown action "take"')) {
              problems.push(`error in an action: ${error}`)
            }
          },
        },
      )
      if (result.answer.fork) count('fork')
      else {
        count('sent')
        if (result.answer.state === undefined) count('omitted')
      }
      record = result.record
      if (faults.forgetful) {
        const { clients } = record
        for (const id in clients) clients[id]!.last = request.after!
      }
      return JSON.stringify(result.answer)
    } catch {
      count('serverError')
      return null
    }
  }

  interface Person {
    name: string
    online: boolean
    browser: ReturnType<typeof browser>
    tabs: Tab[]
  }
  interface Tab {
    name: string
    person: Person
    page: ReturnType<Person['browser']['tab']>
    model: ReturnType<typeof stock>
    frame: ReturnType<typeof context.start>
    sync?: Awaited<ReturnType<typeof connectTab>>
  }
  interface Message {
    tab: Tab
    request: SyncRequest
    answer?: string | null
    /** The client no longer waits. */
    abandoned: boolean
    resolve(answer: SyncAnswer): void
    reject(error: Error): void
  }
  const wire: Message[] = []

  const people: Person[] = ['ann', 'bob'].map((name) => ({
    name,
    online: true,
    browser: browser(faults.noLocks),
    tabs: [],
  }))
  const issued: string[] = []
  let marks = 0
  let opened = 0

  const connectPage = (tab: Tab) =>
    tab.frame.run(() =>
      connectTab(
        tab.model.shared,
        (request) =>
          new Promise((resolve, reject) => {
            if (!tab.person.online) return reject(new Error('offline'))
            wire.push({ tab, request, abandoned: false, resolve, reject })
          }),
        tab.person.name,
        tab.page,
      ).then(
        (sync) => (tab.sync = sync),
        // No room for a journal: the page opens again later.
        () => count('notOpened'),
      ),
    )
  const open = (person: Person) => {
    const page = person.browser.tab()
    const model = newest
    const frame = context.start()
    const tab: Tab = {
      name: `${person.name}${++opened}`,
      person,
      page,
      model,
      frame,
    }
    person.tabs.push(tab)
    connectPage(tab)
    return tab
  }
  /** The page is gone at once, its requests are still on their way. */
  const close = (tab: Tab) => {
    tab.page.close()
    tab.frame.run(() => tab.model.gone.set(true))
    tab.sync?.stop()
    tab.person.tabs.splice(tab.person.tabs.indexOf(tab), 1)
    for (const message of wire)
      if (message.tab === tab) message.abandoned = true
  }
  const poke = (tab: Tab) =>
    tab.frame.run(() => void tab.sync?.().catch(() => {}))

  const edit = ({ name, model, frame }: Tab) =>
    frame.run(() => {
      surroundings.today = `${name}, step ${marks}`
      const mark = `${name}-${marks++}`
      const ids = model.items().map((item) => item.id)
      const kind = ids.length ? int(7) : 0
      const id = ids.length ? pick(ids) : ''
      try {
        if (kind === 0) {
          // The id is used at once, before the server knows it.
          const made = model.add(mark, `item ${mark}`, 1 + int(4))
          issued.push(mark)
          if (next() < 0.5) {
            model.rename(`${mark}+`, made, `named ${mark}`)
            issued.push(`${mark}+`)
          }
          return
        }
        if (kind === 1) model.put(mark, id, 1 + int(3))
        else if (kind < 4) model.take(mark, id, 1 + int(3))
        else if (kind === 4) model.rename(mark, id, `renamed ${mark}`)
        else if (kind === 5) model.move(mark, id, pick(ids), 1)
        else model.remove(mark, id)
        issued.push(mark)
      } catch (error) {
        // Refused here already: nothing is sent.
        // Or it could not be kept, and the person was told.
        if (error instanceof Refusal) return
        if (`${error}`.includes('storage is full')) count('notKept')
        else problems.push(`edit: ${error}`)
      }
    })

  const settle = (message: Message) => {
    wire.splice(wire.indexOf(message), 1)
    if (message.abandoned) return
    if (message.answer) message.resolve(JSON.parse(message.answer))
    else message.reject(new Error('The server failed'))
  }
  const plain = (mark: string) => mark.split(':')[0]!
  const markOf = (command: { params: string }) =>
    JSON.parse(command.params)[0] as string
  const log = () =>
    record
      ? (JSON.parse(record.state).log as { id: string; delta: number }[])
      : []

  /**
   * What a person sees is on the server, or their tab says that it waits. And
   * every edit, seen or not, is saved, told, or kept on the device.
   */
  const check = () => {
    const saved = new Set([...log().map(({ id }) => plain(id)), ...undone])
    const told = new Set(
      versions.flatMap(({ told }) => told).map(({ params }) => params[0]),
    )
    for (const { name, tabs, browser } of people) {
      const kept = new Set(
        browser.journals().flatMap(({ pending }) => pending.map(markOf)),
      )
      for (const mark of issued) {
        if (!mark.startsWith(name) || saved.has(mark)) continue
        if (!told.has(mark) && !kept.has(mark)) problems.push(`${mark} is lost`)
      }
      for (const { name, model, frame } of tabs) {
        const [shown, waits] = frame.run(() => [
          model.log().map(({ id }) => plain(id)),
          new Set(model.shared.journal().pending.map(markOf)),
        ])
        if (shown.some((mark) => !saved.has(mark) && !waits.has(mark))) {
          problems.push(`${name} shows an edit as saved that is not`)
        }
      }
    }
  }

  for (const person of people) open(person)
  await tick()
  const upgradeAt = int(steps * 2)

  for (let step = 0; step < steps; step++) {
    if (step === upgradeAt) {
      count('upgrade')
      versions.push((newest = version(true)))
    }
    const person = pick(people)
    const dice = next()
    const tab = person.tabs.length ? pick(person.tabs) : undefined
    if (!tab) open(person)
    else if (!tab.sync) {
      if (next() < 0.3) close(tab)
    } else if (dice < 0.02) {
      person.browser.full.is = !person.browser.full.is
      if (person.browser.full.is) count('fullStorage')
    } else if (dice < 0.4) {
      edit(tab)
      // The page is gone before anything else can run.
      if (next() < 0.05) {
        count('closedAtOnce')
        close(tab)
      }
    } else if (dice < 0.41) {
      if (restores && record) {
        if (!backup || next() < 0.5) backup = record
        else {
          count('restore')
          const before = log()
          record = backup
          const left = new Set(log().map(({ id }) => id))
          for (const { id } of before) if (!left.has(id)) undone.add(plain(id))
        }
      }
    } else if (dice < 0.48) {
      person.online = !person.online
      if (person.online) person.tabs.forEach(poke)
      else count('offline')
    } else if (dice < 0.52) {
      if (person.tabs.length < 3) {
        count('secondTab')
        open(person)
      }
    } else if (dice < 0.56) {
      const { pending } = tab.frame.run(tab.model.shared.journal)
      count(pending.length ? 'closedWithEdits' : 'closed')
      close(tab)
    } else if (dice < 0.6) {
      count('restart')
      const look = ({ model, frame }: Tab) =>
        frame.run(() => JSON.stringify(model.items()))
      const shown = look(tab)
      close(tab)
      const alone = person.browser.journals().length === 1
      const fresh = open(person)
      await tick()
      if (
        alone &&
        fresh.sync &&
        tab.model === fresh.model &&
        look(fresh) !== shown
      ) {
        problems.push('a restart changed the shown state')
      }
    } else if (dice < 0.61) {
      // The same page connects again. Answers to the old connection still come.
      count('reconnect')
      tab.sync.stop()
      tab.sync = undefined
      // It may take another journal, and only a journal keeps its order.
      tab.name = `${tab.person.name}${++opened}`
      connectPage(tab)
    } else if (dice < 0.63) poke(tab)
    else if (wire.length) {
      const message = pick(wire)
      if (message.answer !== undefined) {
        if (!message.abandoned && next() < 0.25) {
          count('lostAnswer')
          message.reject(new Error('lost answer'))
          message.abandoned = true
        }
        settle(message)
      } else if (message.abandoned || next() < 0.75) {
        if (message.abandoned) count('lateRequest')
        message.answer = serve(message.request)
      } else {
        message.reject(new Error('lost request'))
        message.abandoned = true
        // Some arrive later, when the client has given up on them.
        if (next() < 0.5) {
          count('lostRequest')
          wire.splice(wire.indexOf(message), 1)
        }
      }
    }
    await tick()
    check()
  }

  // Everybody opens a tab, comes back online, and the network recovers.
  for (const person of people) {
    person.online = true
    person.browser.full.is = false
    for (const tab of [...person.tabs]) if (!tab.sync) close(tab)
    if (!person.tabs.length) open(person)
  }
  await tick()
  for (let round = 0; round < 6; round++) {
    for (const { tabs } of people) tabs.forEach(poke)
    await tick()
    for (let turns = 0; wire.length && turns < 200; turns++) {
      const message = wire[0]!
      if (message.answer === undefined) message.answer = serve(message.request)
      settle(message)
      await tick()
    }
  }
  check()

  let drifts = 0
  for (const { name, tabs, browser } of people) {
    if (browser.journals().some(({ pending }) => pending.length)) {
      problems.push(`an edit of ${name} waits for good`)
    }
    for (const tab of tabs) {
      tab.frame.run(() => {
        const { shared, items, log } = tab.model
        const shown = JSON.stringify({ items: items(), log: log() })
        const { base, pending } = shared.journal()
        if (record && shown !== record.state) {
          problems.push(`${tab.name} shows another state`)
        }
        if (record && base !== record.state) {
          problems.push(`${tab.name} keeps another base`)
        }
        if (pending.length) problems.push(`${tab.name} still has commands`)
        drifts += tab.model.drifts()
      })
      tab.sync?.stop()
    }
  }

  const final = log()
  // A move writes two entries next to each other, and never only one of them.
  const halves = final.filter(({ id }) => id.includes(':'))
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
  // Every entry has a mark of its own, also the two entries of a move.
  if (new Set(final.map(({ id }) => id)).size !== final.length) {
    problems.push('a command ran twice')
  }
  const ran = [...new Set(final.map(({ id }) => plain(id)))]
  // The commands of one tab keep their order, whoever sent them.
  const byTab = (list: string[]) =>
    list
      .map((mark, i) => [mark.split('-')[0], i, mark] as const)
      .sort((a, b) => a[0]!.localeCompare(b[0]!) || a[1] - b[1])
      .map(([, , mark]) => mark)
      .join()
  if (byTab(ran) !== byTab(issued.filter((mark) => ran.includes(mark)))) {
    problems.push('the order of one tab changed')
  }
  const told = versions.flatMap(({ told }) => told)
  for (const { cause } of told) count(cause)
  const refused = told.map(({ params }) => params[0] as string)
  const doubt = new Set(
    told
      .filter(({ cause }) => cause === 'unsure')
      .map(({ params }) => params[0]),
  )
  if (new Set(refused).size !== refused.length) {
    problems.push('a refusal was told twice')
  }
  // An edit in doubt may be saved. No other one may have two outcomes, and none
  // may have no outcome. A restore can take back a saved one, which is then told.
  const saved = new Set<unknown>(ran)
  const outcomes = new Set([...ran, ...undone, ...refused])
  if (
    outcomes.size !== issued.length ||
    refused.some((mark) => saved.has(mark) && !doubt.has(mark))
  ) {
    problems.push('some command was neither saved nor told, or both')
  }
  const { items } = record
    ? (JSON.parse((record as ServerRecord).state) as { items: Item[] })
    : { items: [] }
  const total = items.reduce((sum, item) => sum + item.count, 0)
  if (total !== final.reduce((sum, { delta }) => sum + delta, 0)) {
    problems.push('the counts do not match the log')
  }
  if (items.some((item) => item.count < 0)) problems.push('a count below zero')

  return {
    problems,
    issued: issued.length,
    accepted: ran.length,
    refused: refused.length,
    drifts,
    seen,
  }
}

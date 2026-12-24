// Persistence with two tabs. A tab has its own atoms, its own cache and its own
// event listeners. The storage, the clock and the delivery of events are fakes.
import { Mismatch, same, settle, show } from './model.mjs'

const TABS = 2
const totals = { steps: 0, writes: 0, events: 0 }
let programs = 0
let clock = 1e12
let current = null // the tab whose code runs now
const world = { tabs: [] }

const GARBAGE = ['{broken', 'null', '5', '"dark"', '{}', '{"data":7}', '[]']

const step = (r) => ({
  op: r.weighted({
    read: 6,
    set: 7,
    append: 5,
    init: 2,
    on: 5,
    off: 4,
    deliver: 9,
    tick: 5,
    wait: 2,
    expire: 2,
    reload: 4,
    remove: 1.5,
    garbage: 1.5,
    answer: 6,
  }),
  tab: r.int(TABS),
  key: r.int(2),
  v: r.int(90),
  g: r.int(GARBAGE.length),
})

const makeStorage = (pushEvent) => {
  const data = new Map()
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem(key, value) {
      totals.writes++
      data.set(key, value)
      pushEvent({ key, newValue: value, storageArea: null })
    },
    removeItem(key) {
      if (data.delete(key))
        pushEvent({ key, newValue: null, storageArea: null })
    },
  }
}

export default {
  prepare() {
    Date.now = () => clock
    globalThis.addEventListener = (type, listener) =>
      type === 'storage' && current?.listeners.add(listener)
    globalThis.removeEventListener = (type, listener) =>
      type === 'storage' &&
      world.tabs.forEach((tab) => tab.listeners.delete(listener))
  },
  generate(r, options = {}) {
    const kind =
      options.kind ?? r.weighted({ web: 5, quiet: 2, async: 2, asyncQuiet: 1 })
    const keys = Array.from({ length: 2 }, () => ({
      time: r.chance(0.35) ? 1000 : null,
      migration: r.chance(0.5),
      versions: r.chance(0.3) ? [1, 2] : [1, 1],
      saved: r.weighted({ none: 3, fresh: 3, old: 1, expired: 1 }),
    }))
    return {
      kind,
      keys,
      fresh: options.fresh !== '0',
      brokenToo: options.broken === '1',
      removeToo: options.remove === '1',
      steps: Array.from({ length: 6 + r.int(35) }, () => step(r)),
    }
  },
  async run(core, { kind, keys, steps, fresh, brokenToo, removeToo }) {
    await settle()
    core.context.reset()
    const name = `p${++programs}`
    const isAsync = kind.startsWith('async')
    const live = !kind.toLowerCase().includes('quiet')
    clock += 1e7
    const model = keys.map(() => null) // the records that must be in the storage
    const pushEvent = (event) =>
      world.tabs.forEach((tab) => tab !== current && tab.events.push(event))
    const storage = makeStorage(pushEvent)
    const record = (value, version, time) => ({
      data: value,
      version,
      to: Math.min(clock + (time ?? Infinity), Number.MAX_SAFE_INTEGER),
    })
    keys.forEach((config, k) => {
      if (config.saved === 'none') return
      const rec = record(
        [100 + k],
        config.saved === 'old' ? 0 : config.versions[0],
        config.saved === 'expired' ? -1 : config.time,
      )
      model[k] = rec
      storage.data.set(
        `k${k}`,
        JSON.stringify({ ...rec, id: 1, timestamp: clock - 5000 }),
      )
    })
    const isRecord = (rec) =>
      rec && typeof rec === 'object' && 'to' in rec && 'version' in rec
    // What a tab shows for a record, or `undefined` if it must ignore it.
    const decode = (rec, k, t) => {
      if (!isRecord(rec) || rec.to < clock) return undefined
      if (rec.version === keys[k].versions[t]) return rec.data
      return keys[k].migration ? [...rec.data, 'migrated'] : undefined
    }
    const inTab = (t, cb) => {
      const before = current
      current = world.tabs[t]
      try {
        return cb(current)
      } finally {
        current = before
      }
    }
    const openTab = (t) => {
      const reads = []
      const base = {
        name: `${name}.tab${t}`,
        get: ({ key }) => {
          const answer = () => {
            const text = storage.getItem(key)
            return text ? JSON.parse(text) : null
          }
          return new Promise((resolve, reject) =>
            reads.push(() => {
              try {
                resolve(answer())
              } catch (error) {
                reject(error)
              }
            }),
          )
        },
        set: async ({ key }, rec) => storage.setItem(key, JSON.stringify(rec)),
        clear: async ({ key }) => storage.removeItem(key),
        subscribe: ({ key }, cb) => {
          const listener = (event) => {
            if (event.key !== key) return
            if (event.newValue === null) return cb(null)
            try {
              const rec = JSON.parse(event.newValue)
              if (core.isPersistRecord(rec)) cb(rec)
            } catch {}
          }
          current.listeners.add(listener)
          return () =>
            world.tabs.forEach((tab) => tab.listeners.delete(listener))
        },
      }
      const withStorage = isAsync
        ? core.reatomPersist(base)
        : core.reatomPersistWebStorage(base.name, storage)
      const tab = { listeners: new Set(), events: [], reads, atoms: [] }
      tab.atoms = keys.map((config, k) => ({
        target: core
          .atom(() => [], `${name}.tab${t}.k${k}`)
          .extend(
            withStorage({
              key: `k${k}`,
              version: config.versions[t],
              subscribe: live,
              ...(config.time && { time: config.time }),
              ...(config.migration && {
                migration: (rec) => [...rec.data, 'migrated'],
              }),
            }),
          ),
        value: undefined,
        off: null,
        loading: false,
      }))
      world.tabs[t] = tab
    }
    openTab(0)
    openTab(1)

    // The first access of an atom reads the storage.
    const init = (t, k) => {
      const atom = world.tabs[t].atoms[k]
      if (atom.value !== undefined) return atom
      atom.value = []
      if (isAsync) atom.loading = true
      else {
        const value = decode(model[k], k, t)
        atom.hasRecord = !!value
        atom.value = value ?? []
      }
      // An expired record is removed by the web storage itself.
      if (!isAsync && isRecord(model[k]) && model[k].to < clock) model[k] = null
      return atom
    }
    const write = (t, k, value) => {
      const atom = init(t, k)
      if (Object.is(atom.value, value)) return
      atom.value = value
      atom.loading = false
      atom.hasRecord = true
      // The web storage removes an expired record when it is read.
      if (!isAsync && isRecord(model[k]) && model[k].to < clock) model[k] = null
      model[k] = record(value, keys[k].versions[t], keys[k].time)
    }
    // An atom without a subscriber gets no events. Its next write or subscriber
    // must start from the record of the storage, else it undoes the other tab.
    const refresh = (t, k) => {
      const atom = init(t, k)
      if (atom.off || !live || isAsync || !fresh) return atom
      deliver(t)
      const rec = model[k]
      if (rec === null) atom.value = atom.hasRecord ? [] : atom.value
      else atom.value = decode(rec, k, t) ?? atom.value
      return atom
    }
    const check = () => {
      for (const [t, tab] of world.tabs.entries())
        for (const [k, atom] of tab.atoms.entries()) {
          if (atom.value === undefined || atom.loading) continue
          same(
            `tab ${t} shows`,
            inTab(t, () => core.peek(atom.target)),
            atom.value,
          )
          if (atom.off) same(`tab ${t} subscriber`, atom.last, atom.value)
        }
      keys.forEach((_, k) => {
        const text = storage.data.get(`k${k}`)
        let rec = null
        try {
          rec = text ? JSON.parse(text) : null
        } catch {
          rec = text
        }
        // An expired record can already be removed by a read.
        if (isRecord(rec) && rec.to < clock) rec = null
        const wanted =
          isRecord(model[k]) && model[k].to < clock ? null : model[k]
        const view = (value) =>
          isRecord(value) ? [value.data, value.version, value.to] : value
        same('stored record', view(rec), view(wanted))
      })
    }
    const deliver = (t) => {
      const tab = world.tabs[t]
      inTab(t, () => {
        for (const event of tab.events.splice(0)) {
          totals.events++
          ;[...tab.listeners].forEach((listener) => listener(event))
          const k = Number(event.key.slice(1))
          const atom = tab.atoms[k]
          if (!atom.off || !live) continue
          if (event.newValue === null) {
            atom.value = []
            atom.loading = false
            continue
          }
          let rec
          try {
            rec = JSON.parse(event.newValue)
          } catch {
            continue
          }
          if (!core.isPersistRecord(rec)) continue
          if (atom.written > rec.timestamp) continue // an own later write wins
          const value = decode(rec, k, t)
          if (value) ((atom.value = value), (atom.loading = false))
        }
      })
    }
    const answer = (t) => {
      for (const give of world.tabs[t].reads.splice(0)) give()
      for (const [k, atom] of world.tabs[t].atoms.entries()) {
        if (!atom.loading) continue
        atom.loading = false
        atom.value = decode(model[k], k, t) ?? atom.value
      }
    }
    for (const [i, { op, tab: t, key: k, v, g }] of steps.entries()) {
      totals.steps++
      clock += 2
      const tab = world.tabs[t]
      const { target } = tab.atoms[k]
      try {
        switch (op) {
          case 'read':
            init(t, k)
            inTab(t, () => core.peek(target))
            break
          case 'set':
          case 'init': {
            const value = op === 'init' ? [] : [v]
            write(t, k, value)
            tab.atoms[k].written = clock
            inTab(t, () => target.set(value))
            break
          }
          case 'append': {
            const atom = refresh(t, k)
            if (atom.loading) {
              // The result depends on the answer, so it only reads.
              inTab(t, () => core.peek(target))
              break
            }
            const isExpired = isRecord(model[k]) && model[k].to < clock
            const seen = atom.value
            atom.written = clock
            inTab(t, () => target.set((list) => [...list.slice(-2), v]))
            // An open page can keep a value after its record has expired, or drop it.
            const real = show(inTab(t, () => core.peek(target)))
            // An event can still be on its way, but the storage is already newer.
            const newer = atom.off && decode(model[k], k, t)
            const after = (value) => show([...value.slice(-2), v])
            if (isExpired && real === show([v])) atom.value = []
            else atom.value = newer && real === after(newer) ? newer : seen
            write(t, k, [...atom.value.slice(-2), v])
            break
          }
          case 'on': {
            const atom = refresh(t, k)
            if (atom.off) break
            await settle()
            atom.off = inTab(t, () => {
              const off = target.subscribe((value) => (atom.last = value))
              core.notify() // the listener belongs to this tab
              return off
            })
            await settle()
            check()
            break
          }
          case 'off':
            tab.atoms[k].off?.()
            tab.atoms[k].off = null
            await settle()
            break
          case 'deliver':
            await settle()
            deliver(t)
            await settle()
            check()
            break
          case 'answer':
            await settle()
            answer(t)
            await settle()
            await settle()
            check()
            break
          case 'tick':
            await settle()
            if (!isAsync || !world.tabs.some((each) => each.reads.length))
              check()
            break
          case 'wait':
            clock += 400
            break
          case 'expire':
            clock += 1500
            break
          case 'reload':
            await settle()
            tab.atoms.forEach(({ off }) => off?.())
            await settle()
            openTab(t)
            for (const key of keys.keys())
              (init(t, key),
                inTab(t, () => core.peek(world.tabs[t].atoms[key].target)))
            if (!isAsync) check()
            break
          case 'remove':
            // A tab that wrote the value ignores the removal, see the report.
            if (!removeToo) break
            if (storage.data.has(`k${k}`))
              (inTab(t, () => storage.removeItem(`k${k}`)), (model[k] = null))
            break
          case 'garbage': {
            // An atom with a `migration` throws for it, see the report.
            if (keys[k].migration && !brokenToo) break
            inTab(t, () => storage.setItem(`k${k}`, GARBAGE[g]))
            try {
              model[k] = JSON.parse(GARBAGE[g])
            } catch {
              model[k] = GARBAGE[g] || null
            }
            break
          }
        }
      } catch (error) {
        error.where = `step ${i} ${op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    await settle()
    for (const t of world.tabs.keys()) (deliver(t), answer(t))
    await settle()
    await settle()
    check()
    world.tabs.forEach((tab) => tab.atoms.forEach(({ off }) => off?.()))
    await settle()
    // One listener for the whole storage may stay.
    if (world.tabs.some((tab) => tab.listeners.size > (isAsync ? 0 : 1)))
      throw new Mismatch('a tab listens to the storage without a subscriber')
  },
  isUnexpected: (error) => error?.name !== 'AbortError',
  stats() {
    const result = { ...totals }
    totals.steps = totals.writes = totals.events = 0
    return result
  },
  faults: [
    {
      name: 'an older event of the other tab wins',
      edits: [['if (cached && cached.timestamp > rec.timestamp) return;', '']],
    },
    {
      name: 'a write uses the version of the old record',
      edits: [
        [
          'to: Math.min(timestamp + time, Number.MAX_SAFE_INTEGER),\n            version',
          'to: Math.min(timestamp + time, Number.MAX_SAFE_INTEGER),\n            version: version - 1',
        ],
      ],
    },
    {
      name: 'the listener of the storage stays',
      edits: [
        [
          'return () => globalThis.removeEventListener?.("storage", handler, false);',
          'return () => {};',
        ],
      ],
    },
  ],
}

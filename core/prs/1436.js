import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'

const DAY = 24 * 60 * 60 * 1000
const record = () => ({
  data: 'dark',
  id: 1,
  timestamp: Date.now(),
  version: 0,
  to: Date.now() + DAY,
})

/** Reads a stored value that expires in one day. The atom keeps new values for 7 days. */
const read = (isAsync) => async ({ atom, reatomPersist }) => {
  let stored = record()
  const deadline = stored.to
  let writes = 0
  const withStorage = reatomPersist({
    name: `demo-${isAsync}`,
    get: () => (isAsync ? Promise.resolve(stored) : stored),
    set: (_, next) => {
      writes++
      stored = next
    },
  })
  const theme = atom('light', 'theme').extend(
    withStorage({ key: 'theme', time: 7 * DAY }),
  )
  theme()
  await tick()
  const kept = stored.to === deadline
  const loaded = theme() === 'dark'
  const ok = loaded && writes === 0 && kept
  return {
    value: `${writes} ${writes === 1 ? 'write' : 'writes'}, expiry ${kept ? 'unchanged' : 'changed'}`,
    ok,
    text: ok ? 'right' : loaded ? 'the read was written back' : 'the value was not read',
  }
}

export default {
  title: 'Does opening the app extend the saved theme’s lifetime?',
  summary:
    'A stored value expires in one day, and the atom reads it once. The storage has no subscribe. A read must not write, and must not move the expiry date.',
  artifact: 'https://github.com/reatom/reatom/pull/1436/artifacts/1',
  builds: compareD157(
    't3/persist-bugs-write-back-and-cross-tab',
    '2179c2cb95f9bd9778b5e202b914a9d022b1a940',
    'b9a6ef02ae7992e86e6bbe53b1390409baa76f947523f583a0ca57aef821a674',
  ),
  scenarios: [
    { name: 'One read from an async storage', check: read(true) },
    { name: 'One read from a sync storage', check: read(false) },
    {
      name: 'The storage has “dark”, and the first access sets the default “light”',
      check({ atom, reatomPersist }) {
        let stored = record()
        const withStorage = reatomPersist({
          name: 'demo-reset',
          get: () => stored,
          set: (_, next) => {
            stored = next
          },
        })
        atom('light', 'theme').extend(withStorage('theme')).set('light')
        const ok = stored.data === 'light'
        return {
          value: `the storage has “${stored.data}”`,
          ok,
          text: ok ? 'right' : 'the change was lost, “dark” comes back after a reload',
        }
      },
    },
    {
      name: 'Upgrade a saved 7 to 70, then to 71 on the next launch',
      async check({ atom, reatomPersist }) {
        let stored = { ...record(), version: 1, data: 7 }
        const deadline = stored.to
        const writes = []
        const launch = (version, migration) => {
          const persist = reatomPersist({
            name: 'upgrade-' + version,
            get: () => stored,
            set(_, next) { writes.push(next.version); stored = next },
          })
          return atom(0).extend(persist({ key: 'total', version, migration, subscribe: false, time: 7 * DAY }))()
        }
        const second = launch(2, (r) => r.data * 10)
        await tick()
        const kept = stored.to === deadline
        const third = launch(3, (r) => r.version === 2 ? r.data + 1 : 0)
        await tick()
        const same = kept && stored.to === deadline
        return {
          value: second + ' → ' + third + ' · expiry ' + (same ? 'kept' : 'changed'),
          ok: same && second === 70 && third === 71 && stored.data === 71 && writes.join() === '2,3',
          text: 'Saved versions ' + (writes.join(', ') || 'none'),
        }
      },
    },
    {
      name: 'Reset before the async read finishes',
      group: { area: 'Known limit of #1436', expanded: true },
      async check({ atom, reatomPersist }) {
        let stored = record()
        const persist = reatomPersist({
          name: 'async-reset', get: async () => stored, set: (_, next) => { stored = next },
        })
        atom('light').extend(persist('theme')).set('light')
        await tick()
        return { value: stored.data, ok: stored.data === 'light', text: 'expected light' }
      },
    },
  ],
}

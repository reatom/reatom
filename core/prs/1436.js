import { v1001 } from '../builds.js'

const DAY = 24 * 60 * 60 * 1000
const pause = () => new Promise((resolve) => setTimeout(resolve, 10))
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
  await pause()
  const days = Math.round((stored.to - Date.now()) / DAY)
  const loaded = theme() === 'dark'
  const ok = loaded && writes === 0 && days === 1
  return {
    value: `${writes} ${writes === 1 ? 'write' : 'writes'}, expires in ${days} ${days === 1 ? 'day' : 'days'}`,
    ok,
    text: ok ? 'right' : loaded ? 'the read was written back' : 'the value was not read',
  }
}

export default {
  title: 'Persist: a read is not a write',
  summary:
    'A stored value expires in one day, and the atom reads it once. The storage has no subscribe. A read must not write, and must not move the expiry date.',
  artifact: 'https://github.com/reatom/reatom/pull/1436/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/persist-bugs-write-back-and-cross-tab',
      commit: 'a796d714ab37e9a538225c78a4abe5aa51fb0dad',
      packages: {
        '@reatom/core': 'e6a5b03564651480313a8aa9b833213303f8022ebdc3455396eb0fdade23c40a',
      },
    },
  ],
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
  ],
}

import { v1001 } from '../builds.js'

/** Opening a dialog also stores its size. `flush` publishes the size at once. */
function app({ atom, notify }, flush) {
  const dialog = atom(0, 'dialog')
  const size = atom(0, 'size')
  let runs = 0
  const stops = [
    dialog.subscribe((id) => {
      if (!id) return
      runs++
      flush(() => size.set(id * 100), runs)
    }),
    size.subscribe(() => {}),
  ]
  return {
    open() {
      runs = 0
      dialog.set((id) => id + 1)
      notify()
      return runs
    },
    size,
    stop: () => stops.forEach((stop) => stop()),
  }
}

const viaBatch =
  ({ batch }) =>
  (write) =>
    batch(write, true)
// The second call comes from the layout effect of the dialog, which runs once.
const viaNotify =
  ({ notify }) =>
  (write, run) => {
    write()
    if (run === 1) notify()
  }
const later = () => (write) => write()

/** Opens the dialog and keeps the reported stack overflow out of the console. */
function openQuietly({ open }) {
  const { error, log } = console
  console.error = console.log = () => {}
  try {
    return open()
  } finally {
    Object.assign(console, { error, log })
  }
}

const check = (how) => (core) => {
  const model = app(core, how(core))
  const runs = openQuietly(model)
  model.stop()
  return {
    value: `${runs} ${runs === 1 ? 'run' : 'runs'}`,
    ok: runs === 1,
    text: runs === 1 ? 'right' : 'should be 1 run',
  }
}

export default {
  title: 'A subscriber that runs again and again',
  summary:
    'One change opens a dialog, and its subscriber publishes the size at once. “Before” runs the subscriber until the stack is full.',
  artifact: 'https://github.com/reatom/reatom/pull/1451/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/nested-notify',
      commit: '1bb098ade8dab81b116426b07eaf3aebbae97375',
      packages: { '@reatom/core': 'd4506da7073d67b77430a241d92cfc75134743c2e8b4ca6996993bb476f072e7' },
    },
  ],
  demoOrder: ['Open the dialog'],
  demo(core, _, root) {
    const model = app(core, viaBatch(core))
    root.textContent = 'The dialog is closed'
    return {
      steps: {
        'Open the dialog': () => {
          const runs = openQuietly(model)
          root.textContent = `The subscriber ran ${runs} ${runs === 1 ? 'time' : 'times'}`
        },
      },
      stop: model.stop,
    }
  },
  scenarios: [
    { name: 'The subscriber writes with batch(…, true)', check: check(viaBatch) },
    { name: 'A layout effect inside flushSync calls notify()', check: check(viaNotify) },
    { name: 'The subscriber only writes', check: check(later) },
  ],
}

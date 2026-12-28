import { compareD157 } from '../embedded.js'

/** Opening a dialog also stores its size. `flush` publishes the size at once. */
function app({ atom, notify }, flush) {
  const dialog = atom(0, 'dialog')
  const size = atom(0, 'size')
  let runs = 0
  const stops = [
    dialog.subscribe((id) => {
      if (!id) return
      runs++
      if (runs < 10) flush(() => size.set(id * 100), runs)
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

const check = (how) => (core) => {
  const model = app(core, how(core))
  const runs = model.open()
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
    'One change opens a dialog, and its subscriber publishes the size at once. The demo stops nested writes after ten runs to protect the page.',
  artifact: 'https://github.com/reatom/reatom/pull/1451/artifacts/1',
  builds: compareD157(
    'fix/nested-notify',
    '6a99c1a103bf46f7e735a16382b651e46c961894',
    'd4506da7073d67b77430a241d92cfc75134743c2e8b4ca6996993bb476f072e7',
  ),
  demoOrder: ['Open the dialog'],
  demo(core, _, root) {
    const model = app(core, viaBatch(core))
    root.textContent = 'The dialog is closed'
    return {
      steps: {
        'Open the dialog': () => {
          const runs = model.open()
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
    {
      name: 'A new task added after a nested notification',
      check({ atom, notify }) {
        const open = atom(false), rows = atom(0)
        let seen = 0, entered = false
        const off = open.subscribe((value) => {
          if (!value || entered) return
          entered = true
          notify()
          rows.set(1)
        })
        const stop = rows.subscribe((n) => { seen = n })
        open.set(true)
        notify()
        stop()
        off()
        return { value: seen + (seen === 1 ? ' row shown' : ' rows shown'), ok: seen === 1 }
      },
    },
    {
      name: 'Save 1, 2 and 3 with a nested flush',
      group: { area: 'Known limit of #1451', expanded: true },
      check({ effect, atom, action, batch, notify }) {
        const added = atom(false), save = action((n) => n), seen = []
        const watcher = effect(() => { if (added()) save(2) })
        const off = save.subscribe((n) => {
          seen.push(n)
          if (seen.length === 1) batch(() => save(3), true)
        })
        save(1)
        added.set(true)
        notify()
        off()
        watcher.unsubscribe()
        return { value: seen.join(', '), ok: seen.join() === '1,2,3', text: 'expected 1, 2, 3' }
      },
    },
  ],
}

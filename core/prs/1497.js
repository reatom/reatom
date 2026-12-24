import { compare } from '../embedded.js'
import { element } from '../demo.js'

// Advance only this iframe's clock. Restore it before the event loop can
// deliver another tick, including one from the interactive countdown.
function countdown({ reatomTimer, notify }, read) {
  const original = Date.now
  let now = 1000
  const timer = reatomTimer()
  try {
    Date.now = () => now
    timer.start(3000)
    now += 200
    timer.pause()
    notify()
    const paused = timer.remains()
    now += 300
    const waiting = timer.remains()
    timer.resume()
    notify()
    return read(paused, waiting, timer.remains())
  } finally {
    Date.now = original
    timer.stop()
  }
}

export default {
  title: 'Does the countdown gain time when it resumes?',
  summary:
    'Press Pause, wait a second, then press Resume. The buttons control both timers. The last reading stays visible after the next tick. Start again resets both timers to 30 seconds. No release includes reatomTimer yet.',
  artifact: 'https://github.com/reatom/reatom/pull/1497/artifacts/1',
  builds: compare(
    'fix/timer-resume',
    'packages/core/c84212781c5f48eedb680c5955317fcf6fe8206e/index.js.gz',
    'aa492f86c1d3244392e964fbec55c4cb0f0e54b652188d9345bc49bfbe7c8727',
  ),
  demoHeight: '10rem',
  demoOrder: ['Pause', 1200, 'Resume'],
  demo({ reatomTimer, notify }, _, root) {
    const timer = reatomTimer({ interval: 100 })
    const clock = element('strong', { style: 'font-variant-numeric: tabular-nums' })
    const reading = element('div', { className: 'banner busy' }, 'Waiting for Pause')
    root.replaceChildren(element('div', { className: 'card' }, clock), reading)
    const display = () => {
      clock.textContent = `${(timer.remains() / 1000).toFixed(2)} s · ${timer.status()}`
    }
    timer.start(30_000)
    const off = timer.remains.subscribe(display)
    let paused
    return {
      steps: {
        Pause() {
          if (!timer.isRunning()) return
          timer.pause()
          notify()
          paused = timer.remains()
          display()
          reading.className = 'banner busy'
          reading.textContent = `Paused at ${paused} ms`
        },
        Resume() {
          if (!timer.isPaused()) return
          timer.resume()
          notify()
          const resumed = timer.remains()
          display()
          reading.className = resumed === paused ? 'banner' : 'banner failed'
          reading.textContent = `${paused} → ${resumed} ms · ${resumed === paused ? 'unchanged' : `gained ${resumed - paused} ms`}`
        },
      },
      stop() {
        off()
        timer.stop()
      },
    }
  },
  scenarios: [
    {
      name: 'Pause after 200 ms of a 3 s countdown',
      check: (core) => countdown(core, (paused) => ({ value: `${paused} ms`, ok: paused === 2800 })),
    },
    {
      name: 'Wait 300 ms while paused',
      check: (core) => countdown(core, (_, waiting) => ({ value: `${waiting} ms`, ok: waiting === 2800 })),
    },
    {
      name: 'Resume before the next tick',
      check: (core) => countdown(core, (paused, _, resumed) => ({
        value: `${resumed} ms`,
        ok: resumed === paused && paused === 2800,
      })),
    },
  ],
  notes: [
    'The table uses a controlled clock for the same pause on both sides. The live countdown above uses the real clock. Its jump depends on the pause length and the time of the last tick.',
  ],
}

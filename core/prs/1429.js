import { v1001 } from '../builds.js'

const LEVELS = 25

/** Computed n reads computeds n−1 and n−2, and each of them has a subscriber. */
function sharedGraph({ atom, computed }) {
  const levels = [atom(0, 'l0'), atom(0, 'l1')]
  for (let i = 2; i < LEVELS; i++) {
    const [a, b] = [levels[i - 1], levels[i - 2]]
    levels.push(computed(() => a() + b(), `l${i}`))
  }
  for (const level of levels) level.subscribe()
  return levels.at(-1)
}

/**
 * Calls `operation` n times inside a computed that reads the graph. Each batch also
 * has one update of the graph, a few µs. It is less than 0.1% of a batch.
 */
const inside = (operation) => (core) => {
  const last = sharedGraph(core)
  const call = operation(core)
  const start = core.atom(0, 'start')
  let count = 0
  core
    .computed(() => {
      last()
      for (let i = 0; i < count; i++) call()
      return start()
    }, 'reader')
    .subscribe()
  return (n) => {
    count = n
    start.set(start() + 1)
    core.notify()
    count = 0
  }
}

export default {
  title: 'wrap and variable lookup on shared dependencies',
  summary: `The graph has ${LEVELS} levels. Each computed reads the two before it, so the number of paths grows exponentially, but the number of frames does not.`,
  state: 'This pull request is closed: the maintainer already had the same fix.',
  artifact: 'https://github.com/reatom/reatom/pull/1429/artifacts/2',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/variable-find-shared-frames',
      commit: '2740ea5688b201555398a7ed8d5e9ce23fccf088',
      packages: { '@reatom/core': '125c09060f1a7da25775e9eebee53e98d69a50989d4ece650289f752e7e29cc8' },
    },
  ],
  scenarios: [
    {
      name: `Visits in one lookup. ${LEVELS + 1} frames exist: the levels and the reader`,
      check(core) {
        const last = sharedGraph(core)
        const probe = core.variable('probe')
        let visits = 0
        core.computed(() => {
          last()
          probe.find(() => {
            visits++
          })
        }, 'reader')()
        const ok = visits === LEVELS + 1
        return {
          value: visits.toLocaleString('en'),
          ok,
          text: ok ? 'each frame once' : 'the same frames again and again',
        }
      },
    },
    { name: 'One wrap() call', time: inside(({ wrap }) => () => wrap(() => {})) },
    {
      name: 'One variable.get() without a value',
      time: inside(({ variable }) => {
        const probe = variable('probe')
        return () => probe.get()
      }),
    },
  ],
  notes: [
    'The pull request does not fix graphs without subscribers. There, each read creates new frames, and the lookup is still exponential.',
  ],
}

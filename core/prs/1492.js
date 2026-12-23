import { v1001 } from '../builds.js'
import { draw } from '../demo.js'

/** The example from the documentation of `withTap`. */
function createCounter({ atom, withTap }) {
  const lines = []
  const counter = atom(0, 'counter').extend(
    withTap((target, state, prevState) =>
      lines.push(`${target.name} changed from ${prevState} to ${state}`),
    ),
  )
  return { counter, lines }
}

/** The same for an action. Its state is the list of its calls. */
function createAction({ action, withTap }) {
  const lines = []
  const add = action((n) => n, 'add').extend(
    withTap((target, state, prevState) =>
      lines.push(`${target.name}: ${prevState.length} calls to ${state.length}`),
    ),
  )
  return { add, lines }
}

const result = (lines, expected) => {
  const value = lines.join()
  const ok = value === expected
  return { value, ok, text: ok ? 'right' : 'the two states are in the wrong places' }
}

export default {
  title: '“withTap” passes the old state as the new one',
  summary:
    'The example from the documentation: a log of each change. Its callback is (target, state, prevState). Press “Add one”: “Before” logs the opposite of what happens.',
  artifact: 'https://github.com/reatom/reatom/pull/1492/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/with-tap-order',
      commit: '1d5bab47068b73bc68f253c757a0617c0a1332e3',
      packages: {
        '@reatom/core': 'dbdb0135e4499acb2ce088bc98ce1298a2621e397f8652e8923e77b5bc8ba552',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Add one'],
  demo(core, _, root) {
    root.replaceChildren()
    return draw(core, root, () => {
      const { counter, lines } = createCounter(core)
      return {
        view() {
          const count = counter()
          const last = lines.at(-1)
          return {
            status: `Counter: ${count}`,
            isOk: !last || last === `counter changed from ${count - 1} to ${count}`,
            text: `Log: ${last ?? 'empty'}`,
          }
        },
        steps: { 'Add one': () => counter.set((count) => count + 1) },
      }
    })
  },
  scenarios: [
    {
      name: 'An atom',
      check(core) {
        const { counter, lines } = createCounter(core)
        counter.set(1)
        return result(lines, 'counter changed from 0 to 1')
      },
    },
    {
      name: 'An action',
      check(core) {
        const { add, lines } = createAction(core)
        add(1)
        return result(lines, 'add: 0 calls to 1')
      },
    },
  ],
  notes: [
    'This changes behaviour. An extension that already uses the order of “Before” must swap its two arguments.',
  ],
}

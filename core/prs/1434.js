import { v1001, withReact } from '../builds.js'

const pause = () => new Promise((resolve) => setTimeout(resolve, 100))

/** The component shows atom A. Tab B never loads, so its transition stays pending. */
function app({ atom, clearStack, context }, { React, createRoot, reatomReact }, element) {
  clearStack()
  const { createElement: h, Fragment, Suspense, startTransition, use, useState } = React
  const { reatomComponent, reatomContext } = reatomReact
  const frame = context.start()
  const atoms = { A: atom('A0', 'A'), B: atom('B0', 'B') }
  const never = new Promise(() => {})
  let count = 0
  let setTab

  const View = reatomComponent(({ id }) => h('output', {}, atoms[id]()), 'View')
  const Page = ({ id }) => {
    if (id === 'B') use(never)
    return null
  }
  const App = () => {
    const [id, setId] = useState('A')
    setTab = setId
    return h(
      Fragment,
      {},
      'On screen: ',
      h(View, { id }),
      h(Suspense, {}, h(Page, { id })),
    )
  }
  const root = createRoot(element)
  root.render(h(reatomContext.Provider, { value: frame }, h(App)))
  return {
    steps: {
      'Change atom A': () => frame.run(() => atoms.A.set(`A${++count}`)),
      'Open tab B (stays pending)': () => startTransition(() => setTab?.('B')),
      'Go back to tab A': () => setTab?.('A'),
    },
    screen: () => element.querySelector('output')?.textContent,
    stop: () => root.unmount(),
  }
}

/** Presses the buttons in order and compares the screen with atom A. */
const press = (names, expected) => async (core, libs) => {
  const { steps, screen, stop } = app(core, libs, document.createElement('div'))
  await pause()
  for (const name of names) {
    steps[name]()
    await pause()
  }
  const value = screen()
  stop()
  return { value, ok: value === expected, text: value === expected ? 'right' : `stale, atom A is ${expected}` }
}
const change = 'Change atom A'
const open = 'Open tab B (stays pending)'
const back = 'Go back to tab A'

export default {
  title: 'React: the visible component keeps its updates during a transition',
  summary:
    'The buttons control both sides. Press “Change atom A”, “Open tab B”, and “Change atom A” again: “Before” keeps the old value.',
  artifact: 'https://github.com/reatom/reatom/pull/1434/artifacts/1',
  builds: [
    { label: 'Before', ...withReact(v1001['4d324083']) },
    {
      label: 'This PR',
      branch: 't3/verify-react-tla-stateful-hook',
      commit: '8d0766236769fdf05534e0c2e2a5ec738f930f8e',
      packages: {
        '@reatom/core': 'f45a6b9855d66193855f8abd9d43603759cb6724eba3fcba61c9eb0cb3b1321b',
        '@reatom/react': 'ec9e63a54253e62d0b4d394418ca22ae3e15c38fc2dcaf172cad59dadfc45a62',
      },
    },
  ],
  demoOrder: [change, open, change, back, change],
  demo: app,
  scenarios: [
    { name: 'No transition: change A', check: press([change], 'A1') },
    { name: 'Tab B is pending: change A', check: press([change, open, change], 'A2') },
    { name: 'Tab B was abandoned: change A', check: press([change, open, change, back, change], 'A3') },
  ],
  notes: ['Both sides use react and react-dom 19.3.1 with scheduler 0.28.0.'],
}

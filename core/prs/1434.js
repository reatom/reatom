import { compareD157 } from '../embedded.js'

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

// The status badge reads the effect. The autosave itself belongs to the editor.
const autosave = (hide) => async (
  { atom, context, effect, notify },
  { React, createRoot, reatomReact: { reatomComponent, reatomContext } },
) => {
  const frame = context.start()
  const draft = atom('A', 'draft')
  const saved = []
  const save = frame.run(() => effect(() => {
    const value = draft()
    saved.push(value)
    return value
  }, 'saveDraft'))
  const h = React.createElement
  const Badge = reatomComponent(({ visible }) => h('b', null, visible ? save() : 'hidden'))
  const element = document.createElement('div')
  const root = createRoot(element)
  const render = async (visible) => {
    root.render(h(reatomContext.Provider, { value: frame }, h(Badge, { visible })))
    await pause()
  }
  const edit = async (letter) => {
    frame.run(() => {
      draft.set(letter)
      notify()
    })
    await pause()
  }
  try {
    await render(true)
    await edit('B')
    if (hide) {
      await render(false)
      if (element.textContent !== 'hidden') throw Error('Status is still visible')
    }
    await edit('C')
    await edit('D')
    const value = saved.join('')
    return { value: 'Saved ' + value, ok: value === 'ABCD', text: 'Expected ABCD' }
  } finally {
    root.unmount()
    frame.run(() => save.unsubscribe())
  }
}

export default {
  title: 'React: the visible component keeps its updates during a transition',
  summary:
    'The buttons control every build. Press “Change atom A”, “Open tab B”, and “Change atom A” again: v1001 keeps the old value.',
  artifact: 'https://github.com/reatom/reatom/pull/1434/artifacts/1',
  builds: compareD157(
    't3/verify-react-tla-stateful-hook',
    'bcfc0660698c427755a28dc890567698b3f5034e',
    '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c',
  ).map((side, i) => ({
    ...side,
    built: {
      ...side.built,
      '@reatom/react': {
        file: `packages/react/${side.commit}/browser.js.gz`,
        sha256: i === 0
          ? 'a72bf8c8f5cf04c967084db6709de17a8ac27c10e994815fa5e289eb720562c4'
          : 'cfb306adb8af3a1def95fc40b8cf10237ed5b99508965e8a34b90ef07c558fd0',
      },
    },
  })),
  libs: ['@reatom/react'],
  demoOrder: [change, open, change, back, change],
  demo: app,
  scenarios: [
    { name: 'Hide the autosave status after B, then type C and D', check: autosave(true) },
    { name: 'Keep the autosave status visible through D', check: autosave(false) },
    { name: 'No transition: change A', check: press([change], 'A1') },
    { name: 'Tab B is pending: change A', check: press([change, open, change], 'A2') },
    { name: 'Tab B was abandoned: change A', check: press([change, open, change, back, change], 'A3') },
  ],
  notes: [
    'The base and PR use react and react-dom 19.3.1 with scheduler 0.28.0.',
    'The autosave effect keeps a local log of edits. Hiding the status badge should let the editor continue saving C and D.',
  ],
}

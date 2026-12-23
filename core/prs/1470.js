import { sameCore, v1001 } from '../builds.js'

const base = v1001['4d324083']
const pause = () => new Promise((resolve) => setTimeout(resolve, 50))

/** An input that is bound to an atom through a signal. */
function form({ atom, context }, { h, render, toPreact }, root, own = true) {
  const frame = own ? context.start() : context()
  const name = atom('Ann', 'name')
  frame.run(() =>
    render(
      h(
        'label',
        {},
        'Name ',
        h('input', {
          value: toPreact(name),
          onInput: (event) => {
            toPreact(name).value = event.currentTarget.value
          },
        }),
      ),
      root,
    ),
  )
  const input = root.querySelector('input')
  return {
    load: () => frame.run(() => name.set('Maria')),
    type() {
      input.value = 'Eve'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    },
    shown: () => input.value,
    stored: () => frame.run(name),
    stop: () => render(null, root),
  }
}

const check = (step, read, right, own) => async (core, libs) => {
  const root = document.createElement('div')
  const model = form(core, libs, root, own)
  await pause()
  model[step]()
  await pause()
  const value = model[read]()
  model.stop()
  const ok = value === right
  return { value, ok, text: ok ? 'right' : `should be “${right}”` }
}

export default {
  title: 'A Preact input does not follow its atom in a context of its own',
  summary:
    'The input is bound with toPreact(name), and the app has its own context. Press “Load the profile”: the atom becomes Maria, but the input of “Before” still shows Ann. You can also type in each input.',
  artifact: 'https://github.com/reatom/reatom/pull/1470/artifacts/1',
  libs: ['@reatom/preact/signal', '@preact/signals', 'preact'],
  builds: [
    {
      label: 'Before',
      ...base,
      built: {
        '@reatom/preact/signal': {
          file: 'packages/preact/4d32408397d8c219f8b9357d0972f1a9790a6cd6/signal.js',
          sha256: 'c555403f3c4c33107fda20b3d70b3ff42276b206d4f33e3abff3fecbcc9dcc4c',
        },
      },
    },
    {
      label: 'This PR',
      branch: 'fix/preact-signal-context',
      commit: 'c24932f8d4c51f962bdb1723d0b55d1681788157',
      ...sameCore(base),
      built: {
        '@reatom/preact/signal': {
          file: 'packages/preact/c24932f8d4c51f962bdb1723d0b55d1681788157/signal.js',
          sha256: '8806a15effd8e848ecf233beeaaa46ea1ecfc83ef75e21048bd9cff32cda97db',
        },
      },
    },
  ],
  demoHeight: '9rem',
  demoOrder: ['Load the profile', 'Type Eve'],
  demo(core, libs, root) {
    const place = Object.assign(document.createElement('div'), { className: 'card' })
    const atom = document.createElement('div')
    root.replaceChildren(place, atom)
    const model = form(core, libs, place)
    const show = () => {
      atom.textContent = `The atom: ${model.stored()}`
    }
    const showLater = () => setTimeout(show, 60)
    place.addEventListener('input', showLater)
    show()
    return {
      steps: {
        'Load the profile': () => {
          model.load()
          showLater()
        },
        'Type Eve': () => {
          model.type()
          showLater()
        },
      },
      stop: model.stop,
    }
  },
  scenarios: [
    { name: 'The atom changes, the input follows', check: check('load', 'shown', 'Maria') },
    { name: 'The user types, the atom follows', check: check('type', 'stored', 'Eve') },
    { name: 'The atom changes in the default context', check: check('load', 'shown', 'Maria', false) },
  ],
  notes: [
    'Limit of this pull request: one signal follows one context at a time. If two live parts of a page use different contexts, typing in the second one changes the state of the first one.',
    'Both sides use preact 10.29.8, @preact/signals 2.12.0 and @preact/signals-core 1.15.0.',
  ],
}

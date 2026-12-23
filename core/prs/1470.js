import { sameCore, v1001 } from '../builds.js'

const base = v1001['4d324083']
const pause = () => new Promise((resolve) => setTimeout(resolve, 50))

let defaultFrames

// The update of the input on the base throws. The page shows this error, so catch it here.
const errors = []
function catchError(event) {
  // Safari hides the text of an error in such a frame.
  if (!/missing async stack|^Script error/.test(event.message)) return
  event.preventDefault()
  errors.push('missing async stack')
}

/** An input that is bound to an atom through a signal. */
function form({ STACK, atom, clearStack, context, wrap }, { h, render, toPreact }, root, own = true) {
  addEventListener('error', catchError) // a second call changes nothing
  // An app with its own context removes the default one, as the setup guide shows.
  // The row about the default context puts it back.
  defaultFrames ??= STACK.slice()
  if (own) clearStack()
  else STACK.splice(0, STACK.length, ...defaultFrames)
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
          onInput: wrap((event) => {
            toPreact(name).value = event.currentTarget.value
          }, frame),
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

const check = (step, read, right, own = true) => async (core, libs) => {
  const root = document.createElement('div')
  const model = form(core, libs, root, own)
  await pause()
  errors.length = 0
  model[step]()
  await pause()
  const value = model[read]()
  const error = errors.length ? `, and the update throws “${errors[0]}”` : ''
  model.stop()
  if (!own) core.clearStack()
  const ok = value === right
  return { value, ok, text: (ok ? 'right' : `should be “${right}”`) + error }
}

export default {
  title: 'A Preact input does not follow its atom in a context of its own',
  summary:
    'The input is bound with toPreact(name), and the app has its own context. It removed the default one with clearStack(). Press “Load the profile”: the atom becomes Maria, but the input of “Before” still shows Ann, and its update throws an error. You can also type in each input.',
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
      commit: '378db1761d34d375089b38d6a862f13e954da612',
      ...sameCore(base),
      built: {
        '@reatom/preact/signal': {
          file: 'packages/preact/378db1761d34d375089b38d6a862f13e954da612/signal.js',
          sha256: '6f6e619b8abed303ab2939085e2601c90923888becb7a07c00b69aa9fc981f84',
        },
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Load the profile', 'Type Eve'],
  demo(core, libs, root) {
    const place = Object.assign(document.createElement('div'), { className: 'card' })
    const atom = document.createElement('div')
    root.replaceChildren(place, atom)
    const model = form(core, libs, place)
    const error = Object.assign(document.createElement('div'), { className: 'problem' })
    root.append(error)
    const show = () => {
      atom.textContent = `The atom: ${model.stored()}`
      error.textContent = errors.length ? `Error: ${errors.at(-1)}` : ''
    }
    const showLater = () => setTimeout(show, 60)
    place.addEventListener('input', showLater)
    show()
    return {
      steps: {
        'Load the profile': () => {
          errors.length = 0
          model.load()
          showLater()
        },
        'Type Eve': () => {
          errors.length = 0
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
    'Limit: without clearStack(), an app with its own context is not repaired. Its input still shows Ann on both sides.',
    'Limit: two live parts of a page with different contexts do not work with one signal, as before.',
    'Both sides use preact 10.29.8, @preact/signals 2.12.0 and @preact/signals-core 1.15.0.',
  ],
}

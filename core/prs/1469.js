import { sameCore, v1001 } from '../builds.js'

const base = v1001['4d324083']
const pause = () => new Promise((resolve) => setTimeout(resolve, 30))
let id = 0

// On the base, the element throws when it connects. The browser reports that error to
// the window. It belongs to the result, so keep it out of the console and show it.
let lastError
let connecting = false
globalThis.addEventListener?.('error', (event) => {
  if (!connecting) return
  event.preventDefault()
  lastError = event.message
})

/** An element that reads an atom in `render()`. */
function counter({ atom, context }, { LitElement, html, withReatomElement }) {
  const frame = context.start()
  const count = atom(1, 'count')
  const tag = `counter-${++id}`
  const element = frame.run(() => {
    customElements.define(
      tag,
      withReatomElement(
        class extends LitElement {
          render() {
            return html`Count: ${count()}`
          }
        },
      ),
    )
    return document.createElement(tag)
  })
  return {
    element,
    add: () => frame.run(() => count.set((n) => n + 1)),
    value: () => frame.run(count),
    connect(root) {
      connecting = true
      frame.run(() => root.append(element))
      connecting = false
    },
    text: () => element.shadowRoot.textContent,
  }
}

const check = (leaves) => async (core, libs) => {
  const model = counter(core, libs)
  model.connect(document.body)
  await pause()
  if (leaves) {
    model.element.remove()
    await pause()
    model.connect(document.body)
    await pause()
  }
  model.add()
  await pause()
  const text = model.text()
  model.element.remove()
  const ok = text === 'Count: 2'
  return { value: text, ok, text: ok ? 'right' : 'should be “Count: 2”' }
}

export default {
  title: 'A Lit element does not follow the atoms that it reads',
  summary:
    'A counter element reads an atom in render(). Press “Add one”: the atom changes, but the element of “Before” stays at 1. “Move the element” removes it from the page and adds it again. After that, “Before” works.',
  artifact: 'https://github.com/reatom/reatom/pull/1469/artifacts/1',
  libs: ['@reatom/lit', 'lit'],
  builds: [
    {
      label: 'Before',
      ...base,
      built: {
        '@reatom/lit': {
          file: 'packages/lit/4d32408397d8c219f8b9357d0972f1a9790a6cd6/index.js',
          sha256: '71beb0ca7fd1cfd937e2d5590de4c9fddd9218a9328e6e969ed2bfb2f0ffd082',
        },
      },
    },
    {
      label: 'This PR',
      branch: 'fix/lit-first-render',
      commit: '425dbac9bcfbe10bbf4147b5e66b39a01e47d5de',
      ...sameCore(base),
      built: {
        '@reatom/lit': {
          file: 'packages/lit/425dbac9bcfbe10bbf4147b5e66b39a01e47d5de/index.js',
          sha256: '37b0b1d955189a1c8f98dadb31dd91c8bfbbd0a31a754243dc93dceafc850c4e',
        },
      },
    },
  ],
  demoHeight: '12rem',
  demoOrder: ['Add one', 'Move the element', 'Add one'],
  demo(core, libs, root) {
    lastError = undefined
    const model = counter(core, libs)
    const place = Object.assign(document.createElement('div'), { className: 'card' })
    const atom = document.createElement('div')
    const error = Object.assign(document.createElement('small'), { className: 'problem' })
    root.replaceChildren(place, atom, error)
    const show = () => {
      atom.textContent = `The atom: ${model.value()}`
      error.textContent = lastError ? `Error of the element: ${lastError}` : ''
    }
    model.connect(place)
    setTimeout(show)
    return {
      steps: {
        'Add one': () => {
          model.add()
          show()
        },
        'Move the element': async () => {
          model.element.remove()
          await pause()
          model.connect(place)
        },
      },
      stop: () => model.element.remove(),
    }
  },
  scenarios: [
    { name: 'The atom changes', check: check(false) },
    { name: 'The element leaves the page and comes back, then the atom changes', check: check(true) },
  ],
  notes: ['Both sides use lit 2.8.0.'],
}

import { compareD157 } from '../embedded.js'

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
    'A counter element reads an atom in render(). Press “Add one”: the atom changes, but the element of v1001 stays at 1. “Move the element” removes it from the page and adds it again. After that, v1001 works.',
  artifact: 'https://github.com/reatom/reatom/pull/1469/artifacts/1',
  libs: ['@reatom/lit'],
  builds: compareD157(
    'fix/lit-first-render',
    '63d79238cc1ccc0bcc5032cd165d5c06f4043236',
    '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c',
    {
      'lit': [
        '7b5d16222d31be6add47ed80635c56a5ae9315d54d53082be6fbf3577d7003e9',
        '354c019ef14ba3403cc39230081da1dd0a4c5d91667e89d69ce026d2e3334578',
      ],
    },
  ),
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
  notes: ['All three builds use lit 2.8.0.'],
}

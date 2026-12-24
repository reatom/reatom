import { compareAdapters } from '../embedded.js'
import { element } from '../demo.js'

const limit = 20

// The two components deliberately use separate atoms. A render subscription
// would keep the click-only accessor up to date and hide the stale read.
function mount({ atom, notify, context }, solid, root, provided = false) {
  const count = atom(0)
  const submitted = atom(0)
  const frame = provided ? context.start() : null
  const run = (fn) => frame ? frame.run(fn) : fn()
  if (frame) run(() => count.set(7))
  const output = element('strong', {})
  const renderStatus = element('div', {})
  const clickStatus = element('div', { className: 'banner busy', style: 'margin-top: 0.6rem' }, 'Waiting for a click')
  const container = element('div', {})
  root.replaceChildren(renderStatus, container, clickStatus)
  let reads = 0
  let stopped = false
  let clicked
  let expected = 0

  function Counter() {
    const [value] = solid.useAtom(count)
    solid.insert(output, () => {
      // Returning without reading the accessor drops the tracking dependency.
      if (reads === limit) {
        stopped = true
        return 'stopped after 20 reads'
      }
      reads++
      return String(value())
    })
    return output
  }

  function Submit() {
    const [value] = solid.useAtom(submitted)
    return element('button', {
      textContent: 'Read on click',
      onclick() {
        clicked = value()
        clickStatus.className = clicked === expected ? 'banner' : 'banner failed'
        clickStatus.textContent = `Read ${clicked} · expected ${expected}`
      },
    })
  }

  const dispose = solid.render(() => {
    const submit = solid.createComponent(Submit, {})
    const counter = frame
      ? solid.createComponent(solid.reatomContext.Provider, {
          value: frame,
          get children() { return solid.createComponent(Counter, {}) },
        })
      : solid.createComponent(Counter, {})
    return [element('div', { className: 'card' }, 'Counter · ', counter), submit]
  }, container)

  function show() {
    renderStatus.className = stopped ? 'banner failed' : 'banner'
    renderStatus.textContent = stopped ? 'Render loop' : 'Counter rendered'
  }
  show()
  return {
    output: () => output.textContent,
    clicked: () => clicked,
    add() {
      reads = 0
      expected++
      submitted.set(expected)
      clickStatus.className = 'banner busy'
      clickStatus.textContent = 'Waiting for a click'
      run(() => count.set((n) => n + 1))
      run(notify)
      if (frame) notify()
      show()
    },
    click: () => container.querySelector('button').click(),
    stop: dispose,
  }
}

function check(task, expected, provided = false) {
  return (core, solid) => {
    const app = mount(core, solid, document.createElement('div'), provided)
    try {
      if (task !== 'initial') app.add()
      if (task === 'click') app.click()
      const value = task === 'click' ? String(app.clicked()) : app.output()
      return { value, ok: value === expected, text: `expected ${expected}` }
    } finally {
      app.stop()
    }
  }
}

export default {
  title: 'Does the Solid counter render and read the current value?',
  summary:
    'Press Add one, then Read on click. Each side has two counters that start at 0. One renders its value. The other reads it only on a click. The demo limits each render step to 20 reads.',
  artifact: 'https://github.com/reatom/reatom/pull/1499/artifacts/1',
  builds: compareAdapters('fix/solid-accessor', {
    '@reatom/solid-js': {
      file: 'packages/solid-js/9c358a144a2532f6cb6e10d5f80045bde9dfa246/browser.js.gz',
      sha256: '19875c5d4adf66d7ff2ac22a141d1ed40d6b3a8d783f97385028468969f6e242',
    },
  }, {
    '@reatom/solid-js': {
      file: 'packages/solid-js/36e5a5fdb71d6bf7c7a00d4a65ace9ac4f973c0c/browser.js.gz',
      sha256: 'cd6b27fdaff5735d14e28eeca5733114137bcd81adcc2f6a4dbac3254b91c621',
    },
  }),
  libs: ['@reatom/solid-js'],
  demoHeight: '17rem',
  demoOrder: ['Add one', 'Read on click'],
  demo(core, solid, root) {
    const app = mount(core, solid, root)
    return { steps: { 'Add one': app.add, 'Read on click': app.click }, stop: app.stop }
  },
  scenarios: [
    { name: 'First render', check: check('initial', '0') },
    { name: 'Render after one increment', check: check('add', '1') },
    { name: 'Read only on click after one increment', check: check('click', '1') },
    { name: 'Component context starts at 7, then adds one', check: check('add', '8', true) },
  ],
  notes: [
    'We built core and the Solid adapter with npx tsdown at each commit. Both commits produced identical core files. Each iframe loads its own copy.',
    'Both sides use Solid 1.9.21. The Reatom adapter for Solid has no release yet. Reading outside a tracked computation can run a stale computed atom again.',
  ],
}

import { compareD157 } from '../embedded.js'
import { element } from '../demo.js'

function accounts({ atom, context, notify }, { html, renderLit, watch, h, renderPreact, reatomContext, useWrap }, root) {
  const frames = [context.start(), context.start()]
  const labels = ['Alice', 'Bob']
  const name = atom('Bob')
  const count = atom(0)
  frames[0].run(() => name.set('Alice'))
  const active = element('strong', {})
  const watched = element('strong', {})
  const button = element('div', {})
  const scores = element('div', { className: 'banner busy', style: 'margin-top: 0.6rem' })
  const lit = element('div', {}, 'Lit watch · ', watched)
  root.replaceChildren(element('div', { className: 'card' }, 'Selected · ', active), lit, button, scores)

  let selected = 0
  let part
  const counts = () => frames.map((frame) => frame.run(count))
  const showScores = () => {
    const [a, b] = counts()
    scores.textContent = `Alice ${a} · Bob ${b}`
  }
  function Counter() {
    const add = useWrap(() => count.set((n) => n + 1))
    return h('button', {
      onClick() {
        const before = counts()
        add()
        scores.className = counts()[selected] === before[selected] + 1 ? 'banner' : 'banner failed'
        showScores()
      },
    }, 'Preact useWrap · Add one')
  }

  function show(index) {
    selected = index
    const frame = frames[index]
    active.textContent = labels[index]
    // Keep the template site, container and component identity on every switch.
    part = renderLit(html`${watch(name, frame)}`, watched)
    lit.className = watched.textContent === frame.run(name) ? 'banner' : 'banner failed'
    renderPreact(h(reatomContext.Provider, { value: frame }, h(Counter)), button)
    scores.className = 'banner busy'
    showScores()
  }
  show(0)
  return {
    toggle: () => show(1 - selected),
    click: () => button.querySelector('button').click(),
    counts,
    text: () => watched.textContent,
    rename(index, text) {
      frames[index].run(() => name.set(text))
      frames[index].run(notify)
    },
    stop() {
      part.setConnected(false)
      renderPreact(null, button)
    },
  }
}

function switchCheck(task, expected) {
  return (core, libs) => {
    const app = accounts(core, libs, document.createElement('div'))
    try {
      app.toggle()
      const value = task(app)
      return { value, ok: value === expected, text: `expected ${expected}` }
    } finally {
      app.stop()
    }
  }
}

function sameStore({ action, context, top }, { h, renderPreact, reatomContext, useWrap }) {
  const store = context.start()
  const nextFrame = action(() => top())
  const root = document.createElement('div')
  let read
  function Label({ text }) {
    read = useWrap(() => text)
    return null
  }
  const show = (text) => renderPreact(
    h(reatomContext.Provider, { value: store.run(nextFrame) }, h(Label, { text })),
    root,
  )
  try {
    show('first')
    const saved = read
    show('second')
    const text = saved()
    return {
      value: `${saved === read ? 'same' : 'new'} callback · ${text}`,
      ok: saved === read && text === 'second',
    }
  } finally {
    renderPreact(null, root)
  }
}

export default {
  title: 'Which account does the component use after a switch?',
  summary:
    'Press Switch account to select Bob. Check the name that Lit shows. Then press Add one to run the Preact handler. Only Bob’s count should change. Both components stay mounted.',
  artifact: 'https://github.com/reatom/reatom/pull/1500/artifacts/1',
  builds: compareD157(
    'fix/adapters-follow-context',
    '81f38d87d1e0bd8c7840ff84fbcfdda7108e092d',
    '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c',
    {
      'lit': [
        '7b5d16222d31be6add47ed80635c56a5ae9315d54d53082be6fbf3577d7003e9',
        '77cf71b1235b477d67ed93035ac91acff862da616c0de804b263397f14fcb6ff',
      ],
      'preact': [
        '3385358aa03f91f9b1705120b139a99fbd57bb100df1718f4c19c8ef14e2cea7',
        '811ee13f83d02310ffe856af6739c2dc433270d156cecadf25ed33a133fedc46',
      ],
    },
  ),
  libs: ['@reatom/lit', '@reatom/preact'],
  demoHeight: '17rem',
  demoOrder: ['Switch account', 'Add one'],
  demo(core, libs, root) {
    const app = accounts(core, libs, root)
    return { steps: { 'Switch account': app.toggle, 'Add one': app.click }, stop: app.stop }
  },
  scenarios: [
    { name: 'Lit · switch to Bob', check: switchCheck((app) => app.text(), 'Bob') },
    {
      name: 'Lit · rename the old account to Carol',
      check: switchCheck((app) => {
        app.rename(0, 'Carol')
        return app.text()
      }, 'Bob'),
    },
    {
      name: 'Lit · rename the selected account to Dan',
      check: switchCheck((app) => {
        app.rename(1, 'Dan')
        return app.text()
      }, 'Dan'),
    },
    {
      name: 'Preact · add one after switching to Bob',
      check: switchCheck((app) => {
        app.click()
        const [a, b] = app.counts()
        return `Alice ${a} · Bob ${b}`
      }, 'Alice 0 · Bob 1'),
    },
    { name: 'Preact · new frame and props in the same store', check: sameStore },
  ],
  notes: [
    'Each iframe loads its own core and adapters.',
    'All three builds use Lit 2.8.0 and Preact 10.29.8. One check keeps the first callback and changes the prop from “first” to “second”. The callback must keep its identity and read “second”.',
    'See #1469 for Lit element mounting and #1470 for the Preact signal input.',
  ],
}

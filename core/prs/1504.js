import { compareD157 } from '../embedded.js'
import { element } from '../demo.js'
import { oneAtATime } from '../telemetry.js'

const declarations = {
  atom: "atom(2, 'quantity')",
  computed: "computed(() => 12, 'price')",
  action: "action(() => 'Reserved', 'reserve')",
  reatomForm: "reatomForm({ email: '' }, { onSubmit: () => {} })",
  reatomRoute: "reatomRoute('tickets')",
}
const all = Object.keys(declarations)

// Give each import a fresh URL. The browser caches rejected modules too.
async function tickets({ STACK, clearStack, context }, { reatomOpentelemetry }, names, enabled) {
  const source = [
    "import { atom, computed, action, reatomForm, reatomRoute } from '@reatom/core'",
    ...names.map((name) => `export const ${name}Model = ${declarations[name]}`),
  ].join('\n')
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
  const frames = STACK.slice()
  clearStack()
  let app, tracer
  try {
    app = context.start()
    if (enabled) {
      tracer = app.run(() => reatomOpentelemetry({ name: 'tickets', serviceName: 'theatre' }))
    }
    // Only the tracer and the view run in the app root. Module evaluation must
    // have an empty stack, just as it does when a lazy import finishes.
    const page = await import(url)
    if (names.length === 1) return 'Created'
    return app.run(() => {
      const count = page.atomModel()
      const price = page.computedModel()
      return `${count} tickets × $${price} · Total $${count * price}`
    })
  } finally {
    URL.revokeObjectURL(url)
    try {
      if (tracer) app.run(() => tracer.dispose())
    } finally {
      STACK.splice(0, STACK.length, ...frames)
    }
  }
}

function open(core, libs, names = all, enabled = true) {
  return oneAtATime(async () => {
    try {
      return { value: await tickets(core, libs, names, enabled), ok: true }
    } catch (error) {
      return { value: error.message, ok: false }
    }
  })
}

export default {
  title: 'Can the ticket page open with telemetry on?',
  summary: 'Press Open tickets. The app calls clearStack() and starts telemetry in its root. The ticket module loads only when you open it.',
  artifact: 'https://github.com/reatom/reatom/pull/1504/artifacts/1',
  builds: compareD157(
    'fix/otel-lazy-module',
    '7d99ee015ebb941c9ce5fd54f974d02f77d9ef8d',
    'c144e1f65180e7d9b054238dfbd546c248c11642ad67f6cd95e2e525773cd5e7',
    {
      'opentelemetry': [
        '6eaebd920a3853cce31f92e5711cf1ad65de96c8112bab9cc7d7de2296d4eb54',
        '9cb8c9968c5e8ef654f2cf3cb296204bb60d23c9e77866073360547324e09430',
      ],
    },
  ),
  libs: ['@reatom/opentelemetry'],
  demoHeight: '12rem',
  demoOrder: ['Open tickets'],
  demo(core, libs, root) {
    const status = element('div', { className: 'banner busy' }, 'Tickets closed')
    const details = element('div', {}, 'Select Open tickets to see your order.')
    const card = element('div', { className: 'card' },
      element('strong', {}, 'Evening concert · 19:30'), details)
    root.replaceChildren(status, card)
    return {
      steps: {
        async 'Open tickets'() {
          status.textContent = 'Opening tickets…'
          const { value, ok } = await open(core, libs)
          status.className = ok ? 'banner' : 'banner failed'
          status.textContent = ok ? 'Tickets open' : 'Tickets could not open'
          details.textContent = value
        },
      },
      stop() {},
    }
  },
  scenarios: [
    ...all.map((name) => ({
      name: `Create ${name} at module load`,
      check: (core, libs) => open(core, libs, [name]),
    })),
    {
      name: 'Open the same module without telemetry',
      check: (core, libs) => open(core, libs, all, false),
    },
  ],
  notes: [
    'Each check imports a fresh module so a failure in one declaration cannot hide the next one. The control loads all five declarations together.',
    'This page checks module loading. Delivery through flush() after clearStack() is covered by #1510.',
  ],
}

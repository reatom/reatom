import { compare, tick } from '../revisit.js'

/** A counter that uses `reatomRef` and `useAction` as the README shows. */
function counter(
  { atom, context },
  { createApp, h, createReatomVue, reatomRef, useAction },
  root,
  own = true,
) {
  const frame = own ? context.start() : context()
  const count = atom(1, 'count')
  const app = createApp({
    setup() {
      const value = reatomRef(count)
      const add = useAction(() => count.set((n) => n + 1))
      return () => h('button', { onClick: add }, `Count: ${value.value}`)
    },
  })
  let failure
  app.config.errorHandler = (error) => { failure = error }
  app.use(createReatomVue(frame))
  app.mount(root)
  if (failure) { app.unmount(); throw failure }
  return {
    click: () => root.querySelector('button').click(),
    load: () => frame.run(() => count.set(10)),
    text: () => root.textContent,
    stored: () => frame.run(count),
    stop: () => app.unmount(),
  }
}

/** A ref of a module, without a provider. Each server request must see its own state. */
async function renderTwoRequests(
  { atom, context },
  { createSSRApp, effectScope, h, reatomRef, renderToString },
) {
  const count = atom(0, 'count')
  const scope = effectScope()
  const ref = scope.run(() => reatomRef(count))
  const pages = [11, 22].map((state) =>
    context.start(() => {
      count.set(state)
      return renderToString(createSSRApp({ render: () => h('p', `${ref.value}`) }))
    }),
  )
  try {
    return (await Promise.all(pages)).map((html) => html.replace(/<.*?>/g, '')).join(' and ')
  } finally {
    scope.stop()
  }
}

const check = (step, right, own) => async (core, libs) => {
  const model = counter(core, libs, document.createElement('div'), own)
  await tick()
  model[step]()
  await tick()
  const value = model.text()
  model.stop()
  const ok = value === right
  return { value, ok, text: ok ? 'right' : `should be “${right}”` }
}

export default {
  title: 'A Vue app with its own Reatom context does not update',
  summary:
    'The app uses createReatomVue(context.start()), as the README shows. Press “Click the counters”, or click a counter itself: the atom changes on all sides, but the button of “Before” stays at 1. “Render two requests” renders two pages for two users on the server, with the states 11 and 22. An earlier version of this PR showed 0 to both.',
  artifact: 'https://github.com/reatom/reatom/pull/1472/artifacts/1',
  libs: ['@reatom/vue'],
  builds: compare('fix/vue-provided-context',
    'cce600c678a004a86ecf8344da7f3e85a6b3fd0c',
    '0b849957415c6eef6dc4608da03d4003d3f7eb9149bf51456bd10264fddc947c', [
    { '@reatom/vue': { file: 'packages/vue/19a477b2074d7e1ebf98dd142d0d0b429a39c948/browser.js.gz', sha256: '6a7badc6b01154d014597d012131519bb5c66eecd4a99d2e7dbd434260fa8268' } },
    { '@reatom/vue': { file: 'packages/vue/cce600c678a004a86ecf8344da7f3e85a6b3fd0c/browser.js.gz', sha256: '423203747c23f2c70fe3ef351a82669e9989e5b2465566ef943fcd317d82d295' } },
  ]),
  demoHeight: '12rem',
  demoOrder: ['Click the counters', 'Load 10', 'Render two requests'],
  demo(core, libs, root) {
    const place = Object.assign(document.createElement('div'), { className: 'card' })
    const atom = document.createElement('div')
    const requests = document.createElement('div')
    root.replaceChildren(place, atom, requests)
    const model = counter(core, libs, place)
    const show = () => {
      atom.textContent = `The atom: ${model.stored()}`
    }
    place.addEventListener('click', () => queueMicrotask(show))
    show()
    return {
      steps: {
        'Click the counters': model.click,
        'Load 10': () => {
          model.load()
          show()
        },
        'Render two requests': async () => {
          const value = await renderTwoRequests(core, libs)
          requests.className = value === '11 and 22' ? '' : 'problem'
          requests.textContent = `Two requests: ${value}`
        },
      },
      stop: model.stop,
    }
  },
  scenarios: [
    { name: 'A click on the button', check: check('click', 'Count: 2') },
    { name: 'The atom changes outside of Vue', check: check('load', 'Count: 10') },
    { name: 'A click in the default context', check: check('click', 'Count: 2', false) },
    {
      name: 'A ref of a module in two server requests at once',
      async check(core, libs) {
        const value = await renderTwoRequests(core, libs)
        const ok = value === '11 and 22'
        return { value, ok, text: ok ? 'right' : 'should be “11 and 22”' }
      },
    },
    {
      name: 'Mount after clearStack()',
      async check(core, libs) {
        const saved = core.STACK.slice()
        core.clearStack()
        try {
          return await check('click', 'Count: 2')(core, libs)
        } catch (error) {
          return { value: error.message, ok: false }
        } finally {
          core.STACK.splice(0, core.STACK.length, ...saved)
        }
      },
    },
    {
      name: 'Render three users on the server and count open subscriptions',
      async check({ atom, context, withConnectHook }, { createSSRApp, h, renderToString, reatomRef, createReatomVue }) {
        let active = 0
        const user = atom('guest').extend(withConnectHook(() => {
          active++
          return () => { active-- }
        }))
        const pages = []
        for (const id of ['A', 'B', 'C']) {
          const frame = context.start()
          frame.run(user.set, id)
          const page = createSSRApp({
            setup() {
              const ref = reatomRef(user)
              return () => h('b', ref.value)
            },
          }).use(createReatomVue(frame))
          pages.push((await renderToString(page)).replace(/<.*?>/g, ''))
          await tick()
        }
        return { value: pages.join(', ') + ' · ' + active + ' open', ok: pages.join() === 'A,B,C' && !active }
      },
    },
    {
      name: 'Read an app A ref inside app B',
      group: { area: 'Known limit · mixed Vue apps', expanded: true },
      check({ atom, context }, { createApp, createReatomVue, effectScope, reatomRef }) {
        const a = context.start(), b = context.start()
        const user = atom('guest')
        a.run(user.set, 'A')
        b.run(user.set, 'B')
        const app = createApp({}).use(createReatomVue(a))
        const scope = effectScope()
        const ref = scope.run(() => app.runWithContext(() => reatomRef(user)))
        const value = b.run(() => ref.value)
        scope.stop()
        return { value: 'App ' + value, ok: value === 'A', text: 'The provider owns the ref' }
      },
    },
  ],
  notes: ['All sides use vue 3.5.21. The two server requests run in the page, with the server renderer of the same version.'],
}

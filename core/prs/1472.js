import { sameCore, v1001 } from '../builds.js'

const base = v1001['4d324083']
const pause = () => new Promise((resolve) => setTimeout(resolve, 30))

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
  app.use(createReatomVue(frame))
  app.mount(root)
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
  await pause()
  model[step]()
  await pause()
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
  libs: ['@reatom/vue', 'vue', '@vue/server-renderer'],
  builds: [
    {
      label: 'Before',
      ...base,
      built: {
        '@reatom/vue': {
          file: 'packages/vue/4d32408397d8c219f8b9357d0972f1a9790a6cd6/index.js',
          sha256: '90f461d66125eeaff3cd78a609034ededd3135388e674ea0ed22bd76f9885f83',
        },
      },
    },
    {
      label: 'Earlier version',
      branch: 'fix/vue-provided-context',
      commit: 'eaea899ee4880f73553a43766f671b8b2945082d',
      ...sameCore(base),
      built: {
        '@reatom/vue': {
          file: 'packages/vue/eaea899ee4880f73553a43766f671b8b2945082d/index.js',
          sha256: 'f52c97b624494dcae4f06405480eadf397406bbae13134a20d4ade74bbc4c765',
        },
      },
    },
    {
      label: 'This PR',
      branch: 'fix/vue-provided-context',
      commit: 'c33d6fe6c88539f39cd56248eb507ea34856f1c4',
      ...sameCore(base),
      built: {
        '@reatom/vue': {
          file: 'packages/vue/c33d6fe6c88539f39cd56248eb507ea34856f1c4/index.js',
          sha256: '077b060aadb84623c49032fcda2f5df4032c18f4c62a28dab01b852a05b7b7fb',
        },
      },
    },
  ],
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
    place.addEventListener('click', () => setTimeout(show))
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
  ],
  notes: ['All sides use vue 3.5.21. The two server requests run in the page, with the server renderer of the same version.'],
}

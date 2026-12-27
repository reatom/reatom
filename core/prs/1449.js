import { compare, example, tick } from '../revisit.js'

/** The details model appears on the first selection. Its effect copies the title to the tab. */
function app({ atom, computed, effect }) {
  const selectedId = atom(null, 'selectedId')
  let tab = 'List'
  const details = computed(() => {
    const id = selectedId()
    if (id === null) return null
    const edited = atom(false, `details.${id}.edited`)
    effect(() => {
      tab = title()
    }, `details.${id}.syncTab`)
    return { id, edited }
  }, 'details')
  const title = computed(() => {
    const model = details()
    return model ? `Item ${model.id}${model.edited() ? ' *' : ''}` : 'List'
  }, 'title')
  title() // the page shows the list first
  const select = (id) => {
    selectedId.set(id)
    title()
  }
  return { select, title, edit: () => details()?.edited.set(true), tab: () => tab }
}

const check = (run, want) => async (core) => {
  const page = app(core)
  for (const step of run) {
    step(page)
    await tick()
  }
  const title = page.title()
  const ok = title === want && page.tab() === want
  return { value: `title “${title}”, tab “${page.tab()}”`, ok, text: ok ? 'right' : `should be “${want}”` }
}
const select = (id) => (page) => page.select(id)
const edit = (page) => page.edit()

const switchItem = check([select(1), edit, select(2)], 'Item 2')
const group = { area: 'Known regressions of #1449', expanded: true }

export default {
  title: 'Does the tab title follow the selection?',
  state: 'Not recommended. This draft repairs the title but breaks other updates.',
  summary: 'Edit item 1 and select item 2. Both the page and the tab should say Item 2.',
  artifact: 'https://github.com/reatom/reatom/pull/1449/artifacts/1',
  builds: compare('fix/subscribe-while-computing',
    'db1efce4e36930ae5d872be4ba1c06f89b974db5',
    '39cc444b79c460341b0a31610ca3060c8fded1ed23aaa2120cb354af2e5526f3'),
  ...example('Edit and switch', 'List', switchItem),
  scenarios: [
    { name: 'Open, edit and switch', check: switchItem },
    { name: 'Open and edit', check: check([select(1), edit], 'Item 1 *') },
    {
      group, name: 'Reset a query and unmount in one turn',
      check({ atom, computed, reset, notify, isConnected }) {
        const data = atom(1), query = computed(() => data())
        const off = computed(() => query() + 1).subscribe()
        reset(query)
        off()
        notify()
        const open = isConnected(data)
        return { value: open ? 'Still connected' : 'Closed', ok: !open }
      },
    },
    {
      group, name: 'Write a new dependency inside a setter',
      check({ atom, withComputed, notify }) {
        const data = atom(1), useData = atom(false)
        const value = atom(0).extend(withComputed(() => useData() ? data() : 0))
        const off = value.subscribe()
        useData.set(true)
        value.set((old) => { data.set(2); return old })
        notify()
        const actual = value()
        off()
        return { value: 'Read ' + actual, ok: actual === 2, text: 'expected 2' }
      },
    },
  ],
}

import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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
    await pause(5)
  }
  const title = page.title()
  const ok = title === want && page.tab() === want
  return { value: `title “${title}”, tab “${page.tab()}”`, ok, text: ok ? 'right' : `should be “${want}”` }
}
const select = (id) => (page) => page.select(id)
const edit = (page) => page.edit()

export default {
  title: 'A page title that freezes',
  summary:
    'Press the buttons from left to right. “Before” still shows “Item 1 *” after item 2 is selected, and later changes do not help. Known limit: right after the first selection the tab still shows “List” on both sides.',
  artifact: 'https://github.com/reatom/reatom/pull/1449/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/subscribe-while-computing',
      commit: '9fa16c9055b703213b6f62f593ce74c75ce53e73',
      packages: { '@reatom/core': '0df94bab904ededb9463823301a915aa7009a281f5cdb4ea0da26c3ab5ddb558' },
    },
  ],
  demoOrder: ['Select item 1', 'Edit', 'Select item 2'],
  demo(core, _, root) {
    const page = app(core)
    const show = async () => {
      await pause(5)
      root.textContent = `Title: ${page.title()}. Browser tab: ${page.tab()}`
    }
    show()
    const step = (run) => () => (run(page), show())
    return {
      steps: { 'Select item 1': step(select(1)), Edit: step(edit), 'Select item 2': step(select(2)) },
      stop() {},
    }
  },
  scenarios: [
    { name: 'Select item 1, edit it, select item 2', check: check([select(1), edit, select(2)], 'Item 2') },
    { name: 'The same, then edit item 2', check: check([select(1), edit, select(2), edit], 'Item 2 *') },
    { name: 'Select item 1 and edit it', check: check([select(1), edit], 'Item 1 *') },
  ],
}

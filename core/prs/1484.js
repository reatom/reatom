import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The texts that the visitor sees in a list, without the comment nodes. */
const texts = (list) =>
  [...list.childNodes].filter(({ nodeType }) => nodeType !== 8).map(({ textContent }) => textContent)

const check = (kind) => async (core, { h, hf, mount }) => {
  const { atom, computed, reatomLinkedList, reatomListFilter, reatomListMap } = core
  const todos = reatomLinkedList((title) => ({ title }), 'todos')
  const isShort = atom(false, 'isShort')
  const visible = reatomListFilter(
    todos,
    computed(() => {
      const short = isShort()
      return ({ title }) => !short || title === 'Milk'
    }, 'predicate'),
  )
  const rows = reatomListMap(kind === 'rows' ? visible : todos, ({ title }) =>
    kind === 'rows' ? h(hf, {}, h('b', {}, title), h('i', {}, '!')) : h('b', {}, title),
  )
  const list = h(
    'div',
    {},
    kind === 'condition'
      ? () => (todos().size ? rows : 'Nothing yet')
      : kind === 'fragment'
        ? h(hf, {}, rows)
        : rows,
  )
  const place = document.createElement('div')
  document.body.append(place)
  const { unmount } = mount(place, list)
  todos.create('Milk')
  await pause(10)
  todos.create('Bread')
  await pause(10)
  if (kind === 'rows') {
    isShort.set(true)
    await pause(10)
    isShort.set(false)
    await pause(10)
  }
  const value = texts(list).join(' ') || '(empty)'
  const ok = value === (kind === 'rows' ? 'Milk ! Bread !' : 'Milk Bread')
  unmount()
  place.remove()
  const problem = value === '(empty)' ? 'the list stays empty' : 'the bread is missing'
  return { value, ok, text: ok ? 'right' : problem }
}

export default {
  title: 'A list inside of a condition stays frozen',
  summary:
    'The page shows a list, or the text “Nothing yet” if the list is empty. Press “Add milk” and “Add bread”. “Before” shows the milk and then never changes again.',
  artifact: 'https://github.com/reatom/reatom/pull/1484/artifacts/1',
  libs: ['@reatom/jsx'],
  builds: [
    {
      label: 'Before',
      ...v1001['4d324083'],
      packages: {
        ...v1001['4d324083'].packages,
        '@reatom/jsx': '7b4eee70b738083f4a8273138272278bbd714cc447b1b442669ea76c37e811f3',
      },
    },
    {
      label: 'This PR',
      branch: 'fix/jsx-list-in-condition',
      commit: 'd61afde158983aa29e5f3f82d0cbba1b09e7bda5',
      packages: {
        ...v1001['4d324083'].packages, // this PR does not change core
        '@reatom/jsx': 'bdd3b82a37af2dcf0d27e7c7f5231218b3fe95002a17ed91ddb32ee5bf67cd88',
      },
    },
  ],
  demoHeight: '14rem',
  demoOrder: ['Add milk', 'Add bread'],
  demo(core, { h, mount }, root) {
    const { reatomLinkedList, reatomListMap } = core
    const todos = reatomLinkedList((title) => ({ title }), 'todos')
    const rows = reatomListMap(todos, ({ title }) => h('li', {}, title))
    const list = h('ul', {}, () => (todos().size ? rows : 'Nothing yet'))
    const state = document.createElement('div')
    const page = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(state, page)
    const { unmount } = mount(page, list)
    const titles = () => todos.array().map(({ title }) => title)
    const show = () => {
      const wanted = titles().join(', ')
      const isWrong = texts(list).join(', ') !== (wanted || 'Nothing yet')
      state.className = isWrong ? 'banner failed' : 'banner'
      state.textContent = `The atom has: ${wanted || 'nothing'}`
    }
    const step = (change) => () => {
      change()
      setTimeout(show, 20)
    }
    const add = (title) => step(() => titles().includes(title) || todos.create(title))
    setTimeout(show, 20)
    return {
      steps: {
        'Add milk': add('Milk'),
        'Add bread': add('Bread'),
        'Remove milk': step(() => {
          const milk = todos.array().find(({ title }) => title === 'Milk')
          if (milk) todos.remove(milk)
        }),
      },
      stop: unmount,
    }
  },
  scenarios: [
    { name: 'A list or the text “Nothing yet”', check: check('condition') },
    { name: 'A list in a fragment', check: check('fragment') },
    { name: 'Rows that are fragments, with a filter', check: check('rows') },
    { name: 'A plain list', check: check('plain') },
  ],
}

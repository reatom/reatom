import { v1001 } from '../builds.js'

const LIMIT = 6
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The pattern of the JSX reference: a filtered list, and one row for each open todo. */
function todoList({ reatomLinkedList, reatomListFilter, reatomListMap, getListNext }, items) {
  const todos = reatomLinkedList((title, done) => ({ title, done }), 'todos')
  todos.createMany(items)
  const open = reatomListFilter(todos, (todo) => !todo.done, 'open')
  const rows = reatomListMap(open, (todo) => ({ title: todo.title }), 'rows')
  return {
    rows,
    /** Never reads the rows as an array: a cycle would not end. It stops after six rows. */
    titles() {
      const titles = []
      for (let row = rows().head; row && titles.length < LIMIT; row = getListNext(rows, row)) {
        titles.push(row.title)
      }
      return titles
    },
  }
}

const check = (leaves) => async (core) => {
  const { rows, titles } = todoList(core, [['Buy milk', false], ['Call Ann', false], ['Old task', true]])
  let off = rows.subscribe()
  await pause(10)
  if (leaves) {
    off() // the user opens another tab
    await pause(10)
    off = rows.subscribe() // and comes back
  }
  const shown = titles()
  off()
  const ok = shown.join() === 'Buy milk,Call Ann'
  return {
    value: shown.join(', ') + (shown.length === LIMIT ? ', … without end' : ''),
    ok,
    text: ok ? 'right' : 'the chain of rows has a cycle',
  }
}

export default {
  title: 'A filtered list freezes the page when it is shown again',
  summary:
    'Press “Open Settings” and then “Open Todos”. “Before” builds an endless chain of rows, and a page that renders it freezes. Your tab is safe: this page stops on purpose after six rows.',
  artifact: 'https://github.com/reatom/reatom/pull/1478/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/list-filter-remount',
      commit: '4d1a4909d281850c2d863356d623154798d456d8',
      packages: {
        '@reatom/core': '327b6ebfe008bcba990fedf622827fa2d2315694256be0acedf4acd50f357807',
      },
    },
  ],
  demoHeight: '17rem',
  demoOrder: ['Open Settings', 'Open Todos'],
  demo(core, _, root) {
    const { rows, titles } = todoList(core, [
      ['Buy milk', false],
      ['Call Ann', false],
      ['Water the plants', false],
      ['Old task', true],
    ])
    const count = document.createElement('div')
    const page = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(count, page)
    let off
    const openTodos = () => {
      if (off) return
      off = rows.subscribe()
      const shown = titles()
      const isEndless = shown.length === LIMIT
      count.className = isEndless ? 'banner failed' : 'banner'
      count.textContent = isEndless ? 'Todos. Rows: endless' : `Todos. Rows: ${shown.length}`
      page.replaceChildren(
        ...[...shown, ...(isEndless ? ['… stopped on purpose'] : [])].map((text) =>
          Object.assign(document.createElement('div'), { textContent: text }),
        ),
      )
    }
    const openSettings = () => {
      off?.()
      off = undefined
      count.className = 'banner'
      count.textContent = 'Settings'
      page.textContent = 'The list is not on the page.'
    }
    openTodos()
    return {
      steps: { 'Open Settings': openSettings, 'Open Todos': openTodos },
      stop: () => off?.(),
    }
  },
  scenarios: [
    { name: 'Leave the tab and come back', check: check(true) },
    { name: 'Only open the tab', check: check(false) },
  ],
}

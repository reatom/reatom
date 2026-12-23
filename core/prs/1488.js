import { v1001 } from '../builds.js'
import { draw, pause } from '../demo.js'

/** A title that is saved in the background. `answer` ends the oldest open request. */
function editor({
  atom,
  action,
  withAsync,
  withRollback,
  withTransaction,
  wrap,
}) {
  const saved = { title: 'saved title' }
  const title = atom(saved.title, 'title').extend(withRollback())
  const requests = []
  const save = action(async (value) => {
    title.set(value)
    const isOnline = await wrap(
      new Promise((resolve) => requests.push({ value, resolve })),
    )
    if (!isOnline) throw new Error('offline')
    saved.title = value
  }, 'save').extend(withAsync(), withTransaction())
  title()
  return {
    title,
    saved,
    save: (value) => void save(value).catch(() => {}),
    answer(isOnline, index = 0) {
      requests.splice(index, 1)[0]?.resolve(isOnline)
    },
  }
}

const check = (answers) => async (core) => {
  const app = editor(core)
  for (const value of ['first edit', 'second edit']) app.save(value)
  for (const [isOnline, index] of answers) {
    app.answer(isOnline, index)
    await pause(10)
  }
  const value = app.title()
  const ok = value === app.saved.title
  return {
    value: `page “${value}”, server “${app.saved.title}”`,
    ok,
    text: ok ? 'right' : 'the page shows a title that was never saved',
  }
}

export default {
  title: 'Two saves fail, and the page shows a title that was never saved',
  summary:
    'An optimistic edit: the page shows the new title at once, and a failed request brings the old one back. Press the buttons from left to right.',
  artifact: 'https://github.com/reatom/reatom/pull/1488/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/rollback-overlapping-failures',
      commit: '93f1c10778da7182f67f0bf2598bea9e916ce769',
      packages: {
        '@reatom/core': '79a080fdc02813e8247d9e70d07d78c389743f21a896a64ee61585efbb3c5c0f',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: [
    'Save “first edit”',
    'Save “second edit”',
    'First request fails',
    'Second request fails',
  ],
  demo: (core, _, root) => {
    root.replaceChildren()
    return draw(core, root, () => {
      const app = editor(core)
      let open = 0
      const save = (value) => () => {
        open++
        app.save(value)
      }
      const fail = () => {
        if (open > 0) open--
        app.answer(false)
      }
      return {
        view: () => ({
          status: `Server: ${app.saved.title}. Open requests: ${open}`,
          isOk: open > 0 || app.title() === app.saved.title,
          text: `Page: ${app.title()}`,
        }),
        steps: {
          'Save “first edit”': save('first edit'),
          'Save “second edit”': save('second edit'),
          'First request fails': fail,
          'Second request fails': fail,
        },
      }
    })
  },
  scenarios: [
    {
      name: 'Both fail, the first one first',
      check: check([[false], [false]]),
    },
    {
      name: 'Both fail, the second one first',
      check: check([[false, 1], [false]]),
    },
    {
      name: 'The first is saved, the second fails',
      check: check([[true], [false]]),
    },
    {
      name: 'The first fails, the second is saved',
      check: check([[false], [true]]),
    },
  ],
}

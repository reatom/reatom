import { v1001 } from '../builds.js'

const users = [{ id: 42, name: 'Ann' }]
const nameOf = (id) => users.find((user) => user.id === id)?.name ?? 'User not found'

/** The parent route turns the id into a number. The address is a fake one. */
function routes({ reatomRoute, urlAtom }) {
  urlAtom.sync.set(() => () => {}) // do not touch the address of this page
  urlAtom.set(new URL('https://example.invalid/'))
  const user = reatomRoute({
    path: 'users/:userId',
    params: {
      decode: ({ userId }) => ({ userId: Number(userId) }),
      encode: ({ userId }) => ({ userId: String(userId) }),
    },
  })
  const posts = user.reatomRoute('posts')
  return {
    /** Opens the address and returns the param that its page gets. */
    open(path) {
      urlAtom.go(path)
      return (path.endsWith('posts') ? posts : user)()
    },
  }
}

const check = (path) => (core) => {
  const { userId } = routes(core).open(path)
  const name = nameOf(userId)
  const ok = name === 'Ann'
  return {
    value: `${JSON.stringify({ userId })}: ${name}`,
    ok,
    text: ok ? 'right' : 'the number of the parent is a string here',
  }
}

export default {
  title: 'A nested route gets a string where its parent has a number',
  summary:
    'The parent route turns the user id into a number. Press “Open /users/42/posts”: the nested page of “Before” gets the string "42", so its search by id finds nobody. There is no error, and TypeScript says number.',
  artifact: 'https://github.com/reatom/reatom/pull/1479/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/nested-route-parent-params',
      commit: '10034fb22322d438a874a1424c0e53e4524491dc',
      packages: {
        '@reatom/core': '168c17a7a6db6059c04320b8ade52287668d29056b8c974c4b0a9ec006846930',
      },
    },
  ],
  demoHeight: '12rem',
  demoOrder: ['Open /users/42/posts', 'Open /users/42'],
  demo(core, _, root) {
    const frame = core.context.start()
    const { open } = frame.run(() => routes(core))
    const address = Object.assign(document.createElement('div'), { className: 'card' })
    const page = document.createElement('div')
    const note = document.createElement('small')
    root.replaceChildren(address, page, note)
    const show = (path) => () => {
      const { userId } = frame.run(() => open(path))
      const name = nameOf(userId)
      address.textContent = `Address: ${path}`
      page.className = name === 'Ann' ? 'banner' : 'banner failed'
      page.textContent = path.endsWith('posts') ? `Posts of ${name}` : name
      note.textContent = `The page gets ${JSON.stringify({ userId })}`
    }
    show('/users/42')()
    return {
      steps: {
        'Open /users/42/posts': show('/users/42/posts'),
        'Open /users/42': show('/users/42'),
      },
      stop() {},
    }
  },
  scenarios: [
    { name: 'The nested page /users/42/posts', check: check('/users/42/posts') },
    { name: 'The parent page /users/42', check: check('/users/42') },
  ],
}

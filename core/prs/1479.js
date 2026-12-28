import { compareD157 } from '../embedded.js'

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

// Spread the already decoded parent ID from the child. Only the post ID changes.
const post = (mode) => async ({ notify, reatomRoute, urlAtom }, { z }) => {
  urlAtom.sync.set(() => () => {})
  urlAtom.set(new URL('https://example.invalid/'))
  const parent = reatomRoute({
    path: 'users/:userId',
    params: z.object({ userId: z.string().transform(Number) }),
  })
  const child = parent.reatomRoute('posts/:postId')
  urlAtom.go('/users/42/posts/1')
  notify()
  const state = child()
  await child.loader()
  const next = { ...state, postId: '2' }
  const expected = '/users/42/posts/2'
  try {
    let path
    if (mode === 'link') path = child.path(next)
    else {
      if (mode === 'relative') child.go.relative({ postId: '2' })
      else child.go(next)
      notify()
      path = urlAtom().pathname
    }
    return { value: path, ok: path === expected }
  } catch (error) {
    if (!error.message.includes('Invalid params')) throw error
    return { value: 'Invalid params', ok: false, text: 'Expected a string, received a number' }
  }
}

export default {
  title: 'A nested route gets a string where its parent has a number',
  summary:
    'The parent route turns the user id into a number. Press “Open /users/42/posts”: the nested page of “Before” gets the string "42", so its search by id finds nobody. There is no error, and TypeScript says number.',
  artifact: 'https://github.com/reatom/reatom/pull/1479/artifacts/1',
  builds: compareD157(
    'fix/nested-route-parent-params',
    'ec5050cfdae64198cb05f186a010b7246b1af22d',
    '168c17a7a6db6059c04320b8ade52287668d29056b8c974c4b0a9ec006846930',
  ).map((side) => ({
    ...side,
    built: {
      ...side.built,
      zod: {
        file: 'packages/zod/ec5050cfdae64198cb05f186a010b7246b1af22d/browser.js.gz',
        sha256: '6c738760a916ed6305bd19c7507d93938920396c1db887d42e9ad6b642a06f6a',
      },
    },
  })),
  libs: ['zod'],
  notes: ['All three builds use Zod 4.6.7. The parent converts the user ID with z.string().transform(Number). Change the post by passing the state from child() back to the route. Relative navigation only needs the post ID.'],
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
    { name: 'Link to post 2 with child.path(next)', check: post('link') },
    { name: 'Open post 2 with child.go(next)', check: post('go') },
    { name: 'Open post 2 with child.go.relative({ postId: “2” })', check: post('relative') },
    { name: 'The parent page /users/42', check: check('/users/42') },
  ],
}

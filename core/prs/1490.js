import { v1001 } from '../builds.js'
import { draw, pause } from '../demo.js'

/** The signed-in user. `/me` is asked on the first read. */
function session({ atom, computed, withSuspenseInit }) {
  const request = {}
  const user = atom(
    () =>
      new Promise((resolve, reject) =>
        Object.assign(request, { resolve, reject }),
      ),
    'user',
  ).extend(withSuspenseInit())
  const page = computed(() => {
    try {
      return user() ?? 'Sign in'
    } catch (error) {
      if (error instanceof Promise === false) return `Error: ${error.message}`
      error.catch(() => {}) // a page waits for the promise and reads again
      return 'loading'
    }
  }, 'page')
  return { user, page, request }
}

const check =
  ({ isRead, fails }) =>
  async (core) => {
    const { user, page, request } = session(core)
    if (isRead) page()
    try {
      user.set('Ann')
    } catch {
      // the write throws the promise of the request
    }
    page()
    await pause(10)
    if (fails) request.reject?.(new Error('401'))
    else request.resolve?.(null)
    await pause(10)
    const value = page()
    const ok = value === 'Ann'
    return { value, ok, text: ok ? 'right' : 'the login is lost' }
  }

/** The usual order: `/me` answers first, and then the user signs in. */
const checkEarlyAnswer = async (core) => {
  const { user, page, request } = session(core)
  page()
  request.resolve(null)
  await pause(10)
  user.set('Ann')
  const value = page()
  const ok = value === 'Ann'
  return { value, ok, text: ok ? 'right' : 'the login is lost' }
}

export default {
  title: 'A late answer signs the user out',
  summary:
    'The page asks the server who is signed in. The user signs in before this answer comes. Press the buttons from left to right.',
  artifact: 'https://github.com/reatom/reatom/pull/1490/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/suspense-init-late-answer',
      commit: '73d47c9fff63d421704f4485b59d6e811e412ffd',
      packages: {
        '@reatom/core': 'cf7143db4803ff2ff2636301998ae0e3f7fd8367ee035e6143ababa0c58b9697',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Sign in as Ann', 'Late answer of /me: nobody'],
  demo: (core, _, root) => {
    root.replaceChildren()
    return draw(core, root, () => {
      const { user, page, request } = session(core)
      const off = page.subscribe(() => {})
      let isSignedIn = false
      return {
        view: () => ({
          status: isSignedIn
            ? 'Server: Ann is signed in'
            : 'Server: nobody is signed in',
          isOk: !isSignedIn || page() === 'Ann',
          text: `Page: ${page()}`,
        }),
        steps: {
          'Sign in as Ann'() {
            isSignedIn = true
            user.set('Ann')
          },
          'Late answer of /me: nobody': () => request.resolve(null),
        },
        stop: off,
      }
    })
  },
  scenarios: [
    {
      name: 'The answer comes after the login',
      check: check({ isRead: true }),
    },
    {
      name: 'The request fails after the login',
      check: check({ isRead: true, fails: true }),
    },
    { name: 'Nobody has read the user before the login', check: check({}) },
    { name: 'The answer comes before the login', check: checkEarlyAnswer },
  ],
}

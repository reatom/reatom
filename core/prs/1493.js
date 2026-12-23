import { v1001 } from '../builds.js'
import { draw, pause } from '../demo.js'

/** Everything that an error monitor of the page gets while `act` runs. */
const watch = async (act, ms) => {
  const errors = []
  const onError = (event) => {
    event.preventDefault()
    errors.push(event.reason?.message ?? String(event.reason))
  }
  addEventListener('unhandledrejection', onError)
  await act()
  await pause(ms)
  removeEventListener('unhandledrejection', onError)
  return errors
}

/** The page of a user. `request.resolve` is the answer of the server. */
function profile({ computed, suspense }) {
  const request = {}
  const user = computed(
    () => new Promise((resolve) => Object.assign(request, { resolve })),
    'user',
  )
  const page = computed(() => {
    try {
      return `Hello ${suspense(user)}`
    } catch {
      return 'loading'
    }
  }, 'page')
  return { page, request }
}

/** `isLate`: the user signs out before the answer comes. */
const logout = (isLate) => (core) =>
  core.context.start().run(async () => {
    const frame = core.top()
    const { page, request } = profile(core)
    page()
    if (!isLate) {
      request.resolve('Ann')
      await pause(10)
      frame.run(page)
    }
    frame.run(core.context.reset)
    request.resolve('Ann')
  })

const check = (act) => async (core) => {
  const errors = await watch(() => act(core), 50)
  const ok = errors.length === 0
  return {
    value: ok ? 'no error' : `unhandledrejection: ${errors.join()}`,
    ok,
    text: ok ? 'right' : 'the error monitor gets an error of each logout',
  }
}

export default {
  title: 'A logout during a request reports an unhandled error',
  summary:
    'A page reads the profile with suspense(). The user signs out while it loads, and the app calls context.reset(). Press the buttons from left to right. In a browser, the error monitor gets an error. A Node process stops with code 1.',
  artifact: 'https://github.com/reatom/reatom/pull/1493/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/reset-unhandled-abort',
      commit: '2c73a56210447253b26095bb17540af8568dd9f3',
      packages: {
        '@reatom/core': 'da5f198858e98aab6beeb5dd5dd6adfe90f0bc0ab446da392cefe459038619ad',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Open the profile', 'Log out', 'The late answer comes'],
  demo(core, _, root) {
    root.replaceChildren()
    return draw(core, root, () => {
      const { page, request } = profile(core)
      let isOpen = false
      let errors = []
      return {
        view: () => ({
          status: `Error monitor: ${errors.join() || 'no errors'}`,
          isOk: !errors.length,
          text: `Page: ${isOpen ? page() : 'Sign in'}`,
        }),
        steps: {
          'Open the profile'() {
            isOpen = true
            page()
          },
          'Log out'() {
            isOpen = false
            core.context.reset()
          },
          async 'The late answer comes'() {
            errors = await watch(() => request.resolve?.('Ann'), 20)
          },
        },
      }
    })
  },
  scenarios: [
    { name: 'Logout while the profile loads', check: check(logout(true)) },
    { name: 'Logout after the profile has loaded', check: check(logout(false)) },
    {
      name: 'Logout without a request',
      check: check(({ context }) => context.start().run(context.reset)),
    },
  ],
  notes: ['The page catches the error event to show it, so your console stays clean.'],
}

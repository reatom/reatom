import { v1001, withReact } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** One label, shown by the old and the new header. Runs in its own context. */
function app({ atom, computed, context, notify }) {
  const frame = context.start()
  const count = atom(5, 'count')
  const label = computed(() => `${count()} messages`, 'label')
  return {
    header(show) {
      return frame.run(() => label.subscribe(show))
    },
    logout: () => frame.run(() => context.reset()),
    receive: () => frame.run(() => (count.set((n) => n + 1), notify())),
  }
}

/**
 * A real React page. The dashboard reads an atom, and a logout resets the store and
 * shows a login form. React reports the error of a page that it had to remove.
 */
function reactApp({ atom, context, notify }, { React, createRoot, reatomReact }, element, onError) {
  const { createElement: h, useState } = React
  const { reatomComponent, reatomContext } = reatomReact
  const frame = context.start()
  const messages = atom(5, 'messages')
  const Dashboard = reatomComponent(
    () => h('div', { className: 'card' }, h('strong', {}, 'Dashboard'), `: ${messages()} messages`),
    'Dashboard',
  )
  const Login = () =>
    h('div', { className: 'card' }, h('strong', {}, 'Login'), ' ', h('input', { placeholder: 'Name', 'aria-label': 'Name' }))
  let setUser
  const App = () => {
    const [user, set] = useState('Ann')
    setUser = set
    return h('main', {}, h('p', {}, 'My mail'), user ? h(Dashboard) : h(Login))
  }
  const root = createRoot(element, { onUncaughtError: onError })
  root.render(h(reatomContext.Provider, { value: frame }, h(App)))
  return {
    steps: {
      'Receive a message': () =>
        frame.run(() => {
          messages.set((count) => count + 1)
          notify()
        }),
      'Log out': () => {
        frame.run(() => context.reset())
        setUser(null)
      },
      'Log in': () => setUser('Ann'),
    },
    stop: () => root.unmount(),
  }
}

export default {
  title: 'A React page goes blank after a logout with context.reset()',
  summary:
    'A small React page with a dashboard. Press “Log out”: the page resets the store and shows a login form. “Before” becomes empty, also without the title.',
  artifact: 'https://github.com/reatom/reatom/pull/1450/artifacts/1',
  builds: [
    { label: 'Before', ...withReact(v1001['4d324083']) },
    {
      label: 'This PR',
      branch: 'fix/unsubscribe-after-reset',
      commit: 'fc484a8c1a81bb8e48da969311f0741a469cdf45',
      packages: {
        '@reatom/core': '21486a2b8819218c0ba839a9ffa8dee68aeabc6a9725e54b0e9e6a3ae0d77a0b',
        '@reatom/react': 'f0624174ba04cfcd972c687bf028e7e7a81d23c46e530e46649b488278f35996',
      },
    },
  ],
  demoHeight: '14rem',
  demoOrder: ['Receive a message', 'Log out', 'Log in'],
  demo(core, libs, root) {
    const page = document.createElement('div')
    const error = Object.assign(document.createElement('small'), { className: 'problem' })
    root.replaceChildren(page, error)
    return reactApp(core, libs, page, ({ message }) => {
      error.textContent = `React removed the page after this error: ${message}`
    })
  },
  scenarios: [
    {
      name: 'React: log out, the login form appears',
      async check(core, libs) {
        const element = document.createElement('div')
        const { steps, stop } = reactApp(core, libs, element, () => {})
        await pause(50)
        steps['Log out']()
        await pause(50)
        const text = element.textContent
        stop()
        const ok = text.includes('Login')
        return {
          value: ok ? 'the login form' : text || 'an empty page',
          ok,
          text: ok ? 'right' : 'React removed the whole page',
        }
      },
    },
    {
      name: 'The old header leaves after the new one appears',
      check(core) {
        const model = app(core)
        const removeOld = model.header(() => {})
        let shown
        model.logout()
        model.header((text) => (shown = text))
        removeOld()
        model.receive()
        const ok = shown === '6 messages'
        return { value: `the new header shows “${shown}”`, ok, text: ok ? 'right' : 'should be “6 messages”' }
      },
    },
    {
      name: 'The dashboard disappears, no new header',
      check(core) {
        const model = app(core)
        const remove = model.header(() => {})
        model.logout()
        try {
          remove()
          return { value: 'removed', ok: true, text: 'right' }
        } catch (error) {
          return { value: error.message, ok: false, text: 'React removes the whole page after this error' }
        }
      },
    },
    {
      name: 'No logout',
      check(core) {
        const model = app(core)
        const removeOld = model.header(() => {})
        let shown
        model.header((text) => (shown = text))
        removeOld()
        model.receive()
        const ok = shown === '6 messages'
        return { value: `the header shows “${shown}”`, ok, text: ok ? 'right' : 'should be “6 messages”' }
      },
    },
  ],
  notes: [
    'The first row and the live page use react and react-dom 19.3.1. The other rows use the core only. The fix is in @reatom/core, so @reatom/react has the same hash on both sides.',
  ],
}

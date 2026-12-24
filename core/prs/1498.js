import { compare } from '../embedded.js'
import { element } from '../demo.js'

// withCookie closes over this frame's document. Keep the cookie property local
// to the frame, even when the host shares an origin with other previews.
const cookies = new Map()
function session({ atom, withCookie, context }, key) {
  Object.defineProperty(document, 'cookie', {
    configurable: true,
    get: () => [...cookies.values()].join('; '),
    set(line) {
      const pair = line.split(';')[0]
      cookies.set(pair.split('=')[0], pair)
    },
  })
  cookies.delete(key)
  const open = () => {
    const frame = context.start()
    const field = frame.run(() => atom('Welcome').extend(withCookie(key)))
    return { read: () => frame.run(field), save: (value) => frame.run(() => field.set(value)) }
  }
  let field = open()
  return {
    read: () => field.read(),
    save: (value) => field.save(value),
    cookie: () => cookies.get(key),
    reload() {
      field = open()
      return field.read()
    },
  }
}

const show = (value) => value === '' ? 'empty text' : value
function check(name, value, expected) {
  return {
    name,
    check(core) {
      const app = session(core, 'test')
      if (value !== undefined) app.save(value)
      const restored = app.reload()
      const saved = value === undefined ? undefined : 'test=' + encodeURIComponent(value)
      return { value: show(restored), ok: restored === expected && app.cookie() === saved }
    },
  }
}

export default {
  title: 'Does an empty text stay empty after a reload?',
  summary:
    'Press Save empty text, then Reload state. Each side creates a new atom and reads the saved cookie. The default text is “Welcome”. The demo gives withCookie a simulated document.cookie in memory. It never uses your browser cookies.',
  artifact: 'https://github.com/reatom/reatom/pull/1498/artifacts/1',
  builds: compare(
    'fix/cookie-empty',
    'packages/core/f9463c93ca1474e36ee82f6802b7a399ab76f69f/index.js.gz',
    '62dceae8c46eba4fffc518f43d1dc56a77cc520d53a815153d57cdfed6a3bd91',
  ),
  demoHeight: '10rem',
  demoOrder: ['Save empty text', 'Reload state'],
  demo(core, _, root) {
    const app = session(core, 'greeting')
    const message = element('div', {})
    const cookie = element('code', {})
    root.replaceChildren(message, element('div', { className: 'card' }, cookie))
    function render(label) {
      const value = app.read()
      message.className = app.cookie() === undefined ? 'banner busy' : value === '' ? 'banner' : 'banner failed'
      message.textContent = `${label} · ${show(value)}`
      cookie.textContent = app.cookie() ?? 'No cookie'
    }
    render('Initial text')
    return {
      steps: {
        'Save empty text'() {
          app.save('')
          render('Saved')
        },
        'Reload state'() {
          app.reload()
          render('After reload')
        },
      },
      stop() {},
    }
  },
  scenarios: [
    check('Save empty text and reload', '', ''),
    check('Save “Good day” and reload', 'Good day', 'Good day'),
    check('Reload without a cookie', undefined, 'Welcome'),
  ],
  notes: [
    'The cookie greeting= has a name and an empty value. Delete the cookie to restore the default text.',
  ],
}

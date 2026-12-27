import { compare } from '../revisit.js'

/** Builds the widget `times` times. Returns what one click writes to the console. */
function clickAfter({ action, connectLogger, log, notify }, times, options) {
  const { groupCollapsed, groupEnd, log: print } = console
  const titles = []
  console.groupCollapsed = (...args) => titles.push(args.join(' '))
  console.groupEnd = console.log = () => {}
  try {
    let click
    for (let i = 1; i <= times; i++) {
      connectLogger(options?.(i))
      const save = action(() => 'saved', 'widget.save')
      click = () => {
        save()
        log('done')
        notify()
      }
    }
    titles.length = 0
    click()
    const count = (name) => titles.filter((title) => title.includes(name)).length
    return { save: count('widget.save'), log: count('LOG') }
  } finally {
    Object.assign(console, { groupCollapsed, groupEnd, log: print })
  }
}

/** One widget hides a value. Then another widget connects its own logger without a filter. */
function checkHiddenValue({ EXTENSIONS, atom, connectLogger, notify }) {
  // Start without the loggers of the rows above.
  EXTENSIONS.length = 0
  const { groupCollapsed, groupEnd, log } = console
  const titles = []
  console.groupCollapsed = (...args) => titles.push(args.join(' '))
  console.groupEnd = console.log = () => {}
  try {
    connectLogger({ match: (name) => name !== 'card.number' })
    const number = atom('', 'card.number')
    connectLogger()
    number.set('4111')
    notify()
  } finally {
    Object.assign(console, { groupCollapsed, groupEnd, log })
  }
  const ok = !titles.some((title) => title.includes('card.number'))
  return {
    value: ok ? 'not in the console' : 'the card number is in the console',
    ok,
    text: ok ? 'right' : 'the first widget hides it',
  }
}

const verdict = (value, want) => ({
  value: `save: ${value.save}, log(): ${value.log}`,
  ok: value.save === want.save && value.log === want.log,
  text: `expected: save: ${want.save}, log(): ${want.log}`,
})

export default {
  title: 'connectLogger logs each update once',
  summary:
    'A widget calls connectLogger() each time it is built. The numbers show how often one click on “Save” is in the console.',
  artifact: 'https://github.com/reatom/reatom/pull/1463/artifacts/1',
  builds: compare('fix/connect-logger-once',
    'a13e585f0f787a6d7599ab2e976ce663101ce14b',
    '0f380481504a5e7c515447e1b784e828b2c22fedc20aa8a0f18144ca5a75fe53'),
  // The logger stays connected in a side. So the order of the scenarios matters, and
  // a second run needs a fresh page.
  reloadToRepeat: true,
  scenarios: [
    {
      name: 'Open the widget three times and save once',
      check: (core) => verdict(clickAfter(core, 3), { save: 1, log: 1 }),
    },
    {
      name: 'The last build hides “save”',
      check: (core) =>
        verdict(
          clickAfter(core, 1, () => ({ match: (name) => name !== 'widget.save' })),
          { save: 0, log: 1 },
        ),
    },
    { name: 'A widget hides a card number, then another widget connects', check: checkHiddenValue },
  ],
  notes: [
    'With two different match functions, new atoms use only the last one now. Before, they used both. Atoms that exist already keep their filter.',
  ],
}

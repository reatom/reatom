import { v1001 } from '../builds.js'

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
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/connect-logger-once',
      commit: 'ebc0f903a16e8bc8bc1366a27f3a2183507afc29',
      packages: {
        '@reatom/core': 'b1e3ee26e733897f1b7b83421bc96a2e026ca715e8dddbe2e9f3898e19488f76',
      },
    },
  ],
  // The logger stays connected in a side. So the order of the scenarios matters, and
  // a second run needs a fresh page.
  reloadToRepeat: true,
  scenarios: [
    {
      name: 'The widget is built once',
      check: (core) => verdict(clickAfter(core, 1), { save: 1, log: 1 }),
    },
    {
      name: 'The widget is closed and opened two more times',
      check: (core) => verdict(clickAfter(core, 2), { save: 1, log: 1 }),
    },
    {
      name: 'The last build hides “save”',
      check: (core) =>
        verdict(
          clickAfter(core, 1, () => ({ match: (name) => name !== 'widget.save' })),
          { save: 0, log: 1 },
        ),
    },
  ],
  notes: [
    'With two different match functions, the last one is used now. Before, the logger used both.',
  ],
}

import { v1001 } from '../builds.js'
import { element, pause } from '../demo.js'

/** Guests of a booking. Each guest needs a name, and the form checks a field on blur. */
function booking({ reatomForm, reatomField, reatomFieldArray }) {
  const form = reatomForm(
    {
      guests: reatomFieldArray({
        initState: [''],
        create: (guest, name) =>
          reatomField(guest, {
            name,
            validate: ({ state }) => (state ? undefined : 'Enter a name'),
          }),
      }),
    },
    { name: 'booking', validateOnBlur: true },
  )
  const { guests } = form.fields
  return {
    guests,
    add: () => guests.create(''),
    leave(index) {
      const guest = guests.array()[index]
      guest?.focus.in()
      guest?.focus.out()
    },
    errorOf: (guest) => guest?.validation.errors()[0]?.message ?? 'no error',
  }
}

const check = (index) => async (core) => {
  const app = booking(core)
  app.guests.array()
  app.add()
  await pause(10)
  app.leave(index)
  await pause(10)
  const value = app.errorOf(app.guests.array()[index])
  const ok = value === 'Enter a name'
  return { value, ok, text: ok ? 'right' : 'the empty field shows no error' }
}

export default {
  title: 'A field that is added later is not checked on blur',
  summary:
    'A booking form with “validateOnBlur: true”. Press the buttons from left to right. Or press “Add a guest”, click into the empty name, and leave it. “Before” shows no error there.',
  artifact: 'https://github.com/reatom/reatom/pull/1491/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-options-new-items',
      commit: 'ec6756b6ca9749701be7bb57ca8839bfcf2cd4f6',
      packages: {
        '@reatom/core': '71fb8ea8b859a7683770c14683114deac8b72939bdb1e245a001b402bca18139',
      },
    },
  ],
  demoHeight: '19rem',
  demoOrder: ['Leave guest 1 empty', 'Add a guest', 'Leave guest 2 empty'],
  demo(core, _, root) {
    const frame = core.context.start()
    const app = frame.run(() => booking(core))
    const left = new Set()
    const banner = element('div', {})
    const list = element('div', {})
    const rows = new Map()

    const show = () =>
      frame.run(() => {
        const guests = app.guests.array()
        // A guest that the user left empty must have an error.
        const missed = guests.filter(
          (guest) => left.has(guest) && !guest() && app.errorOf(guest) === 'no error',
        )
        banner.className = missed.length ? 'banner failed' : 'banner'
        banner.textContent = missed.length
          ? `Guest ${guests.indexOf(missed[0]) + 1} is empty, and there is no error`
          : `Guests: ${guests.length}`
        guests.forEach((guest, index) => {
          if (!rows.has(guest)) {
            const input = element('input', {
              ariaLabel: `Guest ${index + 1}`,
              placeholder: `Guest ${index + 1}`,
              style: 'width: 8.5rem',
              oninput: () => act(() => guest.change(input.value)),
              onfocus: () => act(() => guest.focus.in()),
              onblur() {
                left.add(guest)
                act(() => guest.focus.out())
              },
            })
            const error = element('div', { className: 'problem' })
            rows.set(guest, error)
            list.append(element('div', { className: 'card' }, input, error))
          }
          const message = app.errorOf(guest)
          rows.get(guest).className = message === 'no error' ? '' : 'problem'
          rows.get(guest).textContent = message
        })
      })
    const act = (change) => {
      frame.run(change)
      setTimeout(show, 20)
    }
    const leave = (index) => () =>
      act(() => {
        const guest = app.guests.array()[index]
        if (!guest) return
        left.add(guest)
        app.leave(index)
      })
    const add = () => act(() => app.guests.array().length < 2 && app.add())
    root.replaceChildren(banner, list)
    show()
    return {
      steps: {
        'Leave guest 1 empty': leave(0),
        'Add a guest': add,
        'Leave guest 2 empty': leave(1),
      },
      stop() {},
    }
  },
  scenarios: [
    { name: 'The first guest', check: check(0) },
    { name: 'A guest that is added later', check: check(1) },
  ],
}

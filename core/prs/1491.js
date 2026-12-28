import { disableDuringSubmit, guestEdit } from '../form-review.js'
import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'
import { element } from '../demo.js'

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
  await tick()
  app.leave(index)
  await tick()
  const value = app.errorOf(app.guests.array()[index])
  const ok = value === 'Enter a name'
  return { value, ok, text: ok ? 'right' : 'the empty field shows no error' }
}

export default {
  title: 'A field that is added later is not checked on blur',
  summary:
    'A booking form with “validateOnBlur: true”. Press the buttons from left to right. Or press “Add a guest”, click into the empty name, and leave it. v1001 shows no error there.',
  artifact: 'https://github.com/reatom/reatom/pull/1491/artifacts/1',
  builds: compareD157('fix/form-options-new-items',
    '758bcfc57de676e5371e9afb2b3aaf35f05ed447',
    '93255b3dd8e771eeb37842872842320b2d7c75aec91a28605b756107bbd6ff75'),
  demoHeight: '19rem',
  demoOrder: ['Add a guest', 'Leave guest 2 empty'],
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
      tick().then(show)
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
        'Add a guest': add,
        'Leave guest 2 empty': leave(1),
        'Leave guest 1 empty': leave(0),
      },
      stop() {},
    }
  },
  scenarios: [
    disableDuringSubmit,
    { name: 'Leave the new guest name empty', check: check(1) },
    { name: 'Leave the first guest name empty', check: check(0) },
    ...['new', 'nested', 'explicit'].map((mode) => ({
      name: { new: 'Apply the form options to a new field', nested: 'Apply the options to a nested field',
        explicit: 'Keep an explicit opt-out from blur validation' }[mode],
      async check({ reatomField, reatomForm, reatomFieldArray }) {
        const guests = reatomFieldArray([{ name: 'Ada' }])
        reatomForm({ guests }, { validateOnBlur: true, validateOnChange: true })
        const field = mode === 'nested' ? guests.create({ others: [{ name: '' }] }).others.array()[0].name :
          guests.create({ name: mode === 'explicit' ? reatomField('', { validateOnBlur: false }) : '' }).name
        await tick()
        const { validateOnBlur, validateOnChange } = field.options()
        return {
          value: 'Blur ' + !!validateOnBlur + ' · change ' + !!validateOnChange,
          ok: validateOnBlur === (mode !== 'explicit') && !!validateOnChange,
        }
      },
    })),
    { name: 'Edit a guest during the async array check', check: guestEdit(true) },
  ],
  notes: ['When two forms share a list, the later form now supplies the options. A field can still override them.'],
}

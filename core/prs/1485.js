import { disableDuringSubmit, server, trim } from '../form-review.js'
import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'
import { element } from '../demo.js'

/** A form with “Password” and “Repeat password”. The second one reads the first one. */
function account({ reatomField, reatomForm }, start, { validateOnBlur } = {}) {
  const sent = []
  const password = reatomField(start, 'password')
  const repeat = reatomField('apple', {
    name: 'repeat',
    validateOnBlur,
    validate: ({ state }) => (password() === state ? undefined : 'mismatch'),
  })
  const form = reatomForm(
    { password, repeat },
    { name: 'account', onSubmit: (state) => void sent.push(`${state.password} / ${state.repeat}`) },
  )
  return { form, password, repeat, sent, submit: () => form.submit().catch(() => {}) }
}

const actions = {
  submit: ({ submit }) => submit(),
  async submitTwice({ submit }) {
    await submit()
    await submit()
  },
  async leaveTwice({ repeat }) {
    repeat.focus.out()
    await tick()
    repeat.focus.out()
    await tick()
  },
  async abort({ submit, form }) {
    await submit()
    form.submit.abort()
    await tick()
  },
}

const check = (act, start, next) => async (core) => {
  const app = account(core, start, { validateOnBlur: act === actions.leaveTwice })
  await act(app)
  app.sent.length = 0
  app.password.change(next)
  await tick()
  await app.submit()
  const isSame = next === 'apple'
  const ok = isSame ? app.sent.length === 1 : !app.sent.length && app.form.submit.error()?.message === 'mismatch'
  return {
    value: app.sent.length ? `sent ${app.sent[0]}` : `blocked: ${app.form.submit.error()?.message}`,
    ok,
    text: ok ? 'right' : isSame ? 'the passwords are the same, but it is never sent' : 'different passwords are sent',
  }
}
const both = (name, act) => [
  { name: `${name}, then the passwords become different`, check: check(act, 'apple', 'lemon') },
  { name: `${name}, then the user corrects the password`, check: check(act, 'lemon', 'apple') },
]

/**
 * A booking: the end must not be before the start, and a server checks the number of guests.
 * While the submit waits for the server, the user moves the start to a day after the end.
 */
const checkBooking = (isRepeated) => async ({ reatomField, reatomForm, wrap }) => {
  const sent = []
  const start = reatomField(10, 'start')
  const end = reatomField(12, {
    name: 'end',
    validate: ({ state }) => (state < start() ? 'the end is before the start' : undefined),
  })
  let gate = Promise.resolve()
  const guests = reatomField(1, {
    name: 'guests',
    validate: async () => {
      await wrap(gate)
    },
  })
  const form = reatomForm(
    { start, end, guests },
    { name: 'booking', onSubmit: (state) => void sent.push(`day ${state.start} to ${state.end}`) },
  )
  const submit = () => form.submit().catch(() => {})
  if (isRepeated) {
    await submit()
    sent.length = 0
    guests.change(2)
    await tick()
  }
  const reply = Promise.withResolvers()
  gate = reply.promise
  const submitted = submit()
  await tick()
  start.change(15)
  reply.resolve()
  await submitted
  const ok = sent.length === 0
  return {
    value: ok ? `blocked: ${form.submit.error()?.message}` : `sent ${sent[0]}`,
    ok,
    text: ok ? 'right' : 'the end is before the start, and it is sent',
  }
}

/** Draws one form with real fields. The line above it tells about the last submit. */
function draw(core, root, title, start) {
  const frame = core.context.start()
  const app = frame.run(() => account(core, start))
  const banner = element('div', { className: 'banner', textContent: 'Not submitted yet' })
  const input = (field, label) => {
    const node = element('input', {
      ariaLabel: `${title}: ${label}`,
      value: frame.run(field),
      style: 'width: 4.2rem',
      oninput: () => frame.run(() => field.change(node.value)),
    })
    return node
  }
  const password = input(app.password, 'password')
  const repeat = input(app.repeat, 'repeat password')
  const submit = async () => {
    const before = app.sent.length
    const isSame = password.value === repeat.value
    await frame.run(app.submit)
    const isSent = app.sent.length > before
    banner.className = isSent === isSame ? 'banner' : 'banner failed'
    banner.textContent = isSent
      ? `Sent: ${app.sent.at(-1)}`
      : `Not sent: ${frame.run(() => app.form.submit.error()?.message)}`
  }
  root.append(
    banner,
    element(
      'form',
      {
        className: 'card',
        onsubmit(event) {
          event.preventDefault()
          submit()
        },
      },
      element('strong', {}, title),
      element('div', {}, password, repeat, element('button', {}, 'Save')),
    ),
  )
  return async (next) => {
    await submit()
    await tick()
    await submit()
    await tick()
    password.value = next
    password.oninput()
    await tick()
    await submit()
  }
}

export default {
  title: '“Repeat password” is not checked again after two submits',
  summary:
    'Each form has a password and its repetition. Each button saves a form twice, changes the password, and saves again. 1: v1001 sends two different passwords. 2: v1001 says “mismatch” for two equal passwords, and never sends them. You can also type in the forms.',
  artifact: 'https://github.com/reatom/reatom/pull/1485/artifacts/1',
  builds: compareD157('fix/form-validation-after-resubmit',
    '0fa97fc65c6216687b2e7a9f0c540b2728a067cd',
    '6f147a048da378368766b16294a9fa9563fe33d99dcdf41845b90ddd42947360'),
  demoHeight: '22rem',
  demoOrder: ['1: passwords become different', '2: passwords become equal'],
  demo(core, _, root) {
    root.replaceChildren()
    const first = draw(core, root, '1. Equal at first', 'apple')
    const second = draw(core, root, '2. Different at first', 'lemon')
    return {
      steps: {
        '1: passwords become different': () => first('lemon'),
        '2: passwords become equal': () => second('apple'),
      },
      stop() {},
    }
  },
  scenarios: [
    disableDuringSubmit,
    ...both('Two submits', actions.submitTwice),
    ...both('The field is left twice, with “validateOnBlur”', actions.leaveTwice),
    ...both('One submit and submit.abort()', actions.abort),
    ...both('One submit', actions.submit),
    { name: 'A booking: the start moves behind the end while the first submit waits for a server', check: checkBooking(false) },
    { name: 'The same during a second submit', check: checkBooking(true) },
    { name: 'A validator trims its own field after an await', check: trim(true) },
    { name: 'Correct a name after a server error', check: server,
      group: { area: 'Known limit · inherited from #1482', expanded: true } },
  ],
  notes: [
    'This PR is stacked on #1482, so “This PR” contains #1494, #1482 and this one. The base is v1001.',
    'The forms send nothing: the “server” is a list inside of the page. The fields show the text, so do not type a real password.',
  ],
}

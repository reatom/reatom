import { compareD157 } from '../embedded.js'
import { tick, example } from '../revisit.js'

import { disableDuringSubmit, dates, server, submit, trim } from '../form-review.js'

const signup = (mode) => async ({ reatomForm, reatomField, wrap }) => {
  const gate = Promise.withResolvers()
  const sent = []
  const email = reatomField(mode === 'free' ? 'ann@free.io' : 'ann@taken.io', {
    async validate({ state }) {
      await wrap(gate.promise)
      if (state.includes('taken')) return 'This e-mail is taken'
    },
  })
  const form = reatomForm({ email }, { onSubmit: (state) => { sent.push(state.email) } })
  const first = submit(form)
  await tick()
  if (mode === 'edit') email.change('bob@taken.io')
  if (mode === 'disabled') email.disabled.set(true)
  const second = mode === 'double' || mode === 'free' ? submit(form) : null
  await tick()
  gate.resolve()
  await Promise.all([first, second])
  await tick()
  const error = email.validation().error
  return {
    value: sent.length ? 'Sent ' + sent.join(', ') : error || 'No message',
    ok: mode === 'disabled' ? !sent.length : mode === 'free' ? sent.join() === 'ann@free.io' :
      !sent.length && !form.submitted() && error === 'This e-mail is taken',
  }
}

/** A newsletter form without a server check. Its input handler writes twice in one tick. */
function newsletter({ reatomForm, reatomField }) {
  const sent = []
  const form = reatomForm(
    {
      email: reatomField('', {
        validate: ({ state }) => (state.includes('@') ? undefined : 'Not an e-mail'),
      }),
    },
    {
      name: 'newsletter',
      validateOnChange: true,
      onSubmit: async ({ email }) => void sent.push(email),
    },
  )
  return {
    form,
    sent,
    input(text) {
      form.fields.email.change(text)
      form.fields.email.change(text.trim())
    },
    submit: () => form.submit().catch(() => {}),
  }
}

const result = ({ form, sent }, problem) => {
  const ok = sent.length === 0 && !form.submitted()
  return {
    value: sent.length ? `sent ${sent.join()}` : (form.fields.email.validation().error ?? 'no error'),
    ok,
    text: ok ? 'right' : problem,
  }
}

const checkNewsletter = (texts) => async (core) => {
  const app = newsletter(core)
  for (const text of texts) {
    app.input(text)
    await tick()
  }
  await app.submit()
  await tick()
  return result(app, 'a value that is not an e-mail is sent')
}

const LIMIT = 10
const checkWrongDate = (isLater) => async ({ reatomField, reatomForm }) => {
  let checks = 0
  const sent = []
  const form = reatomForm(
    {
      start: reatomField('2027-03-10', 'start'),
      end: reatomField('2027-03-15', {
        name: 'end',
        validate({ state }) {
          if (++checks > LIMIT) return
          form.validation()
          return state < form.fields.start() ? 'The end is before the start' : undefined
        },
      }),
    },
    { name: 'trip', onSubmit: ({ end }) => void sent.push(end) },
  )
  const off = form.validation.subscribe(() => {})
  form.fields.end.change('2027-03-01')
  if (isLater) await tick()
  await submit(form)
  await tick()
  off()
  const ok = checks === 1 && sent.length === 0
  return {
    value: checks > LIMIT ? `more than ${LIMIT} checks` : `${checks} check, ${sent.length ? 'sent' : 'not sent'}`,
    ok,
    text: ok ? 'right' : 'the check repeats without an end, a real page freezes',
  }
}

const group = { area: 'Known limits of #1482', expanded: true }
export default {
  title: 'Does a double click send a taken e-mail?',
  summary: 'Submit twice before the server replies. The form must show the error and send nothing.',
  artifact: 'https://github.com/reatom/reatom/pull/1482/artifacts/1',
  builds: compareD157('fix/form-submit-aborted-validation',
    '6e4a751cbd6054cf941b00c53ccafae2f1f50136',
    '39af1a02bd9fa08b55b1c2e2a8b8c3224d031cc12454918f0b349ba8fd6abe15'),
  ...example('Double-click Submit', 'ann@taken.io', signup('double')),
  scenarios: [
    disableDuringSubmit,
    { name: 'Double click with a taken e-mail', check: signup('double') },
    { name: 'Edit to another taken e-mail during validation', check: signup('edit') },
    { name: 'One click with a taken e-mail', check: signup('single') },
    { name: 'Double click with a free e-mail', check: signup('free') },
    { name: 'Type ann and a space, then trim in the input handler', check: checkNewsletter(['ann', 'ann ']) },
    { name: 'A sync validator trims its own field', check: trim(false) },
    { name: 'An async validator trims its own field', check: trim(true) },
    { name: 'Change the date and submit in one tick', check: checkWrongDate(false) },
    { name: 'Change the date and submit in the next turn', check: checkWrongDate(true) },
    ...dates.filter((_, i) => i === 0 || i === 5),
    { name: 'Disable the field directly during the e-mail check', check: signup('disabled') },
    { group, name: 'Correct the name after a server error', check: server },
    {
      group, name: 'Double click during payment',
      async check({ reatomForm, wrap }) {
        let payments = 0
        const gate = Promise.withResolvers()
        const form = reatomForm({ order: 'book' }, { async onSubmit() {
          payments++
          await wrap(gate.promise)
        } })
        const first = submit(form)
        await tick()
        const second = submit(form)
        await tick()
        gate.resolve()
        await Promise.all([first, second])
        return { value: payments + ' payments', ok: payments === 1, text: 'expected one payment' }
      },
    },
  ],
  notes: ['The demo uses a local server stub. The date checks stop at 10 calls. Disable Submit during payment. Clear a server error when the user edits the field.'],
}

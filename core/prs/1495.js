import { compareD157 } from '../embedded.js'
import { example, tick } from '../revisit.js'

function signUp({ reatomForm, top }, name, gate) {
  const frame = top()
  const sent = []
  const validate = async (value) => {
    await gate.promise
    return value.name === 'taken'
      ? { issues: [{ message: 'This name is taken', path: ['name'] }] }
      : { value }
  }
  const form = reatomForm(
    { name, city: 'Oslo' },
    {
      name: 'signUp',
      validateOnBlur: true,
      schema: { '~standard': { version: 1, vendor: 'demo', validate } },
      onSubmit: (state) => void sent.push(state.name),
    },
  )
  return {
    form,
    /** Returns what the user gets from one submit. */
    async submit() {
      const before = sent.length
      await form.submit().catch(() => {})
      if (sent.length > before) return `sent: ${sent.at(-1)}`
      const error = frame.run(form.submit.error)?.message ?? 'no error'
      return `not sent, the submit has: ${error}`
    },
  }
}

const check = (mode) => async (core) => {
  const gate = Promise.withResolvers()
  const { form, submit } = signUp(core, mode === 'invalid' ? 'taken' : 'Ann', gate)
  const { name, city } = form.fields
  name.focus.in()
  const answer = submit()
  await tick()
  if (mode === 'edit' || mode === 'stay') name.change('taken')
  if (mode === 'trigger') name.validation.trigger()
  if (['edit', 'tab', 'invalid'].includes(mode)) {
    name.focus.out()
    city.focus.in()
    await tick()
    if (mode === 'edit') city.change('Bergen')
  }
  gate.resolve()
  const result = await answer
  await tick()
  const error = name.validation().error ?? form.submit.error()?.message
  const sent = result.startsWith('sent:')
  const changed = ['edit', 'stay', 'invalid'].includes(mode)
  return {
    value: (sent ? result : 'Not sent') + (error ? ' · ' + error : sent ? '' : ' · no message'),
    ok: changed ? !sent && error === 'This name is taken' : result === 'sent: Ann',
  }
}

const group = { area: 'Known limits of #1495', expanded: true }
// Stock changes outside the form. The customer never edits the quantity.
const orderCheck = (change) => async ({ atom, reatomForm }) => {
  const stock = atom(3, 'stock')
  const reply = Promise.withResolvers()
  const seen = [], sent = []
  const validate = async (value) => {
    const available = stock()
    seen.push(available)
    await reply.promise
    return value.quantity <= available
      ? { value }
      : { issues: [{ path: ['quantity'], message: 'Sold out' }] }
  }
  const order = reatomForm({ quantity: 2 }, {
    name: 'order',
    schema: { '~standard': { version: 1, vendor: 'checkout', validate } },
    validateOnBlur: true,
    onSubmit: (data) => void sent.push(data.quantity),
  })
  const stop = order.validation.subscribe()
  try {
    const field = order.fields.quantity
    field.focus.in()
    await tick()
    const result = order.submit().catch(() => {})
    await tick()
    if (change) stock.set(0)
    await tick()
    field.focus.out()
    await tick()
    reply.resolve()
    await result
    await tick()
    const error = field.validation().error
    return {
      value: `Checked stock ${seen.join(' → ')} · ${sent.length ? 'sent ' + sent.join(', ') : 'not sent'} · ${error || 'no message'}`,
      ok: change ? !sent.length && error === 'Sold out' : sent.length === 1 && sent[0] === 2,
      text: change ? 'Expected Sold out and no order' : 'Expected one order for 2',
    }
  } finally {
    stop()
  }
}

export default {
  title: 'Press Enter, then Tab. Does the form submit?',
  summary: 'The server checks the name. Leave the field before the answer. A valid name should go through once.',
  artifact: 'https://github.com/reatom/reatom/pull/1495/artifacts/1',
  builds: compareD157(
    'fix/form-submit-blur-schema',
    'b5fcb7ba3f536c0621213b35bf333d8eb5105e12',
    'cd3b98129e54ea862fbcfd7aa0db8d6d8edbe4df8a6b2c171a7f03ea65655091',
  ),
  ...example('Press Enter and Tab', 'Ann · Oslo', check('tab')),
  scenarios: [
    { name: 'Enter, then Tab with Ann', check: check('tab') },
    { name: 'Order 2. Stock drops from 3 to 0 between Enter and Tab.', check: orderCheck(true) },
    { name: 'Order 2. Stock stays at 3.', check: orderCheck(false) },
    { name: 'Enter, then Tab with a taken name', check: check('invalid') },
    { name: 'Enter, edit to a taken name, Tab and type in the city', check: check('edit') },
    { name: 'Enter without Tab', check: check('control') },
    { group, name: 'Edit to a taken name without leaving the field', check: check('stay') },
    { group, name: 'Trigger field validation during submit', check: check('trigger') },
  ],
  notes: ['The demo releases the schema only after the last input. If it never answers, a blur can still wait until the submit is aborted.'],
}

import { compare, example, tick } from '../revisit.js'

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
export default {
  title: 'Press Enter, then Tab. Does the form submit?',
  summary: 'The server checks the name. Leave the field before the answer. A valid name should go through once.',
  artifact: 'https://github.com/reatom/reatom/pull/1495/artifacts/1',
  builds: compare('fix/form-submit-blur-schema',
    'b5fcb7ba3f536c0621213b35bf333d8eb5105e12',
    'cd3b98129e54ea862fbcfd7aa0db8d6d8edbe4df8a6b2c171a7f03ea65655091'),
  ...example('Press Enter and Tab', 'Ann · Oslo', check('tab')),
  scenarios: [
    { name: 'Enter, then Tab with Ann', check: check('tab') },
    { name: 'Enter, then Tab with a taken name', check: check('invalid') },
    { name: 'Enter, edit to a taken name, Tab and type in the city', check: check('edit') },
    { name: 'Enter without Tab', check: check('control') },
    { group, name: 'Edit to a taken name without leaving the field', check: check('stay') },
    { group, name: 'Trigger field validation during submit', check: check('trigger') },
  ],
  notes: ['The demo releases the schema only after the last input. If it never answers, a blur can still wait until the submit is aborted.'],
}

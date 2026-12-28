import { tick } from './revisit.js'

export const submit = (form) => form.submit().then(() => 'sent', (error) => error.message)

// Each rule waits for the other field to be checked. Test both blur orders
// and Enter alone. A runaway check must never lock up the browser.
const range = (valid, order) => async ({ computed, reatomField, reatomForm }) => {
  let calls = 0, sent = 0
  const ready = computed(() => end.validation().triggered)
  const start = reatomField(valid ? 0 : 3, {
    async validate() {
      if (++calls > 30) return 'limit'
      if (!ready()) return 'end first'
    },
  })
  const end = reatomField(1, {
    async validate({ state }) {
      if (++calls > 30) return 'limit'
      if (start.validation().triggered && state < start()) return 'late'
    },
  })
  const form = reatomForm({ start, end }, { validateOnBlur: true, onSubmit: () => { sent++ } })
  const off = form.validation.subscribe()
  try {
    for (const field of order === 'Enter' ? [] : order === 'end first' ? [end, start] : [start, end]) {
      field.focus.in()
      await tick()
      field.focus.out()
      await tick()
    }
    const answer = await submit(form)
    await tick()
    return {
      value: calls > 30 ? 'Stopped at 30' : answer,
      ok: calls <= 30 && (valid ? sent === 1 : sent === 0 && answer === 'late'),
      text: valid ? 'expected sent' : 'expected late',
    }
  } finally { off() }
}

export const dates = [false, true].flatMap((valid) =>
  ['Enter', 'end first', 'start first'].map((order) => ({
    name: 'Two async rules · ' + (valid ? '0 → 1' : '3 → 1') + ' · ' + order,
    check: range(valid, order),
  })),
)

export const trim = (asyncRule) => async ({ reatomField, reatomForm, wrap }) => {
  const sent = []
  let calls = 0
  const normalize = (state) => {
    if (++calls > 30) return 'limit'
    if (state !== state.trim()) name.set(state.trim())
  }
  const name = reatomField(' Ann ', {
    validate: asyncRule ? async ({ state }) => {
      await wrap(Promise.resolve())
      return normalize(state)
    } : ({ state }) => normalize(state),
  })
  const form = reatomForm({ name }, { onSubmit: (state) => { sent.push(state.name) } })
  await submit(form)
  await tick()
  await submit(form)
  return { value: JSON.stringify(sent), ok: calls <= 30 && sent.join() === 'Ann,Ann', text: 'expected Ann twice' }
}

export async function server({ reatomField, reatomForm }) {
  const name = reatomField('taken')
  const form = reatomForm({ name, zip: reatomField('10001', { async validate() {} }) }, {
    onSubmit(state) {
      if (state.name === 'taken') {
        name.validation.errors.unshift({ message: 'taken', source: 'submission' })
        throw Error('taken')
      }
    },
  })
  await submit(form)
  name.change('free')
  await tick()
  form.fields.zip.change('10002')
  await tick()
  const value = await submit(form)
  return { value, ok: value === 'sent', text: 'expected the corrected name to pass' }
}

// Return field atoms to the array rule, as in a direct Standard Schema.
export const guestEdit = (schema) => async ({ reatomFieldArray, reatomForm, wrap }) => {
  const gate = Promise.withResolvers()
  let calls = 0, sent = 0
  const unique = async (rows) => {
    if (++calls > 30) return false
    const names = rows.map((row) => row.name())
    const ok = new Set(names).size === names.length
    await wrap(gate.promise)
    return ok
  }
  const validate = schema ? {
    '~standard': { version: 1, vendor: 'demo', async validate(value) {
      return await unique(value) ? { value } : { issues: [{ message: 'duplicate' }] }
    } },
  } : async ({ value }) => {
    if (!await wrap(unique(value))) return 'duplicate'
  }
  const guests = reatomFieldArray([{ name: 'Bob' }, { name: 'Ann' }], { validate })
  const form = reatomForm({ guests }, { onSubmit: () => { sent++ } })
  const pending = submit(form)
  await tick()
  guests.array()[1].name.change('Bob')
  await tick()
  gate.resolve()
  const value = await pending
  return { value, ok: calls > 0 && calls <= 30 && !sent && value === 'duplicate', text: 'expected duplicate' }
}

// A single click locks the field while the server checks the e-mail.
export const disableDuringSubmit = {
  name: 'One click. Disable the fields during submit. The e-mail is taken.',
  async check({ effect, reatomField, reatomForm, wrap }) {
    const reply = Promise.withResolvers()
    const sent = []
    const email = reatomField('ann@taken.io', {
      name: 'signup.email',
      async validate({ state }) {
        await wrap(reply.promise)
        if (state.includes('taken')) return 'taken'
      },
    })
    const form = reatomForm({ email }, { name: 'signup', onSubmit: ({ email }) => void sent.push(email) })
    const stop = form.submit.ready.subscribe()
    const lock = effect(() => { email.disabled.set(!form.submit.ready()) }, 'lock')
    let timer
    try {
      await tick()
      const answer = submit(form)
      await tick()
      const locked = email.disabled()
      reply.resolve()
      const result = await Promise.race([
        answer, new Promise((resolve) => { timer = setTimeout(() => resolve('pending'), 1500) }),
      ])
      return {
        value: sent.length ? 'Sent ' + sent.join(', ') : result === 'pending' ? 'Still waiting' : 'Not sent · ' + result,
        ok: locked && !sent.length && result !== 'pending' && result !== 'sent',
        text: locked ? 'The rejected e-mail must not be sent' : 'The field did not lock',
      }
    } finally {
      clearTimeout(timer)
      lock.unsubscribe()
      stop()
    }
  },
}

import { disableDuringSubmit, guestEdit, server } from '../form-review.js'
import { compareD157 } from '../embedded.js'
import { tick } from '../revisit.js'

/** A form with a title and tags. It needs at least one tag, and no empty one. */
function app({ reatomField, reatomFieldArray, reatomForm }) {
  const submitted = []
  const form = reatomForm(
    {
      title: reatomField('Release notes', 'title'),
      tags: reatomFieldArray(['reatom'], {
        name: 'tags',
        validate: ({ state }) =>
          state.length < 1
            ? 'At least one tag'
            : state.some((tag) => tag() === '')
              ? 'Empty tag'
              : undefined,
      }),
    },
    { name: 'form', onSubmit: (state) => void submitted.push(state) },
  )
  form.focus()
  const submit = () => form.submit().then(() => 'sent', (error) => error.message)
  return { form, tags: form.fields.tags, submit, submitted }
}

const result = (value, expected, text) => ({
  value,
  ok: value === expected,
  text: value === expected ? 'right' : text,
})

/** The server has declined the title. The tags are checked on a server, and they are right. */
async function checkServerError({ reatomField, reatomFieldArray, reatomForm, wrap }) {
  const form = reatomForm(
    {
      title: reatomField('Release notes', 'title'),
      tags: reatomFieldArray(['reatom'], {
        name: 'tags',
        validate: async () => {
          await wrap(Promise.resolve())
        },
      }),
    },
    { name: 'form', onSubmit: () => {} },
  )
  form.fields.title.validation.errors.set([{ source: 'server', message: 'The title is taken' }])
  const answer = await form.submit().then(() => 'sent', (error) => error.message)
  return result(answer, 'The title is taken', 'the error of the server is ignored')
}

/** The tags have an error of the schema. They are reset, and then the title stops the submit. */
async function checkOldSchemaError({ reatomField, reatomFieldArray, reatomForm }) {
  const tags = reatomFieldArray(['bad'], 'tags')
  const title = reatomField('Release notes', {
    name: 'title',
    validate: ({ state }) => (state ? undefined : 'The title is empty'),
  })
  const validate = (value) =>
    value.tags.includes('bad')
      ? { issues: [{ message: 'A bad tag', path: ['tags'] }] }
      : { value }
  const form = reatomForm(
    { title, tags },
    { name: 'form', schema: { '~standard': { version: 1, vendor: 'demo', validate } } },
  )
  await form.submit().catch(() => {})
  const first = tags.validation().error
  tags.reset(['good'])
  title.change('')
  await tick()
  await form.submit().catch(() => {})
  return result(
    `first: ${first ?? 'no error'}, after the reset: ${tags.validation().error ?? 'no error'}`,
    'first: A bad tag, after the reset: no error',
    'the old error comes back',
  )
}

/** The check of the tags reads the errors of the whole form. It can repeat without an end. */
const LIMIT = 50
async function checkReadsForm({ reatomFieldArray, reatomForm }) {
  let checks = 0
  const form = reatomForm(
    {
      tags: reatomFieldArray(['reatom'], {
        name: 'tags',
        validate({ state }) {
          if (++checks > LIMIT) return
          form.validation()
          return state.length ? undefined : 'At least one tag'
        },
      }),
    },
    { name: 'form', onSubmit: () => {} },
  )
  const off = form.validation.subscribe(() => {})
  form.fields.tags.clear()
  await tick()
  const answer = await form.submit().then(() => 'sent', ({ message }) => message)
  await tick()
  off()
  const count = checks > LIMIT ? `more than ${LIMIT}` : checks
  return result(`${answer}, checks: ${count}`, 'At least one tag, checks: 1', 'should be “At least one tag” after 1 check')
}

const group = { area: 'Known limits of #1442', expanded: true }
export default {
  title: 'A form submits with an invalid field array',
  summary:
    'The form needs at least one tag, and no empty tag. Press “Remove all tags” and “Submit”: v1001 sends the form. You can also type in each form.',
  artifact: 'https://github.com/reatom/reatom/pull/1442/artifacts/1',
  builds: compareD157('fix/form-field-array-aggregates',
    '39452606b0ac0b94c28421b5eac0fa19fba0b05b',
    'ed15901d364c9e1a2bf857c910e3cb683218a97119bb10b5deac5b6a1828ba8c'),
  demoHeight: '19rem',
  demoOrder: ['Remove all tags', 'Submit'],
  demo(core, _, root) {
    const { form, tags, submit, submitted } = app(core)
    const make = (tag, props, ...children) => {
      const element = Object.assign(document.createElement(tag), props)
      element.append(...children)
      return element
    }
    const input = (field, label) =>
      make('input', {
        value: field(),
        ariaLabel: label,
        oninput: (event) => field.change(event.target.value),
      })
    let message = 'Not sent yet'
    let failed = false
    const show = () => {
      root.replaceChildren(
        make('form', {
          onsubmit: (event) => {
            event.preventDefault()
            steps.Submit()
          },
        },
          make('label', {}, 'Title ', input(form.fields.title, 'Title')),
          make('fieldset', {}, make('legend', {}, 'Tags'),
            ...tags.array().map((tag, i) => input(tag, `Tag ${i + 1}`)),
            ...(tags.array().length ? [] : ['no tags'])),
          make('button', {}, 'Submit'),
          make('output', { className: failed ? 'problem' : '' }, ` ${message}`),
          make('small', {}, `Changed: ${form.focus().dirty ? 'yes' : 'no'}. Forms that the server got: ${submitted.length}`),
        ),
      )
    }
    const steps = {
      'Remove all tags': () => {
        tags.clear()
        show()
      },
      'Add an empty tag': () => {
        tags.create('')
        show()
      },
      'Fill the tag': () => {
        tags.array().at(-1)?.change('forms')
        show()
      },
      async Submit() {
        const answer = await submit()
        failed = answer !== 'sent'
        const count = tags.array().length
        message = failed
          ? `Not sent: ${answer}`
          : `Sent with ${count} ${count === 1 ? 'tag' : 'tags'}`
        show()
      },
    }
    show()
    return { steps, stop() {} }
  },
  scenarios: [
    disableDuringSubmit,
    {
      name: 'Remove all tags and submit',
      async check(core) {
        const { tags, submit } = app(core)
        tags.clear()
        return result(await submit(), 'At least one tag', 'an invalid form was sent')
      },
    },
    {
      name: 'Submit with an empty tag',
      async check(core) {
        const { tags, submit } = app(core)
        tags.create('')
        return result(await submit(), 'Empty tag', 'an invalid form was sent')
      },
    },
    {
      name: 'Fill the empty tag after the error, submit again',
      async check(core) {
        const { tags, submit } = app(core)
        const tag = tags.create('')
        await submit()
        tag.change('forms')
        return result(await submit(), 'sent', 'a valid form is blocked')
      },
    },
    {
      name: 'Remove all tags: is the form changed?',
      check(core) {
        const { form, tags } = app(core)
        tags.clear()
        core.notify()
        return result(form.focus().dirty ? 'yes' : 'no', 'yes', 'the form misses the change')
      },
    },
    { name: 'The server declined the title, and the tags are checked async', check: checkServerError },
    { name: 'The check of the tags reads its form, and there is no tag', check: checkReadsForm },
    { name: 'The tags are reset after an error of the schema, and then the title stops the submit', check: checkOldSchemaError },
    { name: 'Change Ann to Bob during the async array check', check: guestEdit(false) },
    { name: 'Make the same edit during the array schema check', check: guestEdit(true) },
    { group, name: 'Correct a name after a server error', check: server },
    {
      group, name: 'Validate a list of strings with a direct array schema',
      async check({ reatomFieldArray, reatomForm }) {
        const tags = reatomFieldArray(['forms'], { validate: { '~standard': {
          version: 1, vendor: 'demo', validate(value) {
            return value.every((item) => typeof item === 'string') ? { value } :
              { issues: [{ message: 'Expected a string' }] }
          },
        } } })
        const form = reatomForm({ tags })
        const value = await form.submit().then(() => 'sent', (e) => e.message)
        return { value, ok: value === 'sent', text: 'expected sent' }
      },
    },
    {
      group, name: 'Submit empty tags, clear the title and submit again',
      async check({ reatomField, reatomFieldArray, reatomForm }) {
        const tags = reatomFieldArray([])
        const title = reatomField('Notes', { validate: ({ state }) => state ? undefined : 'Required' })
        const form = reatomForm({ tags, title }, { schema: { '~standard': {
          version: 1, vendor: 'demo', validate: () => ({ issues: [{ message: 'Need tags', path: ['tags'] }] }),
        } } })
        await form.submit().catch(() => {})
        const before = tags.validation().error
        title.change('')
        await tick()
        await form.submit().catch(() => {})
        const after = tags.validation().error
        return { value: before + ' → ' + (after || 'no message'), ok: before === 'Need tags' && after === before }
      },
    },
  ],
  notes: [
    'A limit: if another field stops the submit, an old message of the schema on the tags disappears until the schema runs again. v1001 keeps it.',
    'This PR is stacked on #1485, so “This PR” contains #1494, #1482, #1485 and this one. The base is v1001.',
    'Your tab is safe: this page stops an endless check after 50 times.',
  ],
}

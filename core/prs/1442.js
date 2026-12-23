import { v1001 } from '../builds.js'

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

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** The server has declined the title. The tags are checked on a server, and they are right. */
async function checkServerError({ reatomField, reatomFieldArray, reatomForm, sleep, wrap }) {
  const form = reatomForm(
    {
      title: reatomField('Release notes', 'title'),
      tags: reatomFieldArray(['reatom'], {
        name: 'tags',
        validate: async () => {
          await wrap(sleep(10))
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
  await pause(5)
  await form.submit().catch(() => {})
  return result(
    `first: ${first ?? 'no error'}, after the reset: ${tags.validation().error ?? 'no error'}`,
    'first: A bad tag, after the reset: no error',
    'the old error comes back',
  )
}

/** The schema needs a tag. The user sees this, empties the title and submits again. */
async function checkSchemaErrorStays({ reatomField, reatomFieldArray, reatomForm }) {
  const tags = reatomFieldArray([], 'tags')
  const title = reatomField('Release notes', {
    name: 'title',
    validate: ({ state }) => (state ? undefined : 'The title is empty'),
  })
  const validate = (value) =>
    value.tags.length ? { value } : { issues: [{ message: 'need tags', path: ['tags'] }] }
  const form = reatomForm(
    { title, tags },
    { name: 'form', schema: { '~standard': { version: 1, vendor: 'demo', validate } } },
  )
  await form.submit().catch(() => {})
  title.change('')
  await pause(5)
  await form.submit().catch(() => {})
  return result(
    `title: ${title.validation().error ?? 'no message'}, tags: ${tags.validation().error ?? 'no message'}`,
    'title: The title is empty, tags: need tags',
    'the message of the tags is gone, and there is still no tag',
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
  // The library writes to the console when it stops a loop itself.
  const { error, log } = console
  console.error = console.log = () => {}
  form.fields.tags.clear()
  await pause(5)
  const answer = await Promise.race([
    form.submit().then(() => 'sent', ({ message }) => message),
    pause(300).then(() => 'no answer'),
  ])
  await pause(50)
  Object.assign(console, { error, log })
  off()
  const count = checks > LIMIT ? `more than ${LIMIT}` : checks
  return result(`${answer}, checks: ${count}`, 'At least one tag, checks: 1', 'should be “At least one tag” after 1 check')
}

export default {
  title: 'A form submits with an invalid field array',
  summary:
    'The form needs at least one tag, and no empty tag. Press “Remove all tags” and “Submit”: “Before” sends the form. You can also type in each form.',
  artifact: 'https://github.com/reatom/reatom/pull/1442/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'Earlier version',
      branch: 'fix/form-field-array-aggregates',
      commit: 'd91b16beb97769de7634c88571efce13cf7c1d3a',
      packages: {
        '@reatom/core': 'cfcc38b79f103ddeadb5d14a76c270a1482adfa7f773af740940962951cfbe48',
      },
    },
    {
      label: 'This PR',
      branch: 'fix/form-field-array-aggregates',
      commit: 'f1277f8a72df6a41ea5dc182ddec2ba93611e272',
      packages: {
        '@reatom/core': '6dce58b3a29a506b98b808a4bc0f582cb17e74298efbe0b5e043529a041eea66',
      },
    },
  ],
  demoHeight: '15rem',
  demoOrder: ['Remove all tags', 'Submit', 'Add an empty tag', 'Submit', 'Fill the tag', 'Submit'],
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
    { name: 'The schema needs a tag. The user empties the title and submits again', check: checkSchemaErrorStays },
  ],
  notes: [
    'The page also shows an earlier version of this PR, which was wrong in two rows. The last row was wrong only in another earlier version, fbee68b1.',
    'This PR is stacked on #1485, so “This PR” contains #1494, #1482, #1485 and this one. “Before” is v1001.',
    'Your tab is safe: this page stops an endless check after 50 times.',
  ],
}

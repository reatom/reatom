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

export default {
  title: 'A form submits with an invalid field array',
  summary:
    'The form needs at least one tag, and no empty tag. Press “Remove all tags” and “Submit”: “Before” sends the form. You can also type in each form.',
  artifact: 'https://github.com/reatom/reatom/pull/1442/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-field-array-aggregates',
      commit: 'd91b16beb97769de7634c88571efce13cf7c1d3a',
      packages: {
        '@reatom/core': 'cfcc38b79f103ddeadb5d14a76c270a1482adfa7f773af740940962951cfbe48',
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
  ],
}

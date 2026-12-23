import { v1001 } from '../builds.js'
import { element, pause } from '../demo.js'

/** A sign-up form. Its schema asks a server if the name is free, which takes `delay` ms. */
function signUp({ reatomForm, top }, name, delay) {
  const frame = top()
  const sent = []
  const validate = async (value) => {
    await pause(delay)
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

const check = (name, hasTab, want) => async (core) => {
  const { form, submit } = signUp(core, name, 20)
  form.fields.name.focus.in()
  const answer = submit() // Enter
  await pause(5)
  if (hasTab) {
    form.fields.name.focus.out()
    form.fields.city.focus.in()
  }
  const value = await answer
  await pause(40)
  const ok = value === want
  return { value, ok, text: ok ? 'right' : `should be “${want}”` }
}

/** Draws a form with real fields. The line above it tells about the last submit. */
function draw(core, root, title, name) {
  const frame = core.context.start()
  const { form, submit } = frame.run(() => signUp(core, name, 1000))
  const { fields } = form
  const banner = element('div', { className: 'banner', textContent: `${title}: not submitted yet` })
  const input = (field, label) => {
    const node = element('input', {
      ariaLabel: `${title}: ${label}`,
      value: frame.run(field),
      style: 'width: 5rem',
      oninput: () => frame.run(() => field.change(node.value)),
      onfocus: () => frame.run(() => field.focus.in()),
      onblur: () => frame.run(() => field.focus.out()),
    })
    return node
  }
  const message = element('div', { className: 'problem' })
  const stop = frame.run(() =>
    fields.name.validation.subscribe(({ error }) => {
      message.textContent = error ?? ''
    }),
  )
  const nameInput = input(fields.name, 'name')
  const cityInput = input(fields.city, 'city')
  const send = async () => {
    banner.className = 'banner busy'
    banner.textContent = `${title}: the server checks the name…`
    const answer = await frame.run(submit)
    const isRight = nameInput.value === 'taken' ? answer.endsWith('is taken') : answer.startsWith('sent')
    banner.className = isRight ? 'banner' : 'banner failed'
    banner.textContent = `${title}: ${answer}`
  }
  root.append(
    banner,
    element(
      'form',
      {
        className: 'card',
        onsubmit(event) {
          event.preventDefault()
          send()
        },
      },
      element('div', {}, nameInput, cityInput, element('button', {}, 'Send')),
      message,
    ),
  )
  return {
    stop,
    async enterAndTab() {
      frame.run(() => fields.name.focus.in())
      send()
      await pause(200)
      frame.run(() => {
        fields.name.focus.out()
        fields.city.focus.in()
      })
    },
  }
}

export default {
  title: 'Enter and then Tab: the form is not sent',
  summary:
    'The form has “validateOnBlur”, and its schema asks a server if the name is free. This takes one second. Press Enter in the name, and then Tab while the server checks it. Or use the two buttons. “Before” does not send the form, and nothing tells the user why. The name “taken” is taken.',
  artifact: 'https://github.com/reatom/reatom/pull/1495/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-submit-blur-schema',
      commit: '87c62812607738925410a8bb72c343f9286941c8',
      packages: {
        '@reatom/core': '05e815790d13ee3952e90044908e1f40e402ed870a805ad96313b466316b74b3',
      },
    },
  ],
  demoHeight: '19rem',
  demoOrder: ['1: Enter, then Tab', 1400, '2: the same with a taken name', 1400],
  demo(core, _, root) {
    root.replaceChildren()
    const free = draw(core, root, '1', 'Ann')
    const taken = draw(core, root, '2', 'taken')
    return {
      steps: {
        '1: Enter, then Tab': free.enterAndTab,
        '2: the same with a taken name': taken.enterAndTab,
      },
      stop() {
        free.stop()
        taken.stop()
      },
    }
  },
  scenarios: [
    { name: 'Enter, then Tab', check: check('Ann', true, 'sent: Ann') },
    { name: 'Enter, then Tab, and the name is taken', check: check('taken', true, 'not sent, the submit has: This name is taken') },
    { name: 'Only Enter', check: check('Ann', false, 'sent: Ann') },
  ],
  notes: [
    'With a taken name, the submit of “Before” has no error too. But the field shows the message a second later, after its own check.',
    'The server is a fake one inside of the page. Nothing that you type leaves this page.',
    'Limit: an edit during the check, and then Tab. The form sends the value from before the edit, as “Before” does for an edit without Tab.',
  ],
}

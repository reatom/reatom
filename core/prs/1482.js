import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A sign-up form. The server looks for the e-mail, which takes `delay` ms. */
function signUp({ reatomForm, reatomField, sleep, wrap }, delay) {
  const sent = []
  const form = reatomForm(
    {
      email: reatomField('ann@taken.io', {
        validate: async ({ state }) => {
          await wrap(sleep(delay))
          return state.includes('taken') ? 'This e-mail is taken' : undefined
        },
      }),
    },
    { name: 'signUp', onSubmit: async ({ email }) => void sent.push(email) },
  )
  return {
    form,
    sent,
    input: (text) => form.fields.email.change(text),
    submit: () => form.submit().catch(() => {}),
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

const checkSignUp = (act) => async (core) => {
  const app = signUp(core, 50)
  app.submit()
  await pause(15)
  act?.(app)
  await pause(200)
  return result(app, 'a taken e-mail is sent, the page says “Welcome!”')
}

const checkNewsletter = (texts) => async (core) => {
  const app = newsletter(core)
  for (const text of texts) {
    app.input(text)
    await pause(20)
  }
  app.submit()
  await pause(50)
  return result(app, 'a value that is not an e-mail is sent')
}

/** Draws a form, and a line with everything that the server got. */
function draw({ computed, context }, create, { title, button, isValid }) {
  const element = (tag, props, ...children) => {
    const node = Object.assign(document.createElement(tag), props)
    node.append(...children)
    return node
  }
  // An own context, so “Start again” cannot get the result of an old check.
  const frame = context.start()
  const { form, sent, input, submit } = frame.run(create)
  const { email } = form.fields

  // The list of sent values is not an atom, so draw it after each submit.
  const send = () => frame.run(submit).then(() => setTimeout(show))
  const server = element('div', {})
  const message = element('div', {})
  const field = element('input', {
    type: 'text',
    inputMode: 'email',
    autocapitalize: 'off',
    style: 'width: 8.5rem',
    ariaLabel: `${title}: e-mail`,
    value: frame.run(email),
    oninput: () => frame.run(() => input(field.value)),
  })
  const card = element(
    'form',
    {
      className: 'card',
      onsubmit(event) {
        event.preventDefault()
        send()
      },
    },
    element('strong', {}, title),
    element('div', {}, field, element('button', {}, button)),
    message,
  )
  const show = () =>
    frame.run(() => {
      const { error, validating } = email.validation()
      server.className = sent.every(isValid) ? 'banner' : 'banner failed'
      server.textContent = `Sent to the server: ${sent.join(', ') || 'nothing'}`
      message.className = error ? 'problem' : ''
      message.textContent = form.submitted()
        ? 'Welcome!'
        : validating
          ? 'Checking the e-mail…'
          : (error ?? 'No error')
    })
  const stop = frame.run(() =>
    computed(() => [email.validation(), form.submitted()], 'view').subscribe(() =>
      setTimeout(show),
    ),
  )
  show()
  return {
    nodes: [server, card],
    stop,
    submit: send,
    type(text) {
      field.value = text
      field.oninput()
    },
  }
}

export default {
  title: 'A form sends a value that does not pass its check',
  summary:
    'There are two ways, and you can try both in the forms. 1: double-click “Sign up”. The server needs one second to check if the e-mail is free, and the second click comes while this check runs. 2: type “ann” and a space in the second form, and press “Subscribe”. Its input handler writes the text, and then the text without the space.',
  state: 'Known defect in this build: a form can loop if a validator reads form.validation() and returns an error. In repair.',
  artifact: 'https://github.com/reatom/reatom/pull/1482/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-submit-aborted-validation',
      commit: '65cb4bdd72b46d9450e8c7aedd4fa3622972ef86',
      packages: {
        '@reatom/core': '499c884e140fdd0aa846747907643b3eb848c23d0092305aa06d5a1456678ab3',
      },
    },
  ],
  demoHeight: '27rem',
  demoOrder: ['1: double click “Sign up”', 600, '2: type “ann” and a space, then send', 600],
  demo(core, _, root) {
    const first = draw(core, () => signUp(core, 1000), {
      title: '1. Sign up',
      button: 'Sign up',
      isValid: (value) => !value.includes('taken'),
    })
    const second = draw(core, () => newsletter(core), {
      title: '2. Newsletter',
      button: 'Subscribe',
      isValid: (value) => value.includes('@'),
    })
    root.replaceChildren(...first.nodes, ...second.nodes)
    return {
      steps: {
        '1: double click “Sign up”': async () => {
          first.submit()
          await pause(100)
          first.submit()
        },
        '2: type “ann” and a space, then send': async () => {
          second.type('ann')
          await pause(400)
          second.type('ann ')
          await pause(400)
          second.submit()
        },
      },
      stop() {
        first.stop()
        second.stop()
      },
    }
  },
  scenarios: [
    { name: 'Two clicks', check: checkSignUp(({ submit }) => submit()) },
    {
      name: 'One click, then an edit to another taken e-mail',
      check: checkSignUp(({ input }) => input('bob@taken.io')),
    },
    { name: 'One click', check: checkSignUp() },
    {
      name: 'The input handler writes “ann ” and then “ann” in one tick, then submit',
      check: checkNewsletter(['ann', 'ann ']),
    },
    { name: 'The same form without the space', check: checkNewsletter(['ann']) },
  ],
  notes: ['The server is a fake one inside of the page. Nothing that you type leaves this page.'],
}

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

/**
 * A trip whose end date reads the validation of the form, and a component shows this
 * validation. The check can repeat without an end, so it stops after 50 times.
 */
const LIMIT = 50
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
  // The library writes to the console when it stops a loop itself.
  const { error, log } = console
  console.error = console.log = () => {}
  form.fields.end.change('2027-03-01')
  if (isLater) await pause(5)
  await Promise.race([form.submit().catch(() => {}), pause(200)])
  await pause(50)
  Object.assign(console, { error, log })
  off()
  const ok = checks === 1 && sent.length === 0
  return {
    value: checks > LIMIT ? `more than ${LIMIT} checks` : `${checks} check, ${sent.length ? 'sent' : 'not sent'}`,
    ok,
    text: ok ? 'right' : 'the check repeats without an end, a real page freezes',
  }
}

export default {
  title: 'A form sends a value that does not pass its check',
  summary:
    'There are two ways, and you can try both in the forms. 1: double-click “Sign up”. The server needs one second to check if the e-mail is free, and the second click comes while this check runs. 2: type “ann” and a space in the second form, and press “Subscribe”. Its input handler writes the text, and then the text without the space.',
  artifact: 'https://github.com/reatom/reatom/pull/1482/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-submit-aborted-validation',
      commit: 'f7fc55f92af0309dfdd387eb70a61f0f1b21b493',
      packages: {
        '@reatom/core': '4b62caad61598e2d46d6ffafa0de223afefb7a9669da2d2bafa6783098245517',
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
    {
      name: 'A check reads the validation of its form: a wrong date, and a submit a moment later',
      check: checkWrongDate(true),
    },
    { name: 'The same, and the submit comes in the same tick', check: checkWrongDate(false) },
  ],
  notes: [
    'The server is a fake one inside of the page. Nothing that you type leaves this page.',
    'This PR contains #1494, which repairs the check that repeats without an end. Your tab is safe: this page stops such a check after 50 times.',
    'A limit: two async validators that read the validation of each other. The form can be sent although one of them would fail. “Before” rejects it in two of three such cases, and never ends in the third.',
    'Another limit: an async validator that puts a new object into its own field after an await. The submit then checks again without an end. “Before” checks once and sends the form.',
  ],
}

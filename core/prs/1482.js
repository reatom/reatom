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
  return { form, sent, submit: () => void form.submit().catch(() => {}) }
}

const check = (act) => async (core) => {
  const { form, sent, submit } = signUp(core, 50)
  submit()
  await pause(15)
  act?.(form, submit)
  await pause(200)
  const ok = sent.length === 0 && !form.submitted()
  return {
    value: sent.length ? `sent ${sent.join()}` : form.fields.email.validation().error,
    ok,
    text: ok ? 'right' : 'a taken e-mail is sent, the page says “Welcome!”',
  }
}

export default {
  title: 'A double click on “Sign up” sends a taken e-mail',
  summary:
    'Double-click “Sign up” in a form, or use the button for both sides. The server needs one second to check if the e-mail is free, and the second click comes while this check runs. Each e-mail with the word “taken” is taken.',
  artifact: 'https://github.com/reatom/reatom/pull/1482/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-submit-aborted-validation',
      commit: 'ed11bb474e9dedbc1a460b86c7466220931cd9c9',
      packages: {
        '@reatom/core': '06bf378cf717842fd0f01cbf05ad32d5fde73c596f3177df44ff27a152a50c91',
      },
    },
  ],
  demoHeight: '15rem',
  demoOrder: ['Double click “Sign up”', 600], // 600 ms more for the slow server
  demo(core, _, root) {
    const { computed, context } = core
    // An own context, so “Start again” cannot get the result of an old check.
    const frame = context.start()
    const { form, sent, submit } = frame.run(() => signUp(core, 1000))
    const { email } = form.fields
    const submitForm = () => frame.run(submit)

    const server = document.createElement('div')
    const card = Object.assign(document.createElement('form'), { className: 'card', noValidate: true })
    const input = Object.assign(document.createElement('input'), { type: 'email', ariaLabel: 'E-mail' })
    const message = document.createElement('p')
    card.append(input, Object.assign(document.createElement('button'), { textContent: 'Sign up' }), message)
    card.onsubmit = (event) => {
      event.preventDefault()
      submitForm()
    }
    input.oninput = () => frame.run(() => email.change(input.value))
    root.replaceChildren(server, card)

    const show = () =>
      frame.run(() => {
        const { error, validating } = email.validation()
        const isWrong = sent.some((value) => value.includes('taken'))
        server.className = isWrong ? 'banner failed' : 'banner'
        server.textContent = `Sent to the server: ${sent.join(', ') || 'nothing'}`
        if (input.value !== email()) input.value = email()
        message.className = error ? 'problem' : ''
        message.textContent = form.submitted()
          ? 'Welcome!'
          : validating
            ? 'Checking the e-mail…'
            : (error ?? 'Not sent yet')
      })
    const off = frame.run(() =>
      computed(() => [email(), email.validation(), form.submitted()], 'view').subscribe(() =>
        setTimeout(show),
      ),
    )
    show()
    return {
      steps: {
        'Double click “Sign up”': async () => {
          submitForm()
          await pause(100)
          submitForm()
        },
      },
      stop: off,
    }
  },
  scenarios: [
    { name: 'Two clicks', check: check((_, submit) => submit()) },
    {
      name: 'One click, then an edit to another taken e-mail',
      check: check((form) => form.fields.email.change('bob@taken.io')),
    },
    { name: 'One click', check: check() },
  ],
  notes: ['The server is a fake one inside of the page. Nothing that you type leaves this page.'],
}

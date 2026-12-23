import { v1001 } from '../builds.js'
import { pause } from '../demo.js'

const LIMIT = 60 // the check would repeat for ever and freeze this page

/** A booking. The end date reads the validation of its form. */
const booking = ({ reatomForm, reatomField, sleep, wrap }, { read, isAsync }) => {
  let checks = 0
  const form = reatomForm(
    {
      start: reatomField(3, 'start'),
      end: reatomField(1, {
        name: 'end',
        validate: ({ state }) => {
          if (++checks > LIMIT) return undefined
          read(form)
          const error = state < form.fields.start() ? 'late' : undefined
          return isAsync ? wrap(sleep()).then(() => error) : error
        },
      }),
    },
    { name: 'booking' },
  )
  return { form, count: () => checks }
}

const check = (options, value) => async (core) => {
  // The old build logs an error for each stop of its recursion.
  const { error } = console
  console.error = () => {}
  const { form, count } = booking(core, options)
  const off = form.validation.subscribe(() => {})
  form.fields.end.change(value)
  await pause(5)
  form.submit().catch(() => {})
  await pause(150)
  off()
  console.error = error
  const checks = count()
  const ok = checks === 1
  return {
    value: checks > LIMIT ? `more than ${LIMIT} checks` : `${checks} check`,
    ok,
    text: ok ? 'right' : 'the check repeats without an end',
  }
}

const ofForm = (form) => form.validation()
const own = (form) => form.fields.end.validation()

export default {
  title: 'A validator that reads its form freezes the page',
  summary:
    'The end date of a booking reads form.validation(), and a component shows this validation. The number is how many times one submit checks the end date. This page stops the check after 60 times.',
  artifact: 'https://github.com/reatom/reatom/pull/1494/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 'fix/form-validation-own-result',
      commit: 'e4fb33096807f92cab7aadca6e7daaaa4d896d69',
      packages: {
        '@reatom/core': '23ac913948d55f8f2c16549546d76b353540550743a5ed58c0c0c7eb8b4ba9c6',
      },
    },
  ],
  notes: [
    'Your tab is safe: each check stops after 60 times. In a real app the page would freeze.',
    'A limit: two async validators that read the validation of each other. The form can be sent although one of them would fail. “Before” rejects it in two of three such cases, and never ends in the third.',
  ],
  scenarios: [
    { name: 'Reads the form, wrong date', check: check({ read: ofForm }, 2) },
    { name: 'Reads the form, right date', check: check({ read: ofForm }, 5) },
    { name: 'Reads the form, async, wrong date', check: check({ read: ofForm, isAsync: true }, 2) },
    { name: 'Reads the form, async, right date', check: check({ read: ofForm, isAsync: true }, 5) },
    { name: 'Reads itself, async, right date', check: check({ read: own, isAsync: true }, 5) },
    { name: 'Reads only values', check: check({ read: () => {} }, 2) },
  ],
}

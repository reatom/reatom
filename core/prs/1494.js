import { compareD157 } from '../embedded.js'
import { dates, submit } from '../form-review.js'
import { tick, example } from '../revisit.js'

const LIMIT = 5 // the check would repeat for ever and freeze this page

/** A booking. The end date reads the validation of its form. */
const booking = ({ reatomForm, reatomField, wrap }, { read, isAsync }) => {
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
          return isAsync ? wrap(Promise.resolve()).then(() => error) : error
        },
      }),
    },
    { name: 'booking' },
  )
  return { form, count: () => checks }
}

const check = (options, value) => async (core) => {
  const { form, count } = booking(core, options)
  const off = form.validation.subscribe(() => {})
  form.fields.end.change(value)
  await tick()
  const answer = await submit(form)
  await tick()
  off()
  const checks = count()
  const ok = checks === 1 && answer === (value < 3 ? 'late' : 'sent')
  return {
    value: checks > LIMIT ? `more than ${LIMIT} checks` : `${checks} check · ${answer}`,
    ok,
    text: ok ? 'right' : 'the check repeats without an end',
  }
}

const ofForm = (form) => form.validation()
const own = (form) => form.fields.end.validation()

export default {
  title: 'A validator that reads its form freezes the page',
  summary:
    'The end date of a booking reads form.validation(), and a component shows this validation. The number is how many times one submit checks the end date. This page stops the check after five calls.',
  artifact: 'https://github.com/reatom/reatom/pull/1494/artifacts/1',
  builds: compareD157(
    'fix/form-validation-own-result',
    '7ae47968b7de698df330099dd3dd08a617e576cc',
    '8dc87777fe09492db364a522edd00c155be595c800b4e7bc4c4f135e1fd6dee9',
  ),
  ...example('Submit 3 → 2', 'Start 3 · end 2', check({ read: ofForm }, 2)),
  notes: [
    'The two date rules wait for the other field to be checked. Each pair stops at 30 checks. A reversed range should return “late”.',
    'Use this change with #1482. A stopped check can still let a submit through on this build alone.',
  ],
  scenarios: [
    { name: 'Reads the form, wrong date', check: check({ read: ofForm }, 2) },
    { name: 'Reads the form, right date', check: check({ read: ofForm }, 5) },
    { name: 'Reads the form, async, wrong date', check: check({ read: ofForm, isAsync: true }, 2) },
    { name: 'Reads the form, async, right date', check: check({ read: ofForm, isAsync: true }, 5) },
    { name: 'Reads itself, async, right date', check: check({ read: own, isAsync: true }, 5) },
    { name: 'Reads only values', check: check({ read: () => {} }, 2) },
    ...dates,
    {
      name: 'Skip a date rule while the other one is running',
      group: { area: 'Known limit · circular checks', expanded: true },
      async check({ reatomField, reatomForm, wrap }) {
        let calls = 0
        const start = reatomField(3, { async validate() {
          if (++calls > 10) return 'limit'
          end.validation()
          await wrap(Promise.resolve())
        } })
        const end = reatomField(1, { async validate({ state }) {
          if (++calls > 10) return 'limit'
          const pending = start.validation().validating
          const late = state < start()
          await wrap(Promise.resolve())
          if (!pending && late) return 'late'
        } })
        const form = reatomForm({ start, end })
        const off = form.validation.subscribe()
        const value = await submit(form)
        await tick()
        off()
        return { value: calls > 10 ? 'Stopped at 10' : value, ok: value === 'late' && calls <= 10, text: 'expected late' }
      },
    },
  ],
}

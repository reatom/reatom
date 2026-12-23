// Three fields with rules for each other. A validator reads the values or the validation
// of other fields, or that of the form. A form that was sent must be right.
import { Mismatch, settle } from './model.mjs'

const NAMES = ['a', 'b', 'c']
const LIMIT = 150 // checks of one program, more is a loop
const totals = { steps: 0, checks: 0, sent: 0 }
let programs = 0

export default {
  generate(r, settings = {}) {
    const kinds = settings.values === '1' ? ['none', 'less'] : null
    return {
      fields: NAMES.map(() => ({
        isAsync: r.chance(0.5),
        isPartly: r.chance(0.3),
        value: r.int(3),
        // `less`: not less than another field. `form`, `other`: read a validation.
        rule: r.pick(kinds ?? ['none', 'less', 'form', 'other']),
        other: r.pick(NAMES),
      })),
      validateOnChange: r.chance(0.5),
      isWatched: r.chance(0.5),
      // `--set race=1`: the last submit comes in the same tick as the last change.
      race: settings.race === '1',
      steps: Array.from({ length: 2 + r.int(8) }, () => ({
        op: r.weighted({ change: 5, submit: 2, trigger: 1, check: 1, tick: 5 }),
        name: r.pick(NAMES),
        value: r.int(4),
      })),
      // The last draws, so a seed keeps its steps.
      // `--set array=1`: an array with an async check changes before the last submit.
      array: settings.array === '1',
      // `--set edit=1`: a field changes while the last submit waits.
      edit:
        settings.edit === '1'
          ? { name: r.pick(NAMES), value: r.int(4), wait: r.int(3) }
          : null,
    }
  },
  async run(
    core,
    { fields, validateOnChange, isWatched, race, steps, array, edit },
  ) {
    const { reatomField, reatomFieldArray, reatomForm, sleep, wrap } = core
    await settle()
    core.context.reset()
    let checks = 0
    let sent = null
    let broken = null // the problem of a form that was sent
    const values = Object.fromEntries(
      NAMES.map((name, i) => [name, fields[i].value]),
    )
    /**
     * The model: only values decide, so the order of the checks is not
     * important.
     */
    const problemOf = (name, values) => {
      const { rule, other } = fields[NAMES.indexOf(name)]
      if (values[name] === 0) return 'empty'
      if (rule === 'less' && other !== name && values[name] < values[other])
        return 'less'
      return undefined
    }
    const validate = (name, { isAsync, isPartly, rule, other }) => {
      const check = (state) => {
        if (state === 0) return 'empty'
        const field = form.fields[other]
        if (rule === 'less' && other !== name && state < field()) return 'less'
        if (rule === 'form') form.validation()
        if (rule === 'other' && other !== name) field.validation()
        return undefined
      }
      return ({ state }) => {
        totals.checks++
        if (++checks > LIMIT) return undefined // do not freeze the page
        const error = check(state)
        // Some checks ask the server only for some values.
        return isAsync && (!isPartly || state % 2)
          ? wrap(sleep(1)).then(() => error)
          : error
      }
    }
    const list = array
      ? reatomFieldArray(['x'], {
          name: 'list',
          validate: async () => {
            await wrap(sleep(2))
          },
        })
      : null
    const form = reatomForm(
      {
        ...Object.fromEntries(
          NAMES.map((name, i) => [
            name,
            reatomField(fields[i].value, {
              name,
              validate: validate(name, fields[i]),
            }),
          ]),
        ),
        ...(list && { list }),
      },
      {
        name: `p${++programs}`,
        validateOnChange,
        onSubmit: async (state) => {
          totals.sent++
          sent = { ...state }
          const name = NAMES.find((each) => problemOf(each, state))
          if (name) broken ??= problemOf(name, state)
        },
      },
    )
    const off = isWatched ? form.validation.subscribe(() => {}) : () => {}
    const pause = async () => {
      for (let i = 0; i < 4; i++) {
        await new Promise((resolve) => setTimeout(resolve, 2))
        if (checks > LIMIT) throw new Mismatch('a check repeats without an end')
      }
    }
    const submit = () => void form.submit().catch(() => {})
    for (const { op, name, value } of steps) {
      totals.steps++
      if (op === 'change') {
        form.fields[name].change(value)
        values[name] = value
      } else if (op === 'submit') submit()
      else if (op === 'trigger') form.fields[name].validation.trigger()
      else if (op === 'check') form.validation.trigger()
      else await settle()
    }
    list?.create('y')
    if (!race) await pause()
    sent = null
    submit()
    if (edit) {
      for (let i = 0; i < edit.wait; i++) await settle()
      form.fields[edit.name].change(edit.value)
      values[edit.name] = edit.value
    }
    await pause()
    if (broken) throw new Mismatch(`an invalid form is sent: ${broken}`)
    // After an edit, the values before it can be sent too.
    if (!edit) {
      const wrong = NAMES.find((name) => problemOf(name, values))
      if (sent && wrong)
        throw new Mismatch(
          `an invalid form is sent: ${problemOf(wrong, values)}`,
        )
      if (!sent && !wrong) throw new Mismatch('a valid form is not sent')
    }
    off()
    for (const name of NAMES) form.fields[name].validation.trigger.abort('end')
    await settle()
    if (core.isConnected(form.validation)) throw new Mismatch('stays connected')
  },
  isUnexpected: (error) => error?.name !== 'AbortError',
  stats() {
    const result = { ...totals }
    totals.steps = totals.checks = totals.sent = 0
    return result
  },
  // For a build with #1494.
  faults: [
    {
      name: 'a check starts again because of its own result',
      edits: [['for (const reader of checks) {', 'for (const reader of []) {']],
    },
    {
      name: 'async checks start each other again',
      edits: [['if (other && isConnected(other)) {', 'if (false) {']],
    },
    {
      name: 'a check does not follow the other fields',
      edits: [['const task = validateFn({', 'const task = peek(validateFn, {']],
    },
  ],
}

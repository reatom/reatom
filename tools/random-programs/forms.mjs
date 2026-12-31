// Forms against plain values. The rule for a submit: `onSubmit` runs only with values
// that pass their validation, only for the last submit, and never after a reset.
import { Mismatch, same, settle } from './model.mjs'

const VALUES = ['', 'ok', 'fine', 'bad']
const totals = { steps: 0, validations: 0, submits: 0 }
let programs = 0
const problem = (value) =>
  value === '' ? 'empty' : value === 'bad' ? 'bad' : undefined

const step = (r, options) => ({
  op: r.weighted({
    change: 9,
    focus: 2,
    blur: 3,
    trigger: 2,
    answer: 10,
    submit: 5,
    finish: 5,
    failed: 1,
    reset: 2,
    resetField: 1,
    init: 1,
    disable: 1.5,
    create: options.array ? 3 : 0,
    remove: options.array ? 3 : 0,
    move: options.array ? 1 : 0,
    tick: 12,
    on: 1,
    off: 1,
  }),
  a: r.int(12),
  b: r.int(12),
  v: r.pick(VALUES),
})

export default {
  generate(r, settings = {}) {
    const array = settings.array !== '0' && r.chance(0.6)
    // #1325: the reset of a changed array is wrong, so it hides other faults.
    const arrayReset = settings.reset === '1'
    return {
      options: {
        validateOnChange: r.chance(0.3),
        validateOnBlur: r.chance(0.3),
        resetOnSubmit: r.chance(0.2) && (!array || arrayReset),
        ...(r.chance(0.3) && { keepErrorOnChange: r.chance(0.5) }),
        ...(r.chance(0.3) && { keepErrorDuringValidating: true }),
      },
      kinds: {
        a: r.pick(['sync', 'async']),
        b: r.pick(['sync', 'async', 'none']),
        c: r.pick(['sync', 'none']),
      },
      item: r.pick(['sync', 'async']),
      init: { a: r.pick(VALUES), b: r.pick(['ok', '']), c: 'ok' },
      tags: array
        ? Array.from({ length: r.int(3) }, () => r.pick(['ok', 'fine']))
        : null,
      watch: r.chance(0.5),
      together: settings.together === '1',
      arrayReset,
      late: settings.late === '1',
      steps: Array.from({ length: 6 + r.int(35) }, () => step(r, { array })),
      // The last draws, so a seed keeps its steps. `--set reads=0` turns it off.
      reads: Object.fromEntries(
        ['a', 'b', 'c', 'item'].map((key) => [
          key,
          settings.reads === '0'
            ? 'none'
            : r.pick(['none', 'none', 'own', 'ownErrors', 'form', 'formPart']),
        ]),
      ),
    }
  },
  async run(
    core,
    {
      options,
      kinds,
      item,
      init,
      tags,
      watch,
      together,
      arrayReset,
      late,
      steps,
      reads,
    },
  ) {
    await settle()
    core.context.reset()
    const name = `p${++programs}`
    const checks = [] // running async validations of the program
    // What a validator reads. Its own result must not start it again.
    const READS = {
      none: () => {},
      own: (real) => real().validation(),
      ownErrors: (real) => real().validation.errors(),
      form: () => form.validation(),
      formPart: () => form.validation().triggered,
    }
    let count = 0
    const limit = 60 + steps.length * 10
    const validateOf = (kind, read, real) => {
      if (kind === 'none') return {}
      return {
        validate: ({ state }) => {
          totals.validations++
          // Do not throw here: the form shows it as an error of the field.
          if (++count > limit) return undefined
          READS[read](real)
          if (kind === 'sync') return problem(state)
          return new Promise((resolve) =>
            checks.push({ state, give: () => resolve(problem(state)) }),
          )
        },
      }
    }
    const submits = [] // calls of `onSubmit`
    const models = new Map() // real field -> model
    let latest = null
    const add = (real, kind, value) => {
      const m = {
        real,
        kind,
        value,
        init: value,
        active: false,
        touched: false,
        errors: [],
        done: kind === 'none',
        pending: false,
        disabled: false,
      }
      models.set(real, m)
      return m
    }
    const form = core.reatomForm(
      (formName) => ({
        a: core.reatomField(init.a, {
          name: `${formName}.a`,
          ...validateOf(kinds.a, reads.a, () => form.fields.a),
        }),
        b: core.reatomField(init.b, {
          name: `${formName}.b`,
          ...validateOf(kinds.b, reads.b, () => form.fields.b),
        }),
        c: core.reatomField(init.c, {
          name: `${formName}.c`,
          ...validateOf(kinds.c, reads.c, () => form.fields.c),
        }),
        ...(tags && {
          tags: core.reatomFieldArray({
            initState: tags,
            create: (value, itemName) => {
              const itemField = core.reatomField(value, {
                name: `${itemName}.name`,
                ...validateOf(item, reads.item, () => itemField),
              })
              return { name: itemField }
            },
            name: `${formName}.tags`,
          }),
        }),
      }),
      {
        name,
        ...options,
        onSubmit: (state) => {
          totals.submits++
          const wrong = all().find(
            (m) => !m.disabled && m.kind !== 'none' && problem(m.value),
          )
          if (wrong)
            throw new Mismatch(
              `onSubmit runs with an invalid value: ${wrong.real.name.replace(/^p\d+\.fields\./, '')} is "${wrong.value}"`,
            )
          same('state of onSubmit', state, plain())
          if (!latest || latest.settled || latest.ran)
            throw new Mismatch('onSubmit runs for an old submit')
          latest.ran = true
          return new Promise((resolve, reject) =>
            submits.push({ resolve, reject, submit: latest }),
          )
        },
      },
    )
    const { fields } = form
    const plainFields = ['a', 'b', 'c'].map((key) =>
      add(fields[key], kinds[key], init[key]),
    )
    const node = (real, value, late = false) => ({
      real,
      name: Object.assign(add(real.name, item, value), { late }),
    })
    let list = tags
      ? core.peek(fields.tags.array).map((real, i) => node(real, tags[i]))
      : []
    const firstList = list
    const all = () => [...plainFields, ...list.map((each) => each.name)]
    const plain = () => ({
      a: plainFields[0].value,
      b: plainFields[1].value,
      c: plainFields[2].value,
      ...(tags && { tags: list.map((each) => ({ name: each.name.value })) }),
    })
    let submitted = false
    // An item that is added later gets the options of the form only with its own fix:
    // `--set late=1`.
    const optionsOf = (m) => (m.late && !late ? {} : options)
    const keepOnChange = (m) =>
      optionsOf(m).keepErrorOnChange ?? !optionsOf(m).validateOnChange

    // --- the rules of one field
    const run = (m) => {
      if (m.done) return
      m.done = true
      if (m.kind === 'sync') m.errors = [problem(m.value)].filter(Boolean)
      else {
        m.pending = { value: m.value }
        if (!optionsOf(m).keepErrorDuringValidating) m.errors = []
      }
    }
    const change = (m, value) => {
      if (m.value === value) return
      m.value = value
      m.touched = true
      m.pending = false
      m.done = m.kind === 'none'
      if (!keepOnChange(m)) m.errors = []
      if (optionsOf(m).validateOnChange && !m.disabled) run(m)
      if (latest) latest.edited = true
    }
    const resetField = (m) => {
      Object.assign(m, {
        value: m.init,
        active: false,
        touched: false,
        errors: [],
        done: m.kind === 'none',
        pending: false,
      })
      if (latest) latest.edited = true
    }
    const abortSubmit = () => {
      if (latest && !latest.settled && !latest.got)
        Object.assign(latest, { settled: true, want: 'aborted' })
    }
    const isArrayChanged = () =>
      tags &&
      (wasMoved ||
        list.length !== firstList.length ||
        list.some((each, i) => each !== firstList[i]))
    const resetAll = () => {
      if (tags) list = firstList.slice()
      all().forEach(resetField)
      submitted = false
    }

    // An async check that reads the form starts again when another field changes. The
    // time of it is free, but a finished check must have the right result.
    const isFree = (m) =>
      m.kind === 'async' &&
      /^form/.test(reads[['a', 'b', 'c'][plainFields.indexOf(m)] ?? 'item'])
    const adopt = () => {
      for (const m of all()) {
        if (!isFree(m) || m.disabled) continue
        const { triggered, validating } = core.peek(m.real.validation)
        m.errors = core
          .peek(m.real.validation.errors)
          .map(({ message }) => message)
        m.done = triggered
        m.pending = validating ? { value: m.value } : false
        if (triggered && !validating)
          same(
            'result of a check that reads the form',
            m.errors,
            [problem(m.value)].filter(Boolean),
          )
      }
      // A submit checks a field again if it was edited or its check was aborted.
      // The time of this is free, but the result must fit the current value.
      if (latest)
        for (const m of all()) {
          if (m.disabled || m.kind === 'none') continue
          const { triggered, validating } = core.peek(m.real.validation)
          if (!m.done && triggered) run(m)
          else if (m.pending && !triggered && !validating && !latest.got)
            Object.assign(m, { done: false, pending: false })
        }
    }
    const check = () => {
      if (count > limit) throw new Mismatch('a check repeats without an end')
      same('state', core.peek(form), plain())
      adopt()
      for (const m of all()) {
        const short = m.real.name
          .replace(/^p\d+\.fields\./, '')
          .replace(/#?\d+/g, '')
        const { active, dirty, touched } = core.peek(m.real.focus)
        same(
          `focus of ${short}`,
          { active, dirty, touched },
          { active: m.active, dirty: m.value !== m.init, touched: m.touched },
        )
        if (m.disabled) continue
        const { validating, triggered } = core.peek(m.real.validation)
        same(
          `errors of ${short}`,
          core.peek(m.real.validation.errors).map((error) => error.message),
          m.errors,
        )
        same(
          `validation of ${short}`,
          {
            validating: !!validating,
            triggered: triggered || m.kind === 'none',
          },
          { validating: !!m.pending, triggered: m.done },
        )
      }
      const enabled = all().filter((m) => !m.disabled)
      const focus = core.peek(form.focus)
      if (!isArrayChanged())
        same(
          'form dirty',
          focus.dirty,
          enabled.some((m) => m.value !== m.init),
        )
      same(
        'form active',
        focus.active,
        enabled.some((m) => m.active),
      )
      const validation = core.peek(form.validation)
      same(
        'form errors',
        validation.errors.map((error) => error.message),
        enabled.flatMap((m) => m.errors),
      )
      same(
        'form validating',
        !!validation.validating,
        enabled.some((m) => m.pending),
      )
      same('submitted', core.peek(form.submitted), submitted)
      if (latest) {
        if (latest.settled && latest.want)
          same('result of submit', latest.got?.split(':')[0], latest.want)
        if (!latest.settled && !latest.edited) {
          const waits = enabled.some((m) => m.pending)
          const wrong = enabled.some((m) => m.errors.length)
          if (!waits && wrong) {
            if (latest.ran)
              throw new Mismatch('onSubmit ran for a form with errors')
            same('result of submit', latest.got?.split(':')[0], 'failed')
            latest.settled = true
          } else if (!waits && !latest.ran)
            throw new Mismatch('a valid form is not submitted')
        }
        same(
          'submit is pending',
          core.peek(form.submit.pending),
          latest.got ? 0 : 1,
        )
      }
    }
    const quiet = async () => {
      await settle()
      await settle()
    }
    let off = null
    let last = ''
    let wasMoved = false
    if (watch)
      off = [form, form.focus, form.validation].map((each) =>
        each.subscribe(() => {}),
      )
    await quiet()
    check()
    for (const [i, { op, a, b, v }] of steps.entries()) {
      totals.steps++
      // Each event of a person has its own tick. Changes and submits can share one.
      const isSameTick =
        (op === 'change' || (together && op === 'submit')) && last === 'change'
      if (!isSameTick) await quiet()
      last = op
      const m = all()[a % all().length]
      try {
        switch (op) {
          case 'change':
            m.real.change(v)
            change(m, v)
            break
          case 'focus':
            m.real.focus.in()
            m.active = true
            break
          case 'blur':
            m.real.focus.out()
            Object.assign(m, { active: false, touched: true })
            if (optionsOf(m).validateOnBlur && !m.disabled) run(m)
            break
          case 'trigger':
            if (!m.disabled) (m.real.validation.trigger(), run(m))
            break
          case 'disable': {
            const field = plainFields[a % 3]
            if (field.pending) break // the docs do not say what happens to a running check
            field.real.disabled.set(!field.disabled)
            field.disabled = !field.disabled
            await quiet()
            if (field.disabled) field.saved = field.done
            else {
              // The old result can stay, the value is the same.
              const now = core.peek(field.real.validation)
              field.done =
                field.kind === 'none' || (field.saved && !now.validating)
              run(field)
            }
            if (latest) latest.edited = true
            break
          }
          case 'answer': {
            await quiet()
            adopt()
            const call = checks.splice(a % (checks.length || 1), 1)[0]
            if (!call) break
            call.give()
            await quiet()
            // Only the newest check of a field counts. Equal values give equal answers.
            const waiting = all().filter(
              (each) =>
                each.pending && !checks.some((other) => other.owner === each),
            )
            for (const each of waiting)
              if (
                !isFree(each) &&
                core.peek(each.real.validation).validating === undefined
              ) {
                if (each.pending.value !== call.state)
                  throw new Mismatch('an old check ended a new validation')
                each.errors = [problem(each.value)].filter(Boolean)
                each.pending = false
              }
            check()
            break
          }
          case 'submit': {
            abortSubmit()
            const call = (latest = {
              settled: false,
              ran: false,
              edited: false,
              got: null,
            })
            form.submit().then(
              () => (call.got = 'done'),
              (error) => {
                if (error instanceof Mismatch) call.mismatch = error
                call.got =
                  error?.name === 'AbortError'
                    ? 'aborted'
                    : `failed: ${error?.message}`
              },
            )
            for (const each of all()) if (!each.disabled) run(each)
            await quiet()
            if (call.mismatch) throw call.mismatch
            check()
            break
          }
          case 'finish':
          case 'failed': {
            await quiet()
            const call = submits.shift()
            if (!call) break
            if (op === 'finish') call.resolve('saved')
            else call.reject(new Error('server'))
            if (call.submit === latest && !latest.settled) {
              latest.settled = true
              latest.want = op === 'finish' ? 'done' : 'failed'
              if (op === 'finish') {
                submitted = true
                if (options.resetOnSubmit) resetAll()
              }
            }
            await quiet()
            check()
            break
          }
          case 'reset':
            if (isArrayChanged() && !arrayReset) break
            form.reset()
            abortSubmit()
            resetAll()
            break
          case 'resetField':
            m.real.reset()
            resetField(m)
            break
          case 'init': {
            const key = ['a', 'b', 'c'][a % 3]
            form.init({ [key]: v })
            plainFields[a % 3].init = v
            break
          }
          case 'create': {
            const real = fields.tags.create(v)
            list = [...list, node(real, v, true)]
            if (latest) latest.edited = true
            break
          }
          case 'remove': {
            const each = list[a % (list.length || 1)]
            if (!each) break
            fields.tags.remove(each.real)
            list = list.filter((x) => x !== each)
            if (latest) latest.edited = true
            break
          }
          case 'move': {
            if (list.length < 2) break
            const each = list.at(-1)
            wasMoved = true
            fields.tags.move(each.real, null)
            list = [each, ...list.slice(0, -1)]
            if (latest) latest.edited = true
            break
          }
          case 'on':
            off ??= [
              form,
              form.focus,
              form.validation,
              form.submit.pending,
            ].map((each) => each.subscribe(() => {}))
            break
          case 'off':
            off?.forEach((stop) => stop())
            off = null
            break
          case 'tick':
            await quiet()
            if (latest?.mismatch) throw latest.mismatch
            check()
            break
        }
      } catch (error) {
        error.where = `step ${i} ${op}`
        if (error instanceof Mismatch)
          error.message = `${error.where}: ${error.message}`
        throw error
      }
    }
    await quiet()
    if (latest?.mismatch) throw latest.mismatch
    check()
    off?.forEach((stop) => stop())
    // A check follows the other values that its validator reads until it is aborted.
    // Stop the submit first, it would start the aborted checks again.
    form.submit.abort('end')
    await quiet()
    for (const { real } of models.values()) real.validation.trigger.abort('end')
    await quiet()
    for (const each of [
      form,
      form.focus,
      form.validation,
      ...all().map((m) => m.real),
    ])
      if (core.isConnected(each)) throw new Mismatch('stays connected')
  },
  isUnexpected: (error) =>
    error?.name !== 'AbortError' &&
    !['empty', 'bad', 'server'].includes(error?.message),
  stats() {
    const result = { ...totals }
    totals.steps = totals.validations = totals.submits = 0
    return result
  },
  faults: [
    {
      name: 'a change does not stop the running validation',
      edits: [['validation.trigger.abort("change");', '']],
    },
    {
      name: 'a reset does not stop the submit',
      edits: [['if (!isCausedBy(submit)) submit.abort(`${name}.reset`);', '']],
    },
    {
      name: 'a reset keeps the form submitted',
      edits: [['submitted.set(false);', '']],
    },
  ],
}

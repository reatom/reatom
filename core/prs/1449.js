import { v1001 } from '../builds.js'
import { draw, element, pause } from '../demo.js'

/** The details model appears on the first selection. Its effect copies the title to the tab. */
function app({ atom, computed, effect }) {
  const selectedId = atom(null, 'selectedId')
  let tab = 'List'
  const details = computed(() => {
    const id = selectedId()
    if (id === null) return null
    const edited = atom(false, `details.${id}.edited`)
    effect(() => {
      tab = title()
    }, `details.${id}.syncTab`)
    return { id, edited }
  }, 'details')
  const title = computed(() => {
    const model = details()
    return model ? `Item ${model.id}${model.edited() ? ' *' : ''}` : 'List'
  }, 'title')
  title() // the page shows the list first
  const select = (id) => {
    selectedId.set(id)
    title()
  }
  return { select, title, edit: () => details()?.edited.set(true), tab: () => tab }
}

const check = (run, want) => async (core) => {
  const page = app(core)
  for (const step of run) {
    step(page)
    await pause(5)
  }
  const title = page.title()
  const ok = title === want && page.tab() === want
  return { value: `title “${title}”, tab “${page.tab()}”`, ok, text: ok ? 'right' : `should be “${want}”` }
}
const select = (id) => (page) => page.select(id)
const edit = (page) => page.edit()

// The first version of this PR checked the form again and again. This limit makes sure that
// the page never freezes, whatever the build does.
const LIMIT = 50

/** A trip with two dates. The check of the second one reads the errors of the whole form. */
function trip({ reatomField, reatomForm }) {
  const sent = []
  let checks = 0
  const form = reatomForm(
    {
      start: reatomField('2027-03-10', 'start'),
      end: reatomField('2027-03-08', {
        name: 'end',
        validate({ state }) {
          if (++checks > LIMIT) throw new Error(`stopped after ${LIMIT} checks`)
          if (form.validation().errors.length) return // show one error at a time
          if (state < form.fields.start()) return 'The end is before the start'
        },
      }),
    },
    { name: 'trip', onSubmit: ({ start, end }) => void sent.push(`${start} to ${end}`) },
  )
  // The page shows the errors of the form, so its validation has a subscriber.
  const off = form.validation.subscribe(() => {})
  const submit = async () => {
    checks = 0
    const before = sent.length
    const error = await form.submit().then(() => '', ({ message }) => message)
    // The form can give a right answer at last, and still have checked without an end.
    if (checks > LIMIT) return { isEndless: true, text: 'checked again and again, without an end' }
    return sent.length > before
      ? { isSent: true, text: `sent: ${sent.at(-1)}` }
      : { isSent: false, text: `not sent: ${error}` }
  }
  return { form, submit, off }
}

const checkTrip = (end, want) => async (core) => {
  const { form, submit, off } = trip(core)
  form.fields.end.change(end)
  const { text: value } = await submit()
  off()
  const ok = value === want
  return { value, ok, text: ok ? 'right' : `should be “${want}”` }
}

/** The form with real date fields. The line above it tells about the last submit. */
function drawTrip(core, root) {
  const frame = core.context.start()
  const { form, submit, off } = frame.run(() => trip(core))
  const banner = element('div', { className: 'banner', textContent: '2. Not sent yet' })
  const input = (field, label) =>
    element('input', {
      type: 'date',
      ariaLabel: label,
      value: frame.run(field),
      style: 'width: 8.5rem',
      oninput: ({ target }) => frame.run(() => field.change(target.value)),
    })
  const start = input(form.fields.start, 'Start')
  const end = input(form.fields.end, 'End')
  const send = async () => {
    const { isSent, isEndless, text } = await frame.run(submit)
    const isRight = !isEndless && isSent === end.value >= start.value
    banner.className = isRight ? 'banner' : 'banner failed'
    banner.textContent = `2. The form was ${text}`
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
      element('div', {}, 'From ', start),
      element('div', {}, 'To ', end),
      element('button', {}, 'Book'),
    ),
  )
  return {
    stop: off,
    book(value) {
      end.value = value
      end.oninput({ target: end })
      return send()
    },
  }
}

export default {
  title: 'A page title that freezes',
  summary:
    'Press the buttons from left to right. 1: “Before” still shows “Item 1 *” after item 2 is selected, and later changes do not help. 2: a form with two dates, whose check reads the errors of the form. “Before” sends it. The first version of this PR checked it again and again, and did not send it.',
  state: 'Not recommended: see the PR text for what it breaks.',
  artifact: 'https://github.com/reatom/reatom/pull/1449/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'First version',
      branch: 'fix/subscribe-while-computing',
      commit: '9fa16c9055b703213b6f62f593ce74c75ce53e73',
      packages: {
        '@reatom/core': '0df94bab904ededb9463823301a915aa7009a281f5cdb4ea0da26c3ab5ddb558',
      },
    },
    {
      label: 'This PR',
      branch: 'fix/subscribe-while-computing',
      commit: 'ae1ae22de894220d314abfa176f58d09616f0766',
      packages: { '@reatom/core': '9625ede47548e959e44d59daf84cad4a5fd33f7096a63dcb3ef7bb619b89f21a' },
    },
  ],
  demoHeight: '23rem',
  demoOrder: ['1: select item 1', '1: edit it', '1: select item 2', '2: book 10 to 15 March'],
  demo(core, _, root) {
    root.replaceChildren()
    const list = draw(core, root, () => {
      const page = app(core)
      let want = 'List'
      return {
        view: () => ({
          status: `1. Title: ${page.title()}`,
          isOk: page.title() === want,
          text: `Browser tab: ${page.tab()}`,
        }),
        steps: {
          '1: select item 1'() {
            page.select(1)
            want = 'Item 1'
          },
          '1: edit it'() {
            page.edit()
            if (want !== 'List' && !want.endsWith('*')) want += ' *'
          },
          '1: select item 2'() {
            page.select(2)
            want = 'Item 2'
          },
        },
      }
    })
    const form = drawTrip(core, root)
    return {
      steps: { ...list.steps, '2: book 10 to 15 March': () => form.book('2027-03-15') },
      stop: form.stop,
    }
  },
  scenarios: [
    { name: 'Select item 1, edit it, select item 2', check: check([select(1), edit, select(2)], 'Item 2') },
    { name: 'The same, then edit item 2', check: check([select(1), edit, select(2), edit], 'Item 2 *') },
    { name: 'Select item 1 and edit it', check: check([select(1), edit], 'Item 1 *') },
    {
      name: 'A form checks two dates and reads its own errors: the dates are right',
      check: checkTrip('2027-03-15', 'sent: 2027-03-10 to 2027-03-15'),
    },
    {
      name: 'The same form, and the end is before the start',
      check: checkTrip('2027-03-01', 'not sent: The end is before the start'),
    },
  ],
  notes: [
    'Known limit: right after the first selection the browser tab still shows “List” on all sides.',
    'Known limit: without a subscriber on its validation, such a form ends with “Stuck in recursion” on all sides.',
    'Your tab is safe: this page stops an endless check after 50 runs.',
  ],
}

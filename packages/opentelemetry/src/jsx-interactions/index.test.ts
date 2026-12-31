import {
  action,
  atom,
  context,
  type Fn,
  log,
  notify,
  reatomForm,
  wrap,
} from '@reatom/core'
import { expect, onTestFinished, test, vi } from 'vitest'

import { fieldEvents, interactionId } from '../interaction.ts'
import { reatomOpentelemetry } from '../reatomOpentelemetry.ts'
import { withFormAnalytics, withJsxInteractions } from './index.ts'

const jsxEvent = action(
  (name: string, event: Event, node: Node, handler: Fn) => {
    if (!/\._/.test(name)) log.label(name, event, node)
    return handler(event)
  },
  'jsx._event',
)
const node = {
  hasAttribute: (key: string) => key === 'data-analytics-field',
} as unknown as Node
const setup = (name: string, root = false) => {
  const otel = reatomOpentelemetry({
    name,
    serviceName: 'shop',
    instrumentation: root ? 'root' : 'application',
    filter: (target) => target.name.startsWith('shop.'),
  }).extend(withJsxInteractions(jsxEvent))
  onTestFinished(() => otel.dispose())
  return otel
}

test('attributes follow set and wrapped work without leaking to siblings or another instance', async () => {
  const otel = setup('jsx')
  const other = setup('other')
  const value = atom(0, 'shop.value').extend(otel.withOTel())
  const save = action(async () => {
    await wrap(Promise.resolve())
    value.set(2)
  }, 'shop.save')
  const event = new Event('click')
  const id = interactionId(otel, event)
  expect(interactionId(other, event) === id).toBe(false)
  await wrap(
    otel.attributesVar.run({ tenant: 'one' }, () =>
      jsxEvent('Shop.save', event, node, () => {
        value.set(1)
        return save()
      }),
    ),
  )
  expect(otel.attributesVar.get()).toBeUndefined()
  const records = otel
    .records()
    .filter((r) =>
      r.type === 'span'
        ? r.name === 'shop.save'
        : r.eventName === 'reatom.atom.update',
    )
  expect(records.length).toBeGreaterThanOrEqual(3)
  for (const record of records)
    expect(record.attributes).toMatchObject({
      tenant: 'one',
      'interaction.id': id,
      'interaction.name': 'Shop.save',
    })
})

test('only the automatic field label is skipped', () => {
  const otel = setup('labels')
  const covered = new WeakSet<Event>()
  fieldEvents.set(otel, covered)
  const labels = () =>
    (notify(), otel.records())
      .map((r) => r.attributes['reatom.log.label'])
      .filter(Boolean)
  for (const type of ['input', 'focus', 'blur', 'click']) {
    const event = new Event(type)
    if (type !== 'click') covered.add(event)
    jsxEvent(type, event, node, () => {
      log.label(type, event, node)
      log.label('custom')
    })
  }
  expect(labels()).toEqual([
    'input',
    'custom',
    'focus',
    'custom',
    'blur',
    'custom',
    'click',
    'click',
    'custom',
  ])
  jsxEvent('unmarked', new Event('focus'), {} as Node, () => {})
  const input = new Event('input')
  jsxEvent('field._input', input, node, () => {
    log.label('field._input', input, node)
    log('custom message')
  })
  expect(labels().slice(-2)).toEqual(['unmarked', 'field._input'])
  expect(otel.records().at(-1)?.attributes['event.name']).toBe('reatom.log')
  expect(otel.records().at(-1)?.attributes['reatom.log.label']).toBeUndefined()
  fieldEvents.delete(otel)
  jsxEvent('plain', new Event('input'), node, () => {})
  expect(labels().at(-1)).toBe('plain')
})

test('root scope, toggling and disposal', () => {
  const otel = setup('isolated', true)
  const read = () =>
    jsxEvent('test', new Event('click'), node, () => otel.attributesVar.get())
  expect(read()).toBeDefined()
  expect(context.start(read)).toBeUndefined()
  otel.jsxInteractions.setFalse()
  expect(read()).toBeUndefined()
  otel.jsxInteractions.setTrue()
  expect(read()).toBeDefined()
  otel.dispose()
  expect(read()).toBeUndefined()
})

test('form attempts distinguish invalid input from a failed submission and never export values', async () => {
  const track = vi.fn()
  const form = reatomForm(
    { email: 'private' },
    {
      validateBeforeSubmit: () => {
        if (mode === 'invalid') throw Error('private')
      },
      onSubmit: async () => {
        if (mode === 'error') throw Error('private')
        return 42
      },
    },
  )
  let mode = 'invalid'
  const otel = setup('form').extend(
    () => ({ analytics: { track } }),
    withFormAnalytics(form, 'contact'),
  )
  const ids = new Set()
  for (mode of ['invalid', 'error', 'success']) {
    track.mockClear()
    const event = new Event('submit')
    const result = jsxEvent('submit', event, node, () => form.submit())
    if (mode === 'success') expect(await wrap(result)).toBe(42)
    else await wrap(expect(result).rejects.toThrow('private'))
    expect(track.mock.calls.map(([name]) => name)).toEqual([
      'app.form_validation',
      ...(mode === 'invalid' ? [] : ['app.form_submit_start']),
      'app.form_outcome',
    ])
    const id = track.mock.calls[0]![1]['form.attempt.id']
    ids.add(id)
    for (const [, attrs] of track.mock.calls)
      expect(attrs).toMatchObject({
        'form.name': 'contact',
        'form.attempt.id': id,
        'interaction.id': interactionId(otel, event),
      })
    expect(track.mock.calls.at(-1)![1]['form.outcome']).toBe(mode)
    expect(JSON.stringify(track.mock.calls).includes('private')).toBe(false)
  }
  expect(ids.size).toBe(3)
})

test('reset aborts validation and disposal silences pending attempts', async () => {
  const track = vi.fn()
  const gate = Promise.withResolvers<void>()
  const form = reatomForm(
    { field: '' },
    { validateBeforeSubmit: () => gate.promise },
  )
  const otel = setup('abort').extend(
    () => ({ analytics: { track } }),
    withFormAnalytics(form, 'contact'),
  )
  const first = form.submit()
  form.reset()
  await wrap(first.catch(() => {}))
  expect(track.mock.calls.at(-1)?.[1]['form.outcome']).toBe('aborted')
  track.mockClear()
  const second = form.submit()
  otel.dispose()
  gate.resolve()
  await wrap(second)
  expect(track.mock.calls.map(([name]) => name)).toEqual([
    'app.form_validation',
  ])
})

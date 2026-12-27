import { action, atom, computed, context, wrap } from '@reatom/core'
import { expect, onTestFinished, test } from 'vitest'

import { withReactiveSpanEvents } from './reactiveEvents.ts'
import { reatomTestTelemetry } from './test-helpers.ts'

function setup(maxEvents = 16) {
  const batches: unknown[] = []
  const otel = reatomTestTelemetry({
    name: 'events',
    endpoint: null,
    captureValues: false,
    transports: [
      async (batch) => {
        batches.push(batch.payload)
        return { accepted: batch.itemCount, rejected: 0 }
      },
    ],
  }).extend(withReactiveSpanEvents({ maxEvents }))
  onTestFinished(() => context.start(() => otel.dispose()))
  return { otel, batches }
}

test('updates and explicit markers follow the open action, even after wrap; logs remain queryable', async () => {
  const { otel, batches } = setup()
  await context.start(async () => {
    const field = atom('', 'cart.note')
    const length = computed(() => field().length, 'cart.length')
    length.subscribe(() => {})
    const submit = action(async () => {
      field.set('private-123')
      length()
      await wrap(Promise.resolve())
      otel.spanEvent('validation.success')
    }, 'submit')
    await submit()
  })
  await otel.flush()
  const records = otel.records()
  const span = records.find((s) => s.type === 'span' && s.name === 'submit')
  expect(span?.type === 'span' && span.events.map((e) => e.name)).toEqual([
    'reatom.atom.update',
    'reatom.computed.update',
    'validation.success',
  ])
  expect(
    records.some(
      (s) => s.type === 'log' && s.eventName === 'reatom.atom.update',
    ),
  ).toBe(true)
  expect(JSON.stringify(batches).includes('private-123')).toBe(false)
  expect(JSON.stringify(batches)).toContain('validation.success')
})

test('events are bounded, stay local to the nested action, and count overflow', async () => {
  const { otel, batches } = setup(1)
  context.start(() => {
    const inner = action(() => {
      otel.spanEvent('one')
      otel.spanEvent('two')
    }, 'inner')
    action(() => {
      inner()
      otel.spanEvent('outer.event')
    }, 'outer')()
    expect(otel.spanEvent('orphan')).toBe(false)
  })
  await otel.flush()
  const spans = otel.records().filter((s) => s.type === 'span')
  expect(spans.find((s) => s.name === 'inner')).toMatchObject({
    events: [{ name: 'one' }],
    droppedEventsCount: 1,
  })
  expect(spans.find((s) => s.name === 'outer')).toMatchObject({
    events: [{ name: 'outer.event' }],
  })
  expect(JSON.stringify(batches)).toContain('"droppedEventsCount":1')
})

test('an oversized event list is truncated on the wire without losing the parent', async () => {
  const { otel, batches } = setup(32)
  context.start(() =>
    action(() => {
      for (let i = 0; i < 32; i++) otel.spanEvent('\u0001'.repeat(128))
    }, 'stress')(),
  )
  await otel.flush()
  const wire = JSON.stringify(batches)
  expect(wire).toContain('"stress"')
  expect(wire).toContain('droppedEventsCount')
})

import {
  action,
  atom,
  context,
  EXTENSIONS,
  log,
  notify,
  wrap,
} from '@reatom/core'
import { expect, test } from 'vitest'

import { reatomOpentelemetry } from './reatomOpentelemetry.ts'

const options = { name: 'scoped', serviceName: 'test' }

test('duplicate construction is non-destructive and rolls back global hooks', () => {
  const first = reatomOpentelemetry(options)
  try {
    const count = EXTENSIONS.length
    expect(() => reatomOpentelemetry(options)).toThrow(/duplicate instance/)
    expect(EXTENSIONS).toHaveLength(count)
    expect(first.disposed()).toBe(false)
    action(() => 1, 'still.active')()
    expect(first.records().map((r) => r.type === 'span' && r.name)).toContain(
      'still.active',
    )
  } finally {
    first.dispose()
  }
})

test('root ownership covers model creation, invocation, core logs and async completion', async () => {
  const a = context.start()
  const b = context.start()
  const make = () =>
    reatomOpentelemetry({ ...options, instrumentation: 'root' })
  const first = a.run(make)
  const second = b.run(make)
  try {
    const data = a.run(() => atom(0, 'owned.data'))
    const work = a.run(() =>
      action(async () => {
        await wrap(Promise.resolve())
        data.set(1)
        log('first-root')
      }, 'owned.action'),
    )
    await a.run(work)
    a.run(notify)
    const before = a.run(first.records)
    expect(
      before.some((r) => r.type === 'span' && r.name === 'owned.action'),
    ).toBe(true)
    expect(
      before.some(
        (r) => r.type === 'log' && r.eventName === 'reatom.atom.update',
      ),
    ).toBe(true)
    expect(
      before.some((r) => r.type === 'log' && r.eventName === 'reatom.log'),
    ).toBe(true)
    expect(b.run(second.records)).toEqual([])
    await b.run(work)
    b.run(notify)
    expect(first.records()).toEqual(before)
    expect(b.run(first.records)).toEqual([])
    expect(
      b
        .run(second.records)
        .some((r) => r.type === 'span' && r.name === 'owned.action'),
    ).toBe(false)
    expect(
      b
        .run(second.records)
        .some((r) => r.type === 'log' && r.eventName === 'reatom.log'),
    ).toBe(true)
  } finally {
    first.dispose()
    second.dispose()
  }
})

test('manual instrumentation ignores implicit LOG and observes explicit targets', () => {
  const otel = reatomOpentelemetry({ ...options, instrumentation: 'manual' })
  try {
    action(() => log('ignored'), 'ignored')()
    notify()
    expect(otel.records()).toEqual([])
    action(() => 1, 'selected').extend(otel.withOTel())()
    expect(otel.records()).toMatchObject([{ name: 'selected' }])
  } finally {
    otel.dispose()
  }
})

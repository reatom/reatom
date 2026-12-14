import { action, atom, context } from '@reatom/core'
import { expect, test, vi } from 'vitest'

import type { CaptureValuesOptions } from './captureValues.ts'
import type { ReatomOpentelemetry } from './reatomOpentelemetry.ts'
import { parseSpans, reatomTestTelemetry } from './test-helpers.ts'

const ENDPOINT = 'https://otel.test'

interface Setup {
  otel: ReatomOpentelemetry
  fetchMock: ReturnType<typeof vi.fn>
  exported: unknown[]
}
const setup = (captureValues?: CaptureValuesOptions) => {
  const exported: unknown[] = []
  const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
    exported.push(JSON.parse(String(init?.body)))
    return new Response('{}', { status: 200 })
  })
  const otel = reatomTestTelemetry({
    name: 'lifecycle',
    endpoint: ENDPOINT,
    serviceName: 'guard-test',
    fetch: fetchMock,
    captureValues,
  })
  return { otel, fetchMock, exported }
}

const captureProbe = (input: Record<string, unknown>) => {
  const reads = { ownKeys: 0, descriptors: 0 }
  const value = new Proxy(input, {
    ownKeys(target) {
      reads.ownKeys++
      return Reflect.ownKeys(target)
    },
    getOwnPropertyDescriptor(target, key) {
      reads.descriptors++
      return Reflect.getOwnPropertyDescriptor(target, key)
    },
  })
  return { value, reads }
}

/** Count Date.now/performance.now ticks during fn() only. */
const withClockCount = <T>(
  fn: () => T,
): { result: T; ticks: number; ids: number } => {
  const dateNow = vi.spyOn(Date, 'now')
  const perfNow = vi.spyOn(performance, 'now')
  const random = vi.spyOn(crypto, 'getRandomValues')
  dateNow.mockClear()
  perfNow.mockClear()
  try {
    return {
      result: fn(),
      ticks: dateNow.mock.calls.length + perfNow.mock.calls.length,
      ids: random.mock.calls.length,
    }
  } finally {
    dateNow.mockRestore()
    perfNow.mockRestore()
    random.mockRestore()
  }
}

test('positive control: active instrumentation observes clocks, capture and export', async () => {
  const { value: payload, reads } = captureProbe({ value: 'secret' })
  const { otel, fetchMock } = setup({})
  try {
    const work = action(() => payload, 'work')
    context.start(() => {
      const run = withClockCount(() => work())
      expect(run.result === payload).toBe(true)
      // Positive control: with the adapter active, removal of instrumentation
      // cannot pass — clocks tick and capture reads the payload.
      expect(run.ticks).toBeGreaterThan(0)
      expect(run.ids).toBeGreaterThan(0)
      expect(reads.ownKeys).toBeGreaterThan(0)
      expect(reads.descriptors).toBeGreaterThan(0)
    })
    await otel.flush()
    expect(fetchMock).toHaveBeenCalled()
  } finally {
    otel.dispose()
    vi.restoreAllMocks()
  }
})

test('disposal releases automatic actions even if their promises never settle', () => {
  const { otel } = setup()
  try {
    const pending = action(() => new Promise(() => {}), 'pending')
    context.start(() => pending())
    context.start(() => pending())
    expect(otel.stats().active).toBe(2)
    otel.dispose()
    expect(otel.stats().active).toBe(0)
    expect(otel.records()).toEqual([])
  } finally {
    otel.dispose()
  }
})

test('revoking one root detaches its pending actions without inspecting late results', async () => {
  const { otel } = setup({})
  try {
    const deferred = Promise.withResolvers<unknown>()
    const pending = action(() => deferred.promise, 'pending')
    context.start(() => action(() => new Promise(() => {}), 'other')())
    const result = context.start(() => {
      const result = pending()
      expect(otel.stats().active).toBe(2)
      otel.set((options) => ({ ...options, consent: { diagnostics: false } }))
      expect(otel.stats().active).toBe(1)
      otel.set((options) => ({ ...options, consent: { diagnostics: true } }))
      return result
    })
    const { value, reads } = captureProbe({ secret: 'private' })
    deferred.resolve(value)
    expect((await result) === value).toBe(true)
    expect(reads).toEqual({ ownKeys: 0, descriptors: 0 })
    expect(otel.stats().active).toBe(1)
  } finally {
    otel.dispose()
  }
})

test('after dispose: action call and atom.set preserve identity/state with zero clock, capture, export', async () => {
  const { value: payload, reads } = captureProbe({ value: 'secret' })
  let captures = 0
  const { otel, fetchMock } = setup({
    redact(_key: string, value: unknown) {
      captures++
      return value
    },
  })
  try {
    const work = action(() => payload, 'workAfterDispose')
    const counter = atom(0, 'guardCounter')
    context.start(() => {
      expect(work() === payload).toBe(true)
      const beforeSetter = captures
      expect(counter.set(1)).toBe(1)
      expect(captures).toBe(beforeSetter)
    })
    expect(reads.ownKeys).toBeGreaterThan(0)
    expect(reads.descriptors).toBeGreaterThan(0)
    await otel.flush()
    expect(fetchMock).toHaveBeenCalled()

    otel.dispose()
    fetchMock.mockClear()
    reads.ownKeys = reads.descriptors = 0
    captures = 0

    context.start(() => {
      const run = withClockCount(() => work())
      // Return identity preserved...
      expect(run.result === payload).toBe(true)
      // ...but the observer is inert: no clock observation, no capture read.
      expect(run.ticks).toBe(0)
      expect(run.ids).toBe(0)
      expect(reads).toEqual({ ownKeys: 0, descriptors: 0 })
      // Atom write preserves state without observer activity.
      const update = withClockCount(() => counter.set(2))
      expect(update.result).toBe(2)
      expect(update.ticks).toBe(0)
      expect(update.ids).toBe(0)
    })
    expect(captures).toBe(0)
    await otel.flush()
    expect(fetchMock).not.toHaveBeenCalled()
  } finally {
    otel.dispose()
    vi.restoreAllMocks()
  }
})

for (const reject of [false, true]) {
  test(`action: ${reject ? 'rejection' : 'fulfillment'} after disposal does not inspect or enqueue`, async () => {
    const { otel, fetchMock } = setup({})
    const { value, reads } = captureProbe({ secret: 'sentinel' })
    let finish!: (value: unknown) => void
    const original = new Promise<unknown>((resolve, fail) => {
      finish = reject ? fail : resolve
    })
    const outcome = original.then(
      (result) => ({ ok: true, value: result }),
      (error) => ({ ok: false, value: error }),
    )
    try {
      // Exercise the same kind and settlement with capture enabled before
      // testing the disposal guard; safe capture never calls getters.
      const live = Promise.withResolvers<unknown>()
      const liveOutcome = live.promise.then(
        (result) => ({ ok: true, value: result }),
        (error) => ({ ok: false, value: error }),
      )
      const liveTarget = action(() => live.promise, 'liveControl')
      const liveReturned = context.start(() => liveTarget()) as Promise<unknown>
      expect(liveReturned).toBeInstanceOf(Promise)
      expect(liveReturned).not.toBe(live.promise)
      const liveDerived = liveReturned.then(
        (result) => ({ ok: true, value: result }),
        (error) => ({ ok: false, value: error }),
      )
      if (reject) live.reject(value)
      else live.resolve(value)
      const [liveSettled, liveFollowed] = await Promise.all([
        liveOutcome,
        liveDerived,
      ])
      await Promise.resolve()
      expect(liveSettled.ok).toBe(!reject)
      expect(liveSettled.value === value).toBe(true)
      expect(liveFollowed.ok).toBe(!reject)
      expect(liveFollowed.value === value).toBe(true)
      expect(reads.ownKeys).toBeGreaterThan(0)
      expect(reads.descriptors).toBeGreaterThan(0)
      await otel.flush()
      expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(1)
      fetchMock.mockClear()
      reads.ownKeys = reads.descriptors = 0

      let calls = 0
      const pending = () => {
        calls++
        return original
      }
      const target = action(pending, 'pending')
      // Start while active so completion, rather than the entry guard, is tested.
      let started!: Promise<unknown>
      context.start(() => {
        const start = withClockCount(() => target())
        started = start.result as Promise<unknown>
        expect(started).toBeInstanceOf(Promise)
        expect(started).not.toBe(original)
        expect(start.ticks).toBeGreaterThan(0)
        expect(start.ids).toBeGreaterThan(0)
      })
      const startedOutcome = started.then(
        (result) => ({ ok: true, value: result }),
        (error) => ({ ok: false, value: error }),
      )
      expect(calls).toBe(1)
      expect(reads).toEqual({ ownKeys: 0, descriptors: 0 })
      otel.dispose()
      finish(value)
      const [settled, startedSettled] = await Promise.all([
        outcome,
        startedOutcome,
      ])
      await Promise.resolve()
      expect(settled.ok).toBe(!reject)
      expect(settled.value === value).toBe(true)
      expect(startedSettled.ok).toBe(!reject)
      expect(startedSettled.value === value).toBe(true)
      expect(calls).toBe(1)
      expect(reads).toEqual({ ownKeys: 0, descriptors: 0 })
      await otel.flush()
      expect(fetchMock).not.toHaveBeenCalled()
    } finally {
      otel.dispose()
    }
  })
}

test('after dispose: sync throw keeps error identity without error-field inspection', async () => {
  const { value: boom, reads } = captureProbe({ message: 'boom' })
  const { otel, fetchMock } = setup({})
  try {
    const fail = action(() => {
      throw boom
    }, 'failAfterDispose')

    let activeError: unknown
    context.start(() => {
      try {
        fail()
      } catch (error) {
        activeError = error
      }
    })
    expect(activeError === boom).toBe(true)
    expect(reads.ownKeys).toBeGreaterThan(0)
    expect(reads.descriptors).toBeGreaterThan(0)
    await otel.flush()

    otel.dispose()
    fetchMock.mockClear()
    reads.ownKeys = reads.descriptors = 0

    let thrown: unknown
    context.start(() => {
      const run = withClockCount(() => {
        try {
          fail()
          return 'no-throw'
        } catch (e) {
          thrown = e
          return 'thrown'
        }
      })
      expect(run.result).toBe('thrown')
      expect(thrown === boom).toBe(true)
      expect(run.ticks).toBe(0)
      expect(run.ids).toBe(0)
    })
    expect(reads).toEqual({ ownKeys: 0, descriptors: 0 })
    expect(fetchMock).not.toHaveBeenCalled()
  } finally {
    otel.dispose()
    vi.restoreAllMocks()
  }
})

test('dispose -> new adapter -> same targets: exported child parents to the NEW parent, no old IDs', async () => {
  const a1 = setup()
  let a2: Setup | undefined
  try {
    const parent = action(() => {
      child()
    }, 'reparent')
    const child = action(() => 1, 'rechild')

    context.start(() => {
      parent()
    })
    await a1.otel.flush()
    const oldSpans = a1.exported.flatMap(parseSpans)
    expect(oldSpans.map((s) => s.name).sort()).toEqual(['rechild', 'reparent'])
    const oldIds = new Set(oldSpans.map((s) => s.spanId))
    expect(oldIds.size).toBe(2)

    a1.otel.dispose()

    a2 = setup()
    parent.extend(a2.otel.withOTel())
    child.extend(a2.otel.withOTel())
    context.start(() => {
      parent()
    })
    await a2.otel.flush()
    const newSpans = a2.exported.flatMap(parseSpans)
    const newParent = newSpans.find((s) => s.name === 'reparent')
    const newChild = newSpans.find((s) => s.name === 'rechild')
    expect(newSpans).toHaveLength(2)
    expect(newParent).toBeDefined()
    expect(newChild).toBeDefined()
    // Fresh IDs only: nothing from the disposed wrapper reappears.
    expect(oldIds.has(newParent!.spanId)).toBe(false)
    expect(oldIds.has(newChild!.spanId)).toBe(false)
    // Exact parent-child relationship through the NEW wrapper.
    expect(newChild!.parentSpanId).toBe(newParent!.spanId)
    expect(newChild!.traceId).toBe(newParent!.traceId)
  } finally {
    a1.otel.dispose()
    a2?.otel.dispose()
    vi.restoreAllMocks()
  }
})

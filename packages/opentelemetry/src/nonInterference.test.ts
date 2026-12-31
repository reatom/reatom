import {
  action,
  atom,
  clearStack,
  computed,
  context,
  STACK,
  wrap,
} from '@reatom/core'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  onTestFinished,
  test,
  vi,
} from 'vitest'

import type { SpanInput } from './buildSpan.ts'
import {
  createTestWithOTel,
  installDomStubs,
  reatomTestTelemetry,
} from './test-helpers.ts'

test.each([false, true])(
  'export diagnostics run after clearStack (throwing logger: %s)',
  async (throwing: boolean) => {
    const frames = STACK.slice()
    const unhandled: unknown[] = []
    const onUnhandled = (error: unknown) => {
      unhandled.push(error)
    }
    process.on('unhandledRejection', onUnhandled)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
      if (throwing) throw new Error('diagnostic failure')
    })
    const otel = reatomTestTelemetry({
      name: 'nonInterference',
      endpoint: 'http://collector.invalid',
      serviceName: 'test',
      retry: { maxRetries: 0 },
      fetch: async () => new Response('', { status: 503 }),
    })
    try {
      const target = action(() => 42, 'work')
      clearStack()
      context.start(() => {
        expect(target()).toBe(42)
      })
      expect(STACK).toHaveLength(0)
      await context.start(() => otel.flush())
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(expect.any(String), 'HTTP 503')
      expect(unhandled).toEqual([])
    } finally {
      context.start(() => otel.dispose())
      warn.mockRestore()
      process.off('unhandledRejection', onUnhandled)
      STACK.splice(0, STACK.length, ...frames)
    }
  },
)

describe('after clearStack', () => {
  const frames = STACK.slice()
  beforeEach(clearStack)
  afterEach(() => {
    STACK.splice(0, STACK.length, ...frames)
  })

  const setup = (
    input: Partial<Parameters<typeof reatomTestTelemetry>[0]> = {},
  ) => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response('{}', { status: 200 }),
    )
    const app = context.start()
    const otel = app.run(() =>
      reatomTestTelemetry({
        name: 'clearedStack',
        endpoint: 'http://collector.invalid',
        serviceName: 'test',
        batchInterval: 5,
        fetch,
        ...input,
      }),
    )
    onTestFinished(() => app.run(() => otel.dispose()))
    const tokens = () =>
      fetch.mock.calls.map(([, init]) =>
        new Headers(init!.headers).get('authorization'),
      )
    return { app, otel, fetch, tokens }
  }
  const setToken = (otel: ReturnType<typeof setup>['otel'], token: string) =>
    otel.otlp.set((options) => ({
      ...options,
      headers: { authorization: token },
    }))

  test.each(['flush', 'timer', 'pagehide'] as const)(
    'spans are exported by %s',
    async (trigger) => {
      const dom = trigger === 'pagehide' ? installDomStubs() : undefined
      if (dom) onTestFinished(dom.restore)
      const { app, otel, fetch, tokens } = setup(
        trigger === 'timer' ? {} : { batchInterval: 100_000 },
      )
      app.run(() => {
        setToken(otel, 'token')
        action(() => 42, 'work')()
      })
      if (trigger === 'flush') await app.run(() => otel.flush())
      if (trigger === 'pagehide') dom!.windowListeners.get('pagehide')!()
      await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
      expect(tokens()).toEqual(['token'])
    },
  )

  test('the options of one request are not used for another one', async () => {
    const { app, otel, tokens } = setup({ batchInterval: 100_000 })
    app.run(() => setToken(otel, 'owner'))
    for (const token of ['request A', 'request B']) {
      context.start(() => {
        setToken(otel, token)
        action(() => 42, 'work')()
      })
    }
    await context.start(() => otel.flush())
    expect(tokens()).toEqual(['owner'])
  })

  test('the span of an async action is exported', async () => {
    const { app, fetch } = setup()
    app.run(() =>
      action(async () => {
        await wrap(Promise.resolve())
      }, 'asyncWork')(),
    )
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    expect(fetch.mock.calls[0]![1]!.body).toContain('asyncWork')
  })

  test('subscribers of the stats see the export', async () => {
    const { app, otel } = setup()
    const track = vi.fn()
    app.run(() => {
      otel.otlp.stats.subscribe(({ exported }) => track(exported))
      action(() => 42, 'work')()
    })
    await vi.waitFor(() => expect(track).toHaveBeenLastCalledWith(1))
  })

  test('an additional transport can read an atom', async () => {
    const track = vi.fn()
    const { app } = setup({
      transports: [
        async (batch) => {
          track(region())
          return { accepted: batch.itemCount, rejected: 0 }
        },
      ],
    })
    const region = app.run(() => atom('eu', 'region'))
    app.run(() => action(() => 42, 'work')())
    await vi.waitFor(() => expect(track).toHaveBeenCalledWith('eu'))
  })
})

test(`action: inspecting a hostile error cannot replace the thrown value`, () => {
  const original = new Error('application failure')
  Object.defineProperty(original, 'constructor', {
    get() {
      throw new Error('observer failure')
    },
  })
  let calls = 0
  const traced = action(() => {
    calls++
    throw original
  }, 'traced').extend(
    createTestWithOTel({ isActive: () => true, queueSpan() {} })(),
  )
  context.start(() => {
    let caught: unknown
    try {
      traced()
    } catch (error) {
      caught = error
    }
    expect(caught === original).toBe(true)
    expect(calls).toBe(1)
  })
})

test(`action: a throwing sink cannot change a successful application result`, () => {
  const result = { value: 42 }
  const sink = vi.fn(() => {
    throw new Error('sink failure')
  })
  let calls = 0
  const traced = action(() => {
    calls++
    return result
  }, 'traced').extend(
    createTestWithOTel({ isActive: () => true, queueSpan: sink })(),
  )
  context.start(() => {
    expect(traced()).toBe(result)
    expect(calls).toBe(1)
    expect(sink).toHaveBeenCalledTimes(1)
  })
})

test(`action: plain thenables are returned without invoking then`, async () => {
  const then = vi.fn()
  const value = { then }
  const sink = vi.fn()
  const traced = action(() => value, 'traced').extend(
    createTestWithOTel({ isActive: () => true, queueSpan: sink })(),
  )
  context.start(() => {
    expect(traced()).toBe(value)
  })
  await Promise.resolve()
  expect(then).not.toHaveBeenCalled()
  expect(sink).toHaveBeenCalledTimes(1)
})

for (const reject of [false, true]) {
  test(`action: original Promise ${reject ? 'rejection' : 'fulfillment'} survives a throwing sink`, async () => {
    const value = reject ? new Error('application rejection') : { value: 42 }
    let finish!: (value: unknown) => void
    const original = new Promise<unknown>((resolve, fail) => {
      finish = reject ? fail : resolve
    })
    const outcome = original.then(
      (result) => ({ ok: true, value: result }),
      (error) => ({ ok: false, value: error }),
    )
    let observed!: () => void
    const observation = new Promise<void>((resolve) => {
      observed = resolve
    })
    const sink = vi.fn(() => {
      observed()
      throw new Error('sink failure')
    })
    const traced = action(() => original, 'traced').extend(
      createTestWithOTel({ isActive: () => true, queueSpan: sink })(),
    )
    let returned!: Promise<unknown>
    context.start(() => {
      returned = traced() as Promise<unknown>
      expect(returned).toBeInstanceOf(Promise)
      expect(returned).not.toBe(original)
    })
    finish(value)
    const followed = returned.then(
      (result) => ({ ok: true, value: result }),
      (error) => ({ ok: false, value: error }),
    )
    const [settled, derived] = await Promise.all([
      outcome,
      followed,
      observation,
    ])
    expect(settled.ok).toBe(!reject)
    expect(settled.value).toBe(value)
    expect(derived.ok).toBe(!reject)
    expect(derived.value).toBe(value)
    expect(sink).toHaveBeenCalledTimes(1)
  })
}

test(`action: repeated Promise callbacks finish observation only once`, async () => {
  const original = Promise.resolve(42)
  Object.defineProperty(original, 'then', {
    value: (resolve: (value: number) => void) => {
      resolve(42)
      resolve(42)
      return Promise.resolve()
    },
  })
  const sink = vi.fn()
  const traced = action(() => original, 'traced').extend(
    createTestWithOTel({ isActive: () => true, queueSpan: sink })(),
  )
  let returned!: Promise<number>
  context.start(() => {
    returned = traced() as Promise<number>
  })
  expect(await returned).toBe(42)
  expect(await original).toBe(42)
  expect(sink).toHaveBeenCalledTimes(1)
})

test('computed suspension Promise keeps thrown identity and emits zero spans', () => {
  const spans: SpanInput[] = []
  const sentinel = Promise.resolve('suspense')
  let calls = 0
  const traced = computed(() => {
    calls++
    throw sentinel
  }, 'suspendingComputed').extend(
    createTestWithOTel({
      isActive: () => true,
      queueSpan: (span) => spans.push(span),
    })(),
  )
  context.start(() => {
    let caught: unknown
    try {
      traced()
    } catch (error) {
      caught = error
    }
    expect(caught === sentinel).toBe(true)
    expect(calls).toBe(1)
  })
  expect(spans).toHaveLength(0)
})

import { expect, silentQueuesErrors, test, vi } from 'test'

import { withAsyncData } from '../async'
import { action, atom, computed, withMiddleware } from '../core'
import { wrap } from '../methods'
import { sleep } from '../utils'
import { variable } from './variable'

test('unique scope', async () => {
  const countVar = variable((init: number) => atom(init))
  const init = action(countVar.set.bind(countVar))

  const log = vi.fn()
  init(1).subscribe(log)
  expect(log).toBeCalledWith(1)
  init(2).subscribe(log)
  expect(log).toBeCalledWith(2)
})

test('scope propagation for actions', async () => {
  const countVar = variable((init: number) => atom(init))
  const read = action(() => countVar.get()!())
  const init = action((init: number) => {
    countVar.set(init)

    return read()
  })

  expect(init(1)).toBe(1)
  expect(init(2)).toBe(2)
})

test('scope propagation for atoms', async () => {
  silentQueuesErrors()

  const param = atom(0)
  const paramVar = variable<number>()
  const resource = computed(async () => param()).extend(
    withAsyncData({
      initState: { param: -1, paramVar: -1 },
      mapPayload: (param) => ({
        param,
        paramVar: paramVar.get()!,
      }),
    }),
  )
  const update = action((value: number) => {
    param.set(value)
    paramVar.set(value)
  })

  resource.data.subscribe()

  expect(resource.data()).toEqual({ param: -1, paramVar: -1 })
  await wrap(sleep())
  expect(resource.data().paramVar).toBeUndefined()

  update(1)
  await wrap(sleep())
  expect(resource.data()).toEqual({ param: 1, paramVar: 1 })
})

test('tracer', async () => {
  const traceIdVar = variable<string>('traceIdVar')
  const spanIdVar = variable<string>('spanIdVar')

  const traces = new Array<string>()
  const spans = new Array<string>()

  const withTracing = () =>
    withMiddleware(() => (next, ...params) => {
      try {
        return next(...params)
      } finally {
        const parentSpanId = spanIdVar.get()
        const parentTrace = traceIdVar.get()
        const traceId = parentTrace ?? Math.random().toString(16)
        const spanId = Math.random().toString(16)

        spanIdVar.set(spanId)
        if (!parentSpanId) {
          traceIdVar.set(traceId)
          traces.push(traceId)
        }

        spans.push(spanId)
      }
    })

  const textAtom = atom('', 'textAtom').extend(withTracing())

  const resource = computed(async () => {
    const text = textAtom()
    if (!text) return

    await wrap(sleep())
    return text
  }, 'resource').extend(withAsyncData(), withTracing())

  resource.data.extend(withTracing())

  resource.subscribe()

  expect(traces.length).toBe(1)
  expect(spans.length).toBe(2)

  textAtom.set('hey!')

  await wrap(sleep())

  expect(traces.length).toBe(2)
  expect(spans.length).toBe(5)
})

test('find visits a frame shared by several paths once', () => {
  const traceVar = variable<number>('traceVar')
  let visits = 0

  // every level reads the two below, so the number of paths grows exponentially
  const levels = [atom(0, 'l0'), atom(0, 'l1')]
  for (let i = 2; i < 20; i++) {
    const [a, b] = [levels[i - 1]!, levels[i - 2]!]
    levels.push(computed(() => a() + b(), `l${i}`))
  }
  // subscribed computeds keep one frame for all their readers
  for (const level of levels) level.subscribe()

  computed(() => {
    levels.at(-1)!()
    traceVar.find(() => {
      visits++
      return undefined
    })
  }, 'reader')()

  // the reader itself and each level
  expect(visits).toBe(levels.length + 1)
})

test('find takes the value from the first publisher that has it', () => {
  const nameVar = variable<string>('nameVar')

  const shared = atom(0, 'shared')
  const plain = computed(() => shared(), 'plain')
  const named = (name: string) =>
    computed(() => {
      nameVar.set(name)
      return shared()
    }, name)
  const first = named('first')
  const second = named('second')

  const reader = computed(() => {
    plain()
    first()
    second()
    return nameVar.get()
  }, 'reader')

  expect(reader()).toBe('first')
})

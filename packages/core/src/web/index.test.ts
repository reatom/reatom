import { getEventListeners } from 'node:events'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'

import { expect, test, vi } from 'test'

import { atom } from '../core'
import { withConnectHook } from '../extensions'
import { wrap } from '../methods'
import { sleep } from '../utils'
import { onEvent, reatomMediaQuery, urlAtom } from './'

const collectGarbage = async () => {
  setFlagsFromString('--expose-gc')
  await sleep()
  runInNewContext('gc')()
}

test('urlAtom work inside node.js', () => {
  expect(() => urlAtom()).not.toThrow()
})

test('onEvent', async () => {
  const a = atom(null)
  const cb = vi.fn()

  const controller = new AbortController()
  a.extend(
    withConnectHook(() => {
      onEvent(controller.signal, 'abort', cb)
    }),
  )
  const un = a.subscribe()
  await wrap(sleep())
  expect(cb).toBeCalledTimes(0)
  controller.abort()
  expect(cb).toBeCalledTimes(1)
  expect(cb.mock.calls[0]?.[0].type).toBe('abort')
  un()
})

test('onEvent abort following', async () => {
  const a = atom(null)
  const cb = vi.fn()

  const controller = new AbortController()
  a.extend(withConnectHook(() => onEvent(controller.signal, 'abort', cb)))
  const un = a.subscribe()
  un()
  await wrap(sleep())
  expect(cb).toBeCalledTimes(0)
  controller.abort()
  expect(cb).toBeCalledTimes(0)
})

test('onEvent unsubscribe and external abort only remove their own listeners', () => {
  const target = new EventTarget()
  const external = new AbortController()
  const manual = vi.fn()
  const linked = vi.fn()
  const sibling = vi.fn()
  const unsubscribe = onEvent(target, 'ping', manual)
  onEvent(target, 'ping', linked, { signal: external.signal })
  const detach = onEvent(target, 'ping', sibling)

  target.dispatchEvent(new Event('ping'))
  unsubscribe()
  external.abort()
  onEvent(target, 'ping', linked, { signal: external.signal })
  target.dispatchEvent(new Event('ping'))
  detach()

  expect(manual).toHaveBeenCalledTimes(1)
  expect(linked).toHaveBeenCalledTimes(1)
  expect(sibling).toHaveBeenCalledTimes(2)
})

test('onEvent unsubscribe works after a garbage collection', async () => {
  const target = new EventTarget()
  const cb = vi.fn()
  const unsubscribe = onEvent(target, 'ping', cb)
  onEvent(target, 'pong', () => {})

  await wrap(collectGarbage())
  unsubscribe()
  target.dispatchEvent(new Event('ping'))

  expect(cb).toBeCalledTimes(0)
})

test('onEvent does not leave listeners on a shared signal', async () => {
  const { signal } = new AbortController()
  const subscribe = () =>
    onEvent(new EventTarget(), 'ping', () => {}, { signal })
  const unsubscribes = [subscribe(), subscribe(), subscribe()]

  await wrap(collectGarbage())
  unsubscribes.forEach((unsubscribe) => unsubscribe())

  expect(getEventListeners(signal, 'abort')).toHaveLength(0)
})

test('reatomMediaQuery unsubscribes from a stub with addEventListener only', async () => {
  const target = new EventTarget()
  const isWide = reatomMediaQuery('(min-width: 1px)')
  isWide.mediaQueryList.set({
    matches: true,
    addEventListener: target.addEventListener.bind(target),
  })

  const unsubscribe = isWide.subscribe()
  await wrap(sleep())
  expect(getEventListeners(target, 'change')).toHaveLength(1)
  unsubscribe()
  await wrap(sleep())
  expect(getEventListeners(target, 'change')).toHaveLength(0)
})

test('onEvent removes listeners from structural event dispatchers', () => {
  const cb = vi.fn()
  let listener: ((event: Event) => unknown) | undefined

  const target = {
    addEventListener: (
      _type: string,
      nextListener: (event: Event) => unknown,
    ) => {
      listener = nextListener
    },
    removeEventListener: (
      _type: string,
      nextListener: (event: Event) => unknown,
    ) => {
      if (listener === nextListener) listener = undefined
    },
  }

  const un = onEvent(target, 'change', cb)
  un()

  expect(listener).toBeUndefined()
})

import { expect, test, vi } from 'test'

import { wrap } from '../methods'
import { noop } from '../utils'
import { experimental_reatomWebSocket } from './reatomWebSocket'

// A browser closes the socket before `error`, and `close` comes after microtasks
test('disconnect right after a failed handshake clears the state', async () => {
  const model = experimental_reatomWebSocket('ws://127.0.0.1:65530')
  model.error.subscribe((error) => {
    if (error) model.disconnect()
  })
  model.connect().catch(noop)

  await wrap(
    vi.waitFor(wrap(() => expect(model.closedAt()).toBeTypeOf('number'))),
  )
  expect(model.readyState()).toBe('CLOSED')
  expect(model.socket()).toBe(null)
})

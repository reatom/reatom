import type { AddressInfo } from 'node:net'

import { expect, test, vi } from 'test'
import { onTestFinished } from 'vitest'
import { WebSocketServer } from 'ws'

import { effect, wrap } from '../methods'
import { isAbort, noop, sleep } from '../utils'
import { experimental_reatomWebSocket } from './reatomWebSocket'

const reconnectDelay = 20

const startServer = async (port = 0) => {
  const server = new WebSocketServer({ host: '127.0.0.1', port })
  let connections = 0
  server.on('connection', () => connections++)
  const stop = () => {
    server.clients.forEach((client) => client.terminate())
    return new Promise((resolve) => server.close(resolve))
  }
  onTestFinished(() => void stop())
  await new Promise((resolve) => server.once('listening', resolve))
  return {
    port: (server.address() as AddressInfo).port,
    clients: server.clients,
    connections: () => connections,
    closeClients: () => server.clients.forEach((client) => client.close()),
    stop,
  }
}

const setup = async (options: { maxReconnectAttempts?: number } = {}) => {
  const server = await wrap(startServer())
  const model = experimental_reatomWebSocket<string>({
    url: `ws://127.0.0.1:${server.port}`,
    reconnectDelay,
    ...options,
  })
  onTestFinished(wrap(() => model.disconnect()))
  return { server, model }
}

const waitFor = (cb: () => void) => wrap(vi.waitFor(wrap(cb), { interval: 5 }))
const waitForPossibleReconnect = () => wrap(sleep(reconnectDelay * 5))

test('reconnects after the server closes the connection', async () => {
  const { server, model } = await wrap(setup())
  await wrap(model.connect())

  server.closeClients()
  await waitFor(() => expect(server.connections()).toBe(2))
  await waitFor(() => expect(model.isConnected()).toBe(true))
  expect(model.reconnectAttempts()).toBe(0)

  server.clients.forEach((client) => client.send('"hi"'))
  await waitFor(() => expect(model.latestMessage()?.data).toBe('hi'))
})

test('reconnects after the server restarts', async () => {
  const { server, model } = await wrap(setup({ maxReconnectAttempts: 0 }))
  await wrap(model.connect())

  await wrap(server.stop())
  await waitFor(() => expect(model.reconnectAttempts()).toBeGreaterThan(2))
  await wrap(startServer(server.port))
  await waitFor(() => expect(model.isConnected()).toBe(true))
  expect(model.socket()?.readyState).toBe(WebSocket.OPEN)
})

test('stops after maxReconnectAttempts', async () => {
  const { server, model } = await wrap(setup({ maxReconnectAttempts: 2 }))
  const states: string[] = []
  model.readyState.subscribe((state) => void states.push(state))
  await wrap(model.connect())

  await wrap(server.stop())
  await waitFor(() => {
    // the first connection and two attempts
    expect(states.filter((state) => state === 'CONNECTING')).toHaveLength(3)
    expect(states.at(-1)).toBe('CLOSED')
  })
  expect(model.reconnectAttempts()).toBe(2)

  const restarted = await wrap(startServer(server.port))
  await waitForPossibleReconnect()
  expect(restarted.connections()).toBe(0)
})

test.each(['open', 'waiting for a reconnect'] as const)(
  'disconnect and the last unsubscribe stop a connection: %s',
  async (state) => {
    const { server, model } = await wrap(setup())

    for (const stop of [() => model.disconnect(), model.subscribe()]) {
      await wrap(model.connect())
      const connections = server.connections()
      if (state !== 'open') {
        server.closeClients()
        await waitFor(() => expect(model.reconnectAttempts()).toBe(1))
      }

      stop()
      await waitForPossibleReconnect()
      expect(server.connections()).toBe(connections)
      expect(model.readyState()).toBe('CLOSED')
      expect(model.socket()).toBe(null)
    }
  },
)

test('an abort of the caller stops the reconnect', async () => {
  const { server, model } = await wrap(setup())
  const mounted = effect(() => void model.connect().catch(noop))
  await waitFor(() => expect(model.isConnected()).toBe(true))

  server.closeClients()
  await waitFor(() => expect(server.connections()).toBe(2))
  await waitFor(() => expect(model.isConnected()).toBe(true))
  server.closeClients()
  await waitFor(() => expect(model.reconnectAttempts()).toBe(1))
  mounted.unsubscribe()
  await waitForPossibleReconnect()
  expect(server.connections()).toBe(2)
})

test('keeps one connection when a component mounts again', async () => {
  const { server, model } = await wrap(setup())
  const mount = () => {
    const unmount = model.subscribe()
    model.connect().catch(noop)
    return unmount
  }

  const waitForOneConnection = async () => {
    await wrap(waitForPossibleReconnect())
    await waitFor(() => {
      expect(model.socket()?.readyState).toBe(WebSocket.OPEN)
      expect(server.clients.size).toBe(1)
    })
  }

  // the first connection is still opening, as in React StrictMode
  mount()()
  mount()
  await wrap(waitForOneConnection())

  // the second connection is open
  await wrap(model.reconnect())
  await wrap(waitForOneConnection())
})

test('a cancelled connection is not an unhandled rejection', async () => {
  const { model } = await wrap(setup())
  const rejections: unknown[] = []
  const onRejection = (reason: unknown) => rejections.push(reason)
  process.on('unhandledRejection', onRejection)
  onTestFinished(() => void process.off('unhandledRejection', onRejection))

  model.connect()
  model.disconnect()
  model.reconnect()
  model.disconnect()
  await wrap(sleep(reconnectDelay))

  expect(rejections).toEqual([])
})

test('disconnect during the handshake is not an error', async () => {
  const { server, model } = await wrap(setup())
  const connecting = model.connect().catch((error) => error)

  model.disconnect()
  expect(isAbort(await wrap(connecting))).toBe(true)
  await waitForPossibleReconnect()
  expect(model.error()).toBe(null)
  expect(model.readyState()).toBe('CLOSED')
  expect(server.clients.size).toBe(0)
})

import { v1001 } from '../builds.js'

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A small server in the page: it accepts, closes and counts connections. */
function startServer() {
  const original = globalThis.WebSocket
  const server = { isUp: true, total: 0, clients: new Set() }
  globalThis.WebSocket = class extends EventTarget {
    static CONNECTING = 0
    static OPEN = 1
    static CLOSING = 2
    static CLOSED = 3
    readyState = 0
    constructor() {
      super()
      // Let connect() install its listeners first. A second timer can leave
      // the mock in CONNECTING when a background tab batches the timers.
      queueMicrotask(() => {
        if (this.readyState !== 0) return
        if (!server.isUp) return this.end('error')
        this.readyState = 1
        server.total++
        server.clients.add(this)
        this.dispatchEvent(new Event('open'))
      })
    }
    close() {
      if (this.readyState > 1) return
      this.readyState = 2
      setTimeout(() => this.end())
    }
    end(error) {
      this.readyState = 3
      server.clients.delete(this)
      if (error) this.dispatchEvent(new Event(error))
      this.dispatchEvent(new Event('close'))
    }
  }
  server.drop = () => server.clients.forEach((client) => client.end())
  server.remove = () => {
    globalThis.WebSocket = original
  }
  return server
}

const withServer = (scenario) => async (core) => {
  const server = startServer()
  const model = core.experimental_reatomWebSocket({
    url: 'ws://demo',
    reconnectDelay: 30,
  })
  try {
    return await scenario(model, server)
  } finally {
    model.disconnect()
    await pause(10)
    server.remove()
  }
}

const state = (model, server) =>
  `${model.readyState()}, connections: ${server.total}`

const scenarios = [
  {
    name: 'The server closes the connection',
    check: withServer(async (model, server) => {
      await model.connect()
      server.drop()
      await pause(100)
      const value = state(model, server)
      return { value, ok: value === 'OPEN, connections: 2', text: 'expected: OPEN, connections: 2' }
    }),
  },
  {
    name: 'The server is down for a moment',
    check: withServer(async (model, server) => {
      await model.connect()
      server.isUp = false
      server.drop()
      await pause(80)
      server.isUp = true
      await pause(80)
      const value = state(model, server)
      return { value, ok: value === 'OPEN, connections: 2', text: 'expected: OPEN, connections: 2' }
    }),
  },
  {
    name: 'A component mounts again in the same tick, as in React StrictMode',
    check: withServer(async (model, server) => {
      const mount = () => {
        const unmount = model.subscribe(() => {})
        model.connect().catch(() => {})
        return unmount
      }
      mount()()
      const unmount = mount()
      await pause(100)
      const value = `${model.readyState()}, socket: ${model.socket() ? 'yes' : 'no'}`
      unmount()
      return { value, ok: value === 'OPEN, socket: yes', text: 'expected: OPEN, socket: yes' }
    }),
  },
  {
    name: 'disconnect() is final',
    check: withServer(async (model, server) => {
      await model.connect()
      model.disconnect()
      await pause(100)
      const value = state(model, server)
      return { value, ok: value === 'CLOSED, connections: 1', text: 'expected: CLOSED, connections: 1' }
    }),
  },
]

export default {
  title: 'The WebSocket atom reconnects after a lost connection',
  summary:
    'Press “Connect”, “Stop the server” and “Start the server”. Automatic reconnect is on by default, but “Before” stays closed. The server is a small fake inside each side, so nothing leaves this page.',
  artifact: 'https://github.com/reatom/reatom/pull/1460/artifacts/1',
  builds: [
    { label: 'Before', ...v1001['4d324083'] },
    {
      label: 'This PR',
      branch: 't3/websocket-reconnects',
      commit: '701fbd2010fe56062c29897ec32714eb71727a29',
      packages: {
        '@reatom/core': 'cca695a12468e5cc9ceacffe949073180eaeb4bf968b1fcef75fcdf1f891ed70',
      },
    },
  ],
  demoHeight: '10rem',
  demoOrder: ['Connect', 'Stop the server', 'Start the server', 'Disconnect'],
  demo(core, _, root) {
    const server = startServer()
    const model = core.experimental_reatomWebSocket({
      url: 'ws://demo',
      reconnectDelay: 300,
      maxReconnectAttempts: 0, // no limit, so the visitor can take the time
    })
    const connection = document.createElement('div')
    const details = Object.assign(document.createElement('div'), { className: 'card' })
    root.replaceChildren(connection, details)
    const show = () => {
      const value = model.readyState()
      connection.className = value === 'OPEN' ? 'banner' : 'banner busy'
      connection.textContent = `Connection: ${value}`
      details.textContent = `The server is ${server.isUp ? 'up' : 'down'}. Connections so far: ${server.total}`
    }
    const stops = [model.subscribe(() => {}), model.readyState.subscribe(() => setTimeout(show))]
    show()
    return {
      steps: {
        Connect: () => void model.connect().catch(() => {}),
        'Stop the server': () => {
          server.isUp = false
          server.drop()
          show()
        },
        'Start the server': () => {
          server.isUp = true
          show()
        },
        Disconnect: () => model.disconnect(),
      },
      stop() {
        model.disconnect()
        for (const stop of stops) stop()
        server.remove()
      },
    }
  },
  scenarios,
  notes: [
    'By default the atom stops after 5 attempts, one each second. The live example has no limit and tries every 0.3 seconds.',
  ],
}

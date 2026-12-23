import type { Action, Atom, Frame } from '../core'
import {
  action,
  atom,
  bind,
  computed,
  isConnected as isSubscribed,
  named,
  top,
} from '../core'
import { withAbort, withConnectHook } from '../extensions'
import { abortVar, wrap } from '../methods'
import type { Unsubscribe } from '../utils'
import { isAbort, noop } from '../utils'
import { onEvent } from './onEvent'

export type WebSocketReadyState = 'CONNECTING' | 'OPEN' | 'CLOSING' | 'CLOSED'

export interface WebSocketMessage<T = any> {
  data: T
  timestamp: number
  type: 'message' | 'error'
}

export interface WebSocketAtom<T = any> extends Atom<
  Array<WebSocketMessage<T>>
> {
  /** Current connection state */
  readyState: Atom<WebSocketReadyState>
  /** Current WebSocket instance (null if not connected) */
  socket: Atom<WebSocket | null>
  /** Connection URL */
  url: Atom<string>
  /** Connection protocols */
  protocols: Atom<Array<string>>
  /** Auto-reconnect enabled */
  autoReconnect: Atom<boolean>
  /** Reconnect attempts count */
  reconnectAttempts: Atom<number>
  /** Last error */
  error: Atom<Error | null>
  /** Connection established timestamp */
  connectedAt: Atom<number | null>
  /** Connection closed timestamp */
  closedAt: Atom<number | null>
  /** Whether currently connected */
  isConnected: Atom<boolean>
  /** Whether currently connecting */
  isConnecting: Atom<boolean>
  /** Latest message */
  latestMessage: Atom<WebSocketMessage<T> | null>

  /** Connect to WebSocket */
  connect: Action<[], Promise<void>>
  /** Disconnect from WebSocket */
  disconnect: Action<[code?: number, reason?: string], void>
  /** Send message */
  send: Action<[data: string | Blob | BufferSource], void>
  /** Send JSON message */
  sendJson: Action<[data: any], void>
  /** Clear message history */
  clearMessages: Action<[], void>
  /** Clear errors */
  clearError: Action<[], void>
  /** Force reconnect */
  reconnect: Action<[], Promise<void>>
}

export interface WebSocketOptions {
  /** WebSocket URL */
  url: string
  /** WebSocket protocols */
  protocols?: Array<string>
  /** Auto-reconnect on connection loss */
  autoReconnect?: boolean
  /** Reconnect delay in milliseconds */
  reconnectDelay?: number
  /** Maximum reconnect attempts (0 for infinite) */
  maxReconnectAttempts?: number
  /** Maximum number of messages to keep in history */
  maxMessages?: number
  /** Message parser function */
  messageParser?: (data: any) => any
  /** Debug name for the WebSocket instance */
  name?: string
}

export const experimental_reatomWebSocket = <T = any>(
  options: WebSocketOptions | string,
): WebSocketAtom<T> => {
  const {
    url,
    protocols = [],
    autoReconnect = true,
    reconnectDelay = 1000,
    maxReconnectAttempts = 5,
    maxMessages = 100,
    messageParser = (data: any) => {
      try {
        return JSON.parse(data)
      } catch {
        return data
      }
    },
    name = named('webSocketAtom'),
  } = typeof options === 'string' ? { url: options } : options

  // Core state atoms
  const messagesAtom = atom<Array<WebSocketMessage<T>>>([], `${name}.messages`)
  const readyState = atom<WebSocketReadyState>('CLOSED', `${name}.readyState`)
  const socket = atom<WebSocket | null>(null, `${name}.socket`)
  const urlAtom = atom(url, `${name}.url`)
  const protocolsAtom = atom(protocols, `${name}.protocols`)
  const autoReconnectAtom = atom(autoReconnect, `${name}.autoReconnect`)
  const reconnectAttempts = atom(0, `${name}.reconnectAttempts`)
  const error = atom<Error | null>(null, `${name}.error`)
  const connectedAt = atom<number | null>(null, `${name}.connectedAt`)
  const closedAt = atom<number | null>(null, `${name}.closedAt`)

  // Computed atoms
  const isConnected = computed(
    () => readyState() === 'OPEN',
    `${name}.isConnected`,
  )

  const isConnecting = computed(
    () => readyState() === 'CONNECTING',
    `${name}.isConnecting`,
  )

  const latestMessage = computed(() => {
    const messages = messagesAtom()
    return messages.length > 0 ? messages[messages.length - 1] : null
  }, `${name}.latestMessage`)

  // Internal state
  let reconnectAttemptsCount = 0

  // Helper function to add message to history
  const addMessage = (message: WebSocketMessage<T>) => {
    messagesAtom.set((prev) => {
      const newMessages = [...prev, message]
      return newMessages.length > maxMessages
        ? newMessages.slice(-maxMessages)
        : newMessages
    })
  }

  // Helper function to update ready state
  const updateReadyState = (ws: WebSocket | null) => {
    if (!ws) {
      readyState.set('CLOSED')
      return
    }

    switch (ws.readyState) {
      case WebSocket.CONNECTING:
        readyState.set('CONNECTING')
        break
      case WebSocket.OPEN:
        readyState.set('OPEN')
        break
      case WebSocket.CLOSING:
        readyState.set('CLOSING')
        break
      case WebSocket.CLOSED:
        readyState.set('CLOSED')
        break
    }
  }

  // Helper function to setup WebSocket event listeners
  const setupSocketListeners = (ws: WebSocket, caller: Frame): Unsubscribe => {
    const unsubscribes: Unsubscribe[] = []
    let reconnectTimeoutId: ReturnType<typeof setTimeout> | undefined

    // Connection opened
    unsubscribes.push(
      onEvent(ws, 'open', () => {
        updateReadyState(ws)
        connectedAt.set(Date.now())
        reconnectAttemptsCount = 0
        reconnectAttempts.set(0)
        error.set(null)
      }),
    )

    // Message received
    unsubscribes.push(
      onEvent(ws, 'message', (event) => {
        try {
          const parsedData = messageParser(event.data)
          addMessage({
            data: parsedData,
            timestamp: Date.now(),
            type: 'message',
          })
        } catch (err) {
          const errorMessage =
            err instanceof Error ? err : new Error(String(err))
          error.set(errorMessage)
          addMessage({
            data: event.data,
            timestamp: Date.now(),
            type: 'error',
          })
        }
      }),
    )

    // Connection closed
    unsubscribes.push(
      onEvent(ws, 'close', () => {
        updateReadyState(ws)
        closedAt.set(Date.now())
        socket.set(null)

        // Auto-reconnect logic
        if (autoReconnectAtom()) {
          if (
            maxReconnectAttempts === 0 ||
            reconnectAttemptsCount < maxReconnectAttempts
          ) {
            reconnectAttemptsCount++
            reconnectAttempts.set(reconnectAttemptsCount)

            // `connect` aborts its previous call, so it can't run inside of it
            reconnectTimeoutId = setTimeout(
              bind(() => {
                if (autoReconnectAtom()) connect().catch(noop)
              }, caller),
              reconnectDelay,
            )
          }
        }
      }),
    )

    // Connection error
    unsubscribes.push(
      onEvent(ws, 'error', (event) => {
        const err = new Error(`WebSocket error: ${event.type}`)
        error.set(err)
        addMessage({
          data: err.message as T,
          timestamp: Date.now(),
          type: 'error',
        })
      }),
    )

    return () => {
      unsubscribes.forEach((unsub) => unsub())
      clearTimeout(reconnectTimeoutId)
    }
  }

  // Actions
  const connect = action(async () => {
    try {
      const ws = new WebSocket(urlAtom(), protocolsAtom())
      socket.set(ws)
      updateReadyState(ws)

      // Setup event listeners
      const unsubscribe = setupSocketListeners(ws, top().pubs[0]!)

      // Clean up on abort: `disconnect`, a new `connect` or the caller's abort
      abortVar.subscribe(() => {
        unsubscribe()
        if (socket() === ws) {
          ws.close()
          readyState.set('CLOSED')
          closedAt.set(Date.now())
          socket.set(null)
        }
      })

      // Wait for connection to open or fail
      await wrap(
        new Promise<void>((resolve, reject) => {
          const handleOpen = () => {
            ws.removeEventListener('open', handleOpen)
            ws.removeEventListener('error', handleError)
            resolve()
          }

          const handleError = (event: Event) => {
            ws.removeEventListener('open', handleOpen)
            ws.removeEventListener('error', handleError)
            reject(new Error(`Failed to connect to WebSocket: ${event.type}`))
          }

          ws.addEventListener('open', handleOpen)
          ws.addEventListener('error', handleError)
        }),
      )
    } catch (err) {
      if (isAbort(err)) throw err
      const errorObj = err instanceof Error ? err : new Error(String(err))
      error.set(errorObj)
      readyState.set('CLOSED')
      throw errorObj
    }
  }, `${name}.connect`).extend(withAbort())

  const disconnect = action((code?: number, reason?: string) => {
    const ws = socket()
    if (ws?.readyState === WebSocket.OPEN) ws.close(code, reason)
    connect.abort('disconnect')

    // Reset reconnect attempts
    reconnectAttemptsCount = 0
    reconnectAttempts.set(0)
  }, `${name}.disconnect`)

  const send = action((data: string | Blob | BufferSource) => {
    const ws = socket()
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not connected')
    }
    ws.send(data)
  }, `${name}.send`)

  const sendJson = action((data: any) => {
    send(JSON.stringify(data))
  }, `${name}.sendJson`)

  const clearMessages = action(() => {
    messagesAtom.set([])
  }, `${name}.clearMessages`)

  const clearError = action(() => {
    error.set(null)
  }, `${name}.clearError`)

  const reconnectAction = action(async () => {
    disconnect()
    await connect()
  }, `${name}.reconnect`)

  // Create the main atom that extends the messages atom
  const webSocketAtom = Object.assign(messagesAtom, {
    readyState,
    socket,
    url: urlAtom,
    protocols: protocolsAtom,
    autoReconnect: autoReconnectAtom,
    reconnectAttempts,
    error,
    connectedAt,
    closedAt,
    isConnected,
    isConnecting,
    latestMessage,
    connect,
    disconnect,
    send,
    sendJson,
    clearMessages,
    clearError,
    reconnect: reconnectAction,
  }) as WebSocketAtom<T>

  // Add connection hook for cleanup
  webSocketAtom.extend(
    withConnectHook(() => {
      return () => {
        // the cleanup runs later, a component could already mount again
        if (!isSubscribed(webSocketAtom)) disconnect()
      }
    }),
  )

  return webSocketAtom
}

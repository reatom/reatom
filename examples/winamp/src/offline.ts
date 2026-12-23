import {
  abortVar,
  action,
  computed,
  noop,
  withAsyncData,
  withConnectHook,
  wrap,
} from '@reatom/core'

import { reatomServiceWorker } from './reatomServiceWorker'

const worker = reatomServiceWorker(`${import.meta.env.BASE_URL}sw.js`)

const checkCache = action(async () => {
  const active = worker.active()
  if (!active) return
  const { port1, port2 } = new MessageChannel()
  const reply = Promise.withResolvers<boolean>()
  const timeout = setTimeout(() => reply.resolve(false), 15_000)
  try {
    port1.onmessage = ({ data }) => reply.resolve(data === true)
    active.postMessage('check-cache', [port2])
    if (!(await wrap(reply.promise)))
      throw new Error('Incomplete offline cache')
    return active
  } finally {
    clearTimeout(timeout)
    port1.close()
  }
}, 'checkCache').extend(withAsyncData())

export const startOffline = action(async () => {
  if (!('serviceWorker' in navigator)) return
  await wrap(worker.register())
  await wrap(checkCache())
}, 'startOffline')

export const offlineStatus = import.meta.env.PROD
  ? computed(() => {
      if (!('serviceWorker' in navigator)) return 'Offline mode unavailable'
      if (worker.register.error() || checkCache.error())
        return 'Offline setup failed'
      if (
        !worker.active() ||
        checkCache.pending() ||
        checkCache.data() !== worker.active()
      )
        return 'Preparing offline playback…'
      return worker.waiting()
        ? 'Ready offline · Update on next launch'
        : 'Ready offline'
    }, 'offlineStatus').extend(
      withConnectHook(() => {
        if (worker.register.pending() || checkCache.pending()) return
        if (worker.active()) void checkCache().catch(noop)
        else if (worker.register.error()) {
          // Registration and update listeners must outlive the menu.
          void abortVar.spawn(startOffline).catch(noop)
        }
      }),
    )
  : null

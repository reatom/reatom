/** The browser's side: transport, live news, what is kept on the device. */
import {
  action,
  atom,
  computed,
  withCallHook,
  withLocalStorage,
  wrap,
} from '@reatom/core'
import { connect, type Transport } from '@reatom/sync'

import { stock } from './model.ts'

export const online = atom(true, 'online')
export const refusals = atom<{ id: string; reason: string }[]>([], 'refusals')

stock.refused.extend(
  withCallHook(({ id, reason }) => {
    refusals.set((list) => [...list, { id, reason }].slice(-3))
  }),
)
stock.drifted.extend(
  withCallHook((names) => console.warn('The server disagrees about', names)),
)

/** Changes this device made and the server did not confirm. */
export const waiting = computed(() => stock.journal().pending.length, 'waiting')
export const revision = computed(() => stock.journal().revision, 'revision')

const post: Transport = async (request) => {
  const response = await fetch('/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request),
  })
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return response.json()
}

export const start = action((name: string) => {
  // Each client keeps a journal of its own.
  stock.journal.extend(
    withLocalStorage({ key: `stockroom:${name}`, subscribe: false }),
  )
  const sync = connect(stock, (request) =>
    online() ? post(request) : Promise.reject(new Error('Offline')),
  )

  let live: EventSource | undefined
  const listen = wrap((isOnline: boolean) => {
    live?.close()
    if (!isOnline) return
    live = new EventSource('/sync/live')
    let first = true
    live.onopen = () => (first = true)
    live.onmessage = wrap(({ data }) => {
      // After a connection always ask: the server may have started again, and
      // its new state can have the same revision.
      if (first || Number(data) !== revision()) sync().catch(() => {})
      first = false
    })
  })
  online.subscribe(listen)
  return sync
}, 'start')

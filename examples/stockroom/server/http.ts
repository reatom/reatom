/** The whole server: plain `node:http`, one record in memory. */
import { receive, Refusal, type ServerRecord } from '@reatom/sync'
import type { IncomingMessage, ServerResponse } from 'node:http'

import { items, stock } from '../src/model.ts'

const MAX_BODY = 1_000_000
const SHELF = 6

let record: ServerRecord | null = null
const listeners = new Set<ServerResponse>()

const json = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}

async function readBody(request: IncomingMessage) {
  let body = ''
  request.setEncoding('utf8')
  for await (const chunk of request) {
    body += chunk
    if (body.length > MAX_BODY) throw new Error('The request is too big')
  }
  return JSON.parse(body)
}

export async function handle(
  request: IncomingMessage,
  response: ServerResponse,
) {
  if (request.url === '/live') {
    // Only the revision travels here. The state comes with an answer.
    response.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
    })
    response.write(`data: ${record?.revision ?? 0}\n\n`)
    listeners.add(response)
    request.on('close', () => listeners.delete(response))
    return
  }
  if (request.url === '/record') return json(response, 200, record)
  if (request.method !== 'POST') return json(response, 404, {})

  try {
    const message = await readBody(request)
    // With a database, these lines are one transaction.
    const before = record?.revision ?? 0
    const result = receive(stock, record, message, {
      allow(name) {
        // A rule the browser does not know.
        if (name === 'addItem' && items().length >= SHELF) {
          throw new Refusal(`The shelf holds ${SHELF} items`)
        }
      },
      onError: console.error,
    })
    record = result.record
    json(response, 200, result.answer)
    if (record.revision !== before) {
      for (const listener of listeners) {
        listener.write(`data: ${record.revision}\n\n`)
      }
    }
  } catch (error) {
    console.error(error)
    json(response, 400, { error: 'The request failed' })
  }
}

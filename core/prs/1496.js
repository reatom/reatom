import { compareD157 } from '../embedded.js'

// Request performs the same BodyInit conversion as fetch. The transport never
// sends it. Keep a missing body distinct from a body with zero bytes.
function send(name, body, expected, configured, type = 'application/json') {
  return {
    name,
    async check({ FetchRequest }) {
      const request = new FetchRequest({
        url: 'https://example.invalid/items',
        method: 'POST',
        headers: { 'Content-Type': type },
        body: configured,
        getInit: () => (body === undefined ? {} : { body }),
        async transport(url, init) {
          const received = new Request(url, init)
          return new Response(received.body === null ? null : await received.text())
        },
        getResult: (response) => response.body === null ? null : response.text(),
      })
      const received = await request.fetch()
      return { value: received ?? 'no body', ok: received === expected }
    },
  }
}

export default {
  title: 'What does the server receive from FetchRequest?',
  summary:
    'Compare plain text with a JSON string. A local transport reads the request body and parses the theme as JSON. No request leaves this page.',
  artifact: 'https://github.com/reatom/reatom/pull/1496/artifacts/1',
  builds: compareD157(
    'fix/fetch-json',
    '25f9e888f75568fb3597183cb73cc874ddf5e5b1',
    '8eec2775033ce9b44a763d4bda123e86f7e00dd8653e176ed9168600399f4e57',
  ),
  scenarios: [
    send('Plain object', { id: 1 }, '{"id":1}'),
    send('Array', [1, 2], '[1,2]'),
    send('Plain text (text/plain)', 'hello', 'hello', undefined, 'text/plain'),
    {
      name: 'JSON string (application/json). Can the server parse fetch(“dark”)?',
      async check({ FetchRequest }) {
        let body
        const request = new FetchRequest({
          url: 'https://example.invalid/theme',
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          getInit: (theme) => ({ body: theme }),
          async transport(url, init) {
            const received = new Request(url, init)
            body = await received.clone().text()
            return Response.json(await received.json())
          },
        })
        try {
          const value = await request.fetch('dark')
          return { value: `${body} → parsed as ${value}`, ok: value === 'dark' }
        } catch (error) {
          if (!(error instanceof SyntaxError) || body !== 'dark') throw error
          return { value: `${body} → JSON.parse failed`, ok: false, text: 'Missing JSON quotes' }
        }
      },
    },
    send('JSON.stringify({ id: 1 })', JSON.stringify({ id: 1 }), '{"id":1}'),
    send('No body', undefined, null),
    send('No body in getInit, configured body 42', undefined, '42', '42'),
    {
      name: 'Response with application/json; charset=utf-8',
      async check({ FetchRequest }) {
        const request = new FetchRequest({
          url: 'https://example.invalid/items',
          transport: async () => new Response('42', {
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
          }),
        })
        try {
          const result = await request.fetch()
          return { value: `read ${typeof result} ${result}`, ok: result === 42 }
        } catch (error) {
          if (!error.message.includes('Expected Content-Type')) throw error
          return { value: 'rejected the header', ok: false }
        }
      },
    },
  ],
  notes: [
    'For text/plain, send the text as it is. For application/json, this PR requires the caller to encode a string value with JSON.stringify(theme). A string that already contains JSON must keep its original bytes.',
    'Quotes and backslashes in the body cells are part of the text that the server receives. The last row uses the default JSON response parser.',
  ],
}

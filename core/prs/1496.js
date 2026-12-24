import { compare } from '../embedded.js'

// Request performs the same BodyInit conversion as fetch. The transport never
// sends it. Keep a missing body distinct from a body with zero bytes.
function send(name, body, expected, configured) {
  return {
    name,
    async check({ FetchRequest }) {
      const request = new FetchRequest({
        url: 'https://example.invalid/items',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    'The first six rows show the body that the browser would send. A local transport reads the bytes and returns a test response. No request goes to a server. The caller must set Content-Type to application/json for JSON requests.',
  artifact: 'https://github.com/reatom/reatom/pull/1496/artifacts/1',
  builds: compare(
    'fix/fetch-json',
    'packages/core/25f9e888f75568fb3597183cb73cc874ddf5e5b1/index.js.gz',
    '8eec2775033ce9b44a763d4bda123e86f7e00dd8653e176ed9168600399f4e57',
  ),
  scenarios: [
    send('Plain object', { id: 1 }, '{"id":1}'),
    send('Array', [1, 2], '[1,2]'),
    send('String', 'hello', 'hello'),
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
    'Quotes and backslashes in the body cells are part of the text that the server receives. The last row uses the default JSON response parser.',
  ],
}

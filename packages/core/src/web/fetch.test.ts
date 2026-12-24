import { expect, test } from 'test'

import { FetchRequest } from './fetch'

test('fetch sends records as JSON and leaves native request bodies intact', async () => {
  const request = new FetchRequest({
    url: 'https://example.org/items',
    method: 'POST',
    body: 'default',
    transport: async (url, init) =>
      new Response(await new Request(url, init).text()),
    getResult: (response) => response.text(),
    getInit: (body?: Record<string, number> | BodyInit) => ({ body }),
  })

  expect(await request.fetch({ id: 1 })).toBe('{"id":1}')
  const json = JSON.stringify({ id: 1 })
  expect(await request.fetch(json)).toBe(json)
  expect(await request.fetch('text')).toBe('text')
  expect(await request.fetch(new URLSearchParams({ q: 'a' }))).toBe('q=a')
  expect(await request.fetch()).toBe('default')
})

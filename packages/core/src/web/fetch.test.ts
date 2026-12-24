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

test('fetch accepts JSON media types with parameters', async () => {
  const request = new FetchRequest({
    url: 'https://example.org/items',
    transport: async () =>
      new Response('42', {
        headers: { 'Content-Type': 'Application/JSON; charset=utf-8' },
      }),
  })

  expect(await request.fetch()).toBe(42)
})

test('fetch rejects a different media type with the same prefix', async () => {
  const request = new FetchRequest({
    url: 'https://example.org/items',
    transport: async () =>
      new Response('42', { headers: { 'Content-Type': 'application/jsonp' } }),
  })

  await expect(request.fetch()).rejects.toThrow('Expected Content-Type')
})

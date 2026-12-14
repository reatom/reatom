import { beforeEach, expect, test, vi } from 'test'

import { computed } from '../core'
import { wrap } from '../methods'
import { reatomIndexPagination } from '../primitives/reatomIndexPagination'
import { reatomLinkedList } from '../primitives/linkedList'
import { withPagination } from '../primitives/withPagination'
import { noop, sleep } from '../utils'
import { urlAtom } from '../web/url'
import { reatomRoute } from './route'

beforeEach(() => {
  urlAtom.routes = {}
  window.history.replaceState({}, '', '/')
})

const pageCodec = {
  decode: ({ page = '1' }: { page?: string }) => {
    const index = Number(page)
    if (!Number.isSafeInteger(index) || index < 1)
      throw new Error('Invalid page')
    return { page: index }
  },
  encode: ({ page }: { page: number }) => ({ page: String(page) }),
}

test('parent owns the dataset while history selects resident numeric pages', async () => {
  const fetch = vi.fn(async ({ position }: { position: number }) => ({
    items: [{ id: position }],
    total: 1000,
  }))
  const create = vi.fn(() =>
    reatomLinkedList((item: { id: number }) => item, 'logs').extend(
      withPagination(reatomIndexPagination(1), fetch, (item) => item.id),
    ),
  )
  const source = reatomRoute({
    path: 'sources/:sourceId/logs',
    async loader() {
      return create()
    },
  })
  const route = source.reatomRoute({
    search: pageCodec,
    async loader({ page }) {
      const list = await wrap(source.loader())
      const nodes = await wrap(list.pagination.seek(page))
      return { list, nodes }
    },
  })
  const rendered = computed(() => route.loader.data(), 'rendered')
  const stop = rendered.subscribe(noop, noop)
  route.go({ sourceId: 'production', page: 128 })
  const initial = await wrap(route.loader())
  await wrap(initial.list.pagination.after())
  route.go({ sourceId: 'production', page: 129 })
  expect((await wrap(route.loader())).list).toBe(initial.list)
  expect(create).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledTimes(2)
  await wrap(vi.waitFor(() => expect(window.location.search).toBe('?page=129')))
  window.history.back()
  await wrap(
    new Promise<void>((resolve) =>
      window.addEventListener('popstate', () => resolve(), { once: true }),
    ),
  )
  const back = await wrap(route.loader())
  expect(route()?.page).toBe(128)
  expect(back.nodes[0]).toBe(initial.nodes[0])
  window.history.forward()
  await wrap(
    new Promise<void>((resolve) =>
      window.addEventListener('popstate', () => resolve(), { once: true }),
    ),
  )
  expect((await wrap(route.loader())).list).toBe(initial.list)
  expect(route()?.page).toBe(129)
  expect(fetch).toHaveBeenCalledTimes(2)
  stop()
})

test('route departure cancels a pending target even when the provider ignores its signal', async () => {
  let finish!: (page: { items: { id: number }[]; total: number }) => void
  const source = reatomRoute({
    path: 'logs',
    async loader() {
      return reatomLinkedList((item: { id: number }) => item, 'logs').extend(
        withPagination(
          reatomIndexPagination(1),
          async () =>
            await new Promise<{ items: { id: number }[]; total: number }>(
              (resolve) => {
                finish = resolve
              },
            ),
          (item) => item.id,
        ),
      )
    },
  })
  const route = source.reatomRoute({
    search: pageCodec,
    async loader({ page }) {
      const list = await wrap(source.loader())
      await wrap(list.pagination.seek(page))
      return list
    },
  })
  route.go({ page: 128 })
  const stop = route.loader.subscribe(noop, noop)
  const list = await wrap(source.loader())
  const pending = route.loader().catch(noop)
  await wrap(sleep(0))
  urlAtom.go('/elsewhere')
  await wrap(sleep(0))
  finish({ items: [{ id: 128 }], total: 1000 })
  await wrap(pending)
  expect(list.array()).toEqual([])
  stop()
})

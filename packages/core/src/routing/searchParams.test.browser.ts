import { beforeEach, describe, expect, test, vi } from 'test'

import { action } from '../core'
import { atom } from '../core/atom'
import { wrap } from '../methods'
import { reatomBoolean } from '../primitives/reatomBoolean'
import { sleep } from '../utils'
import { onEvent } from '../web/onEvent'
import { urlAtom } from '../web/url'
import { searchParamsAtom, withSearchParams } from './searchParams'

beforeEach(() => {
  urlAtom.routes = {}
  if (window.location.pathname !== '/') {
    window.history.replaceState({}, '', '/')
  }
})

test('syncFromSource', async () => {
  history.replaceState({}, '', '/?test1=1')

  const syncMock = urlAtom.sync.set(() => vi.fn())

  expect([...urlAtom().searchParams.keys()]).toEqual(['test1'])
  expect(Object.keys(searchParamsAtom())).toEqual(['test1'])

  expect(syncMock).toHaveBeenCalledTimes(0)

  searchParamsAtom.set('test2', '1')

  expect(syncMock).toHaveBeenCalledTimes(1)
  expect(Object.keys(searchParamsAtom())).toEqual(['test1', 'test2'])
  expect(urlAtom().search).contains('test1=1')

  const url = new URL(urlAtom().href)
  url.searchParams.set('test', '2')
  urlAtom.syncFromSource(url)

  expect(syncMock).toHaveBeenCalledTimes(1)
  expect(urlAtom().search).toContain('test=2')

  searchParamsAtom.set('test', '3')

  await wrap(sleep())

  expect(syncMock).toHaveBeenCalledTimes(2)
  expect(urlAtom().search).toContain('test=3')
})

test('lens path', async () => {
  const testAtom = searchParamsAtom.lens('test', {
    parse: (value = '1') => Number(value),
    path: '/results',
  })

  testAtom.subscribe()

  urlAtom.go('/results?test=2')

  await wrap(sleep())

  expect(testAtom()).toBe(2)

  testAtom.set((state) => state + 1)

  await wrap(sleep())

  expect(urlAtom().search).toBe('?test=3')

  urlAtom.go('/results/some')

  await wrap(sleep())

  expect(testAtom()).toBe(1)

  testAtom.set((state) => state + 1)

  await wrap(sleep())

  expect(testAtom()).toBe(2)
  expect(urlAtom().pathname).toBe('/results/some')

  expect(urlAtom().search).toBe('')

  urlAtom.go('/results')

  await wrap(sleep())

  expect(urlAtom().pathname).toBe('/results')
})

test('lens path wildcard', async () => {
  const testAtom = atom(1).extend(
    withSearchParams('test', {
      parse: (value = '1') => Number(value),
      path: '/results/*',
    }),
  )

  testAtom.subscribe()

  urlAtom.go('/results')

  await wrap(sleep())

  expect(urlAtom().pathname).toBe('/results')

  testAtom.set(2)

  await wrap(sleep())

  expect(urlAtom().search).toBe('?test=2')

  urlAtom.go('/results/some')

  await wrap(sleep())

  expect(urlAtom().pathname).toBe('/results/some')
  expect(urlAtom().search).toBe('?test=2')

  testAtom.set(3)

  await wrap(sleep())

  expect(urlAtom().search).toBe('?test=3')

  urlAtom.go('/some')

  await wrap(sleep())

  expect(testAtom()).toBe(1)
  expect(urlAtom().pathname).toBe('/some')

  urlAtom.go('/results')

  await wrap(sleep())

  expect(urlAtom().pathname).toBe('/results')

  testAtom.set(2)

  await wrap(sleep())

  expect(urlAtom().search).toBe('?test=2')
})

test('batched atom writes update every search param', async () => {
  history.replaceState({}, '', '/?f=24&n=2.8&tier=classic')

  const focal = atom(50, 'focal').extend(
    withSearchParams('f', {
      parse: (value) => (value === undefined ? 50 : Number(value)),
      serialize: (value) => (value === 50 ? undefined : String(value)),
      replace: true,
    }),
  )
  const fNumber = atom(1.4, 'fNumber').extend(
    withSearchParams('n', {
      parse: (value) => (value === undefined ? 1.4 : Number(value)),
      serialize: (value) => (value === 1.4 ? undefined : String(value)),
      replace: true,
    }),
  )
  const tier = atom('modern', 'tier').extend(
    withSearchParams('tier', {
      parse: (value = 'modern') => value,
      serialize: (value) => (value === 'modern' ? undefined : value),
      replace: true,
    }),
  )

  focal.subscribe()
  fNumber.subscribe()
  tier.subscribe()

  await wrap(sleep())

  expect(focal()).toBe(24)
  expect(fNumber()).toBe(2.8)
  expect(tier()).toBe('classic')

  action(() => {
    focal.set(50)
    fNumber.set(1.4)
    tier.set('modern')
  })()

  await wrap(sleep())

  expect(focal()).toBe(50)
  expect(fNumber()).toBe(1.4)
  expect(tier()).toBe('modern')
  expect(urlAtom().search).toBe('')

  action(() => {
    focal.set(85)
    fNumber.set(1.4)
    tier.set('flagship')
  })()

  await wrap(sleep())

  expect(focal()).toBe(85)
  expect(fNumber()).toBe(1.4)
  expect(tier()).toBe('flagship')
  expect(urlAtom().search).toBe('?f=85&tier=flagship')
})

test('search reset', async () => {
  const testAtom = atom<number | undefined>(undefined).extend(
    withSearchParams('test', {
      parse: (value) => (value === undefined ? undefined : Number(value)),
      serialize: (value) =>
        value === undefined ? undefined : value.toString(),
    }),
  )

  testAtom.subscribe()

  urlAtom.go('/results?test=2')

  await wrap(sleep())

  expect(testAtom()).toBe(2)

  testAtom.set(undefined)

  await wrap(sleep())

  expect(urlAtom().search).toBe('')
  expect(urlAtom().pathname).toBe('/results')
})

test('back navigation with omitted false search param', async () => {
  history.replaceState({}, '', '/')

  const open = reatomBoolean(false, 'open').extend(
    withSearchParams('open', {
      parse: (raw) => (raw ? Boolean(Number(raw)) : false),
      serialize: (state) => (state ? '1' : undefined),
    }),
  )

  open.subscribe()

  await wrap(sleep())

  expect(open()).toBe(false)
  expect(urlAtom().search).toBe('')

  open.setTrue()

  await wrap(sleep())

  expect(open()).toBe(true)
  expect(urlAtom().search).toBe('?open=1')
  // `sync` pushes the history entry in a timeout; going back earlier pops
  // whatever entry came before this test
  await wrap(vi.waitFor(() => expect(location.search).toBe('?open=1')))

  const popstate = onEvent(window, 'popstate')
  history.back()
  await wrap(popstate)

  expect(open()).toBe(false)
  expect(urlAtom().search).toBe('')
})

test('inactive subpath should not affect mutated atoms', async () => {
  urlAtom.go('/some?test=10')

  const testAtom = atom(1).extend(
    withSearchParams('test', {
      parse: (value = '1') => Number(value),
      path: '/some',
    }),
  )

  testAtom.subscribe()
  await wrap(sleep())
  expect(testAtom()).toBe(10)

  urlAtom.go('/other?test=2')
  await wrap(sleep())
  expect(testAtom()).toBe(1)
  expect(urlAtom().pathname).toBe('/other')
  expect(urlAtom().search).toBe('?test=2')

  testAtom.set(123)
  await wrap(sleep())
  expect(testAtom()).toBe(123)
  expect(urlAtom().pathname).toBe('/other')
  expect(urlAtom().search).toBe('?test=2')

  urlAtom.go('/other?test=3')
  await wrap(sleep())
  expect(testAtom()).toBe(123)
  expect(urlAtom().pathname).toBe('/other')
  expect(urlAtom().search).toBe('?test=3')
})

test.each([undefined, '/list'])(
  'a write after a navigation is not lost when nobody reads the atom (path: %s)',
  async (path) => {
    const filter = atom('').extend(withSearchParams('filter', { path }))
    expect(filter()).toBe('')

    urlAtom.go('/list')
    await wrap(sleep())
    filter.set('new')
    await wrap(sleep())
    expect(filter()).toBe('new')
    expect(urlAtom().search).toBe('?filter=new')
  },
)

test('each write gets to the URL when nobody reads the atom', async () => {
  const filter = atom('').extend(withSearchParams('filter'))
  for (const value of ['a', 'b', 'c']) {
    filter.set(value)
    await wrap(sleep())
    expect(urlAtom().search).toBe(`?filter=${value}`)
  }
})

test('an unread write does not come back after the URL drops it', async () => {
  const filter = atom('').extend(withSearchParams('filter', { path: '/list' }))
  urlAtom.go('/list')
  await wrap(sleep())
  filter.set('new')
  await wrap(sleep())

  urlAtom.go('/list')
  await wrap(sleep())
  expect(filter()).toBe('')
  expect(urlAtom().searchParams.get('filter')).not.toBe('new')
})

describe.each(['subscribed', 'read', 'unread'])(
  'a navigation after a write in one tick wins (%s atom)',
  (kind) => {
    test.each([
      ['/in?page=7', undefined],
      ['/in?page=007', undefined],
      ['/in?page=2', undefined],
      ['/in', undefined],
      ['/in?page=7', '/in'],
      ['/in?page=2', '/in'],
    ])('to %s, path: %s', async (href, path) => {
      const pushes: Array<string> = []
      urlAtom.go('/start?page=2')
      await wrap(sleep())
      urlAtom.sync.set(() => (url) => pushes.push(url.pathname + url.search))
      const page = atom(1).extend(
        withSearchParams('page', { parse: (value = '1') => +value, path }),
      )
      if (kind === 'subscribed') page.subscribe()
      if (kind === 'read') page()

      page.set(3)
      urlAtom.go(href)
      await wrap(sleep())
      expect(pushes).toEqual([href])
    })
  },
)

test('several unread writes and reads in one tick get to the URL once', async () => {
  const pushes: Array<string> = []
  urlAtom.sync.set(() => (url) => pushes.push(url.search))
  const filter = atom('').extend(withSearchParams('filter'))
  filter.set('a')
  filter.set('b')
  expect(filter()).toBe('b')
  await wrap(sleep())
  expect(urlAtom().search).toBe('?filter=b')
  expect(pushes).toEqual(['?filter=b'])
})

describe.each(['subscribed', 'read', 'unread'])(
  'a write and a change of another param in one tick (%s atoms)',
  (kind) => {
    const setup = () => {
      urlAtom.go('/list?filter=a&sort=up')
      const filter = atom('', 'filter').extend(withSearchParams('filter'))
      const page = atom('', 'page').extend(withSearchParams('page'))
      for (const each of [filter, page]) {
        if (kind === 'subscribed') each.subscribe(() => {})
        if (kind === 'read') each()
      }
      return { filter, page }
    }
    const params = () => Object.fromEntries(urlAtom().searchParams)

    test('a set and a delete of another param, both orders', async () => {
      for (const isFirst of [true, false]) {
        const { filter } = setup()
        await wrap(sleep())
        if (isFirst) filter.set('b')
        searchParamsAtom.set('sort', 'down')
        if (!isFirst) filter.set('b')
        await wrap(sleep())
        expect(filter()).toBe('b')
        expect(params()).toMatchObject({ filter: 'b', sort: 'down' })

        if (isFirst) filter.set('c')
        searchParamsAtom.del('sort')
        if (!isFirst) filter.set('c')
        await wrap(sleep())
        expect(filter()).toBe('c')
        expect(params()).toMatchObject({ filter: 'c' })
        expect(params()).not.toHaveProperty('sort')
      }
    })

    test('two atoms, both orders', async () => {
      for (const isFirst of [true, false]) {
        const { filter, page } = setup()
        await wrap(sleep())
        if (isFirst) filter.set('b')
        page.set('1')
        if (!isFirst) filter.set('b')
        await wrap(sleep())
        expect(params()).toMatchObject({ filter: 'b', page: '1', sort: 'up' })
      }
    })

    test('a later write of the same param wins', async () => {
      const { filter } = setup()
      await wrap(sleep())
      filter.set('b')
      searchParamsAtom.set('filter', 'c')
      await wrap(sleep())
      expect(filter()).toBe('c')
      expect(params()).toMatchObject({ filter: 'c' })
    })
  },
)

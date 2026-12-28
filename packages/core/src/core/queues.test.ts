import { expect, test, vi } from 'test'

import { effect } from '../methods'
import { _enqueue, action, atom, context, notify } from './'

test('a nested notify does not repeat the running subscriber', () => {
  const first = atom(0, 'first')
  const second = atom(0, 'second')
  const seen: string[] = []
  first.subscribe((value) => {
    if (!value) return
    seen.push('first')
    if (seen.length === 1) {
      second.set(1)
      notify()
      seen.push('returned')
    }
  })
  second.subscribe((value) => {
    if (value) seen.push('second')
  })

  first.set(1)
  notify()
  expect(seen).toEqual(['first', 'second', 'returned'])
})

test('a nested notify delivers the final selection once and last', () => {
  const refresh = atom(false, 'refresh')
  const select = action((id: number) => id, 'select')
  const seen: number[] = []
  const active = effect(() => {
    if (refresh()) select(2)
  })
  select.subscribe((id) => {
    if (id === 2) select(3)
  })
  select.subscribe((id) => {
    seen.push(id)
    if (seen.length === 1) notify()
  })

  select(1)
  refresh.set(true)
  notify()
  active.unsubscribe()

  expect(seen.at(-1)).toBe(3)
  expect(seen.filter((id) => id === 3)).toHaveLength(1)
})

test('nested notify drains remaining work in priority order, even after an error', () => {
  const calls: string[] = []
  const error = new Error('test')
  const report = vi.spyOn(console, 'error').mockImplementation(() => {})
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    let nested = false
    _enqueue(() => {
      calls.push('compute')
      if (nested) return
      nested = true
      _enqueue(() => {
        calls.push('hook')
        throw error
      }, 'hook')
      notify()
      calls.push('returned')
      _enqueue(() => calls.push('last'), 'effect')
    }, 'compute')
    _enqueue(() => calls.push('next'), 'compute')
    _enqueue(() => calls.push('cleanup'), 'cleanup')
    _enqueue(() => calls.push('effect'), 'effect')
    notify()
    expect(calls).toEqual([
      'compute',
      'hook',
      'next',
      'cleanup',
      'effect',
      'returned',
      'last',
    ])
    expect(report).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledWith(error)
  } finally {
    report.mockRestore()
    log.mockRestore()
  }
})

test('nested notification in another context has its own queues', () => {
  const other = context.start()
  const calls: string[] = []
  other.run(() => _enqueue(() => calls.push('other'), 'effect'))
  _enqueue(() => {
    calls.push('first')
    other.run(notify)
  }, 'effect')
  _enqueue(() => calls.push('second'), 'effect')
  notify()
  expect(calls).toEqual(['first', 'other', 'second'])
})

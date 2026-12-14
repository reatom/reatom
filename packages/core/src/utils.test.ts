import { expect, test } from 'test'

import { isDeepEqual, isShallowEqual, mockRandom, toStringKey } from './utils'

test('toStringKey is stable for the same mutable object reference', () => {
  let nextRandom = 0
  const restoreRandom = mockRandom(() => ++nextRandom)
  const params = { a: 1 }

  try {
    expect(toStringKey(params, false)).toBe(toStringKey(params, false))
  } finally {
    restoreRandom()
  }
})

test('isDeepEqual handles shared references symmetrically', () => {
  const shared = { value: 1 }
  const withSharedReferences = { x: shared, y: shared }
  const withDuplicatedReferences = { x: { value: 1 }, y: { value: 1 } }

  expect(isDeepEqual(withSharedReferences, withDuplicatedReferences)).toBe(true)
  expect(isDeepEqual(withDuplicatedReferences, withSharedReferences)).toBe(true)
})

test('equality compares promises by reference', () => {
  const first = Promise.resolve(1)
  const second = Promise.resolve(1)
  for (const equal of [isShallowEqual, isDeepEqual]) {
    expect(equal(first, first)).toBe(true)
    expect(equal(first, second)).toBe(false)
    expect(equal(second, first)).toBe(false)
  }
})

test('isDeepEqual compares nested promises by reference', () => {
  const first = Promise.resolve(1)
  const second = Promise.resolve(1)
  for (const container of [
    (request: Promise<number>) => ({ nested: { request } }),
    (request: Promise<number>) => [request],
    (request: Promise<number>) => new Map([['request', request]]),
    (request: Promise<number>) => new Set([request]),
  ]) {
    expect(isDeepEqual(container(first), container(first))).toBe(true)
    expect(isDeepEqual(container(first), container(second))).toBe(false)
  }
})

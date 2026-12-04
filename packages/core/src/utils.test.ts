import { createContext, runInContext } from 'node:vm'
import { expect, test } from 'test'

import { AtomInitState, isAtomInitState } from './core'
import { abortVar, ReatomAbortController } from './methods'
import {
  isAbortController,
  isDate,
  isDeepEqual,
  isError,
  isMap,
  isPromise,
  isRegExp,
  isReatomAbortController,
  isSet,
  mockRandom,
  toStringKey,
} from './utils'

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

test('isPromise', () => {
  let promise = Promise.resolve(1)
  let foreignPromise = {
    then() {},
    [Symbol.toStringTag]: 'Promise',
  }

  expect(isPromise(promise)).toBe(true)
  expect(foreignPromise instanceof Promise).toBe(false)
  expect(isPromise(foreignPromise)).toBe(true)
  expect(isPromise({ then() {} })).toBe(false)
  expect(isPromise(null)).toBe(false)

  let realmPromise = runInContext('Promise.resolve(1)', createContext())
  expect(realmPromise instanceof Promise).toBe(false)
  expect(isPromise(realmPromise)).toBe(true)
})

test('isError accepts Error subclasses', () => {
  expect(isError(new Error('x'))).toBe(true)
  expect(isError(new TypeError('x'))).toBe(true)
  expect(isError({ message: 'x' })).toBe(false)
})

test('isAtomInitState', () => {
  let initState = new AtomInitState(() => 1)

  expect(isAtomInitState(initState)).toBe(true)
  expect(isAtomInitState({ initState: () => 1 })).toBe(false)
})

test('isReatomAbortController distinguishes AbortController', () => {
  let native = new AbortController()
  let reatom = new ReatomAbortController('test')

  expect(isAbortController(native)).toBe(true)
  expect(isAbortController(reatom)).toBe(true)
  expect(isReatomAbortController(native)).toBe(false)
  expect(isReatomAbortController(reatom)).toBe(true)

  let assigned = abortVar.set(native)
  expect(isReatomAbortController(assigned)).toBe(true)
})

test('isMap and isSet', () => {
  expect(isMap(new Map())).toBe(true)
  expect(isMap([])).toBe(false)
  expect(isSet(new Set())).toBe(true)
  expect(isSet([])).toBe(false)
})

test('isDate and isRegExp', () => {
  expect(isDate(new Date())).toBe(true)
  expect(isDate('2020-01-01')).toBe(false)
  expect(isRegExp(/a/)).toBe(true)
  expect(isRegExp('a')).toBe(false)
})

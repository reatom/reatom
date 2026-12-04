import { createContext, runInContext } from 'node:vm'
import { expect, test } from 'test'

import { abortVar, ReatomAbortController } from '../methods'
import {
  AtomInitState,
  isAbortController,
  isAtomInitState,
  isDate,
  isElement,
  isError,
  isMap,
  isPromise,
  isRegExp,
  isReatomAbortController,
  isSet,
  top,
} from './'

test('root type guards match the exported helpers', () => {
  let { root } = top()

  expect(root.isPromise).toBe(isPromise)
  expect(root.isError).toBe(isError)
  expect(root.isMap).toBe(isMap)
  expect(root.isSet).toBe(isSet)
  expect(root.isDate).toBe(isDate)
  expect(root.isRegExp).toBe(isRegExp)
  expect(root.isAbortController).toBe(isAbortController)
  expect(root.isReatomAbortController).toBe(isReatomAbortController)
  expect(root.isAtomInitState).toBe(isAtomInitState)
  expect(root.isElement).toBe(isElement)
})

test('root.isPromise', () => {
  let { root } = top()
  let promise = Promise.resolve(1)
  let foreignPromise = {
    then() {},
    [Symbol.toStringTag]: 'Promise',
  }

  expect(root.isPromise(promise)).toBe(true)
  expect(foreignPromise instanceof Promise).toBe(false)
  expect(root.isPromise(foreignPromise)).toBe(true)
  expect(root.isPromise({ then() {} })).toBe(false)
  expect(root.isPromise(null)).toBe(false)

  let realmPromise = runInContext('Promise.resolve(1)', createContext())
  expect(realmPromise instanceof Promise).toBe(false)
  expect(root.isPromise(realmPromise)).toBe(true)
})

test('root.isError accepts Error subclasses', () => {
  let { root } = top()

  expect(root.isError(new Error('x'))).toBe(true)
  expect(root.isError(new TypeError('x'))).toBe(true)
  expect(root.isError({ message: 'x' })).toBe(false)
})

test('root.isAtomInitState', () => {
  let { root } = top()
  let initState = new AtomInitState(() => 1)

  expect(root.isAtomInitState(initState)).toBe(true)
  expect(root.isAtomInitState({ initState: () => 1 })).toBe(false)
})

test('root.isReatomAbortController distinguishes AbortController', () => {
  let { root } = top()
  let native = new AbortController()
  let reatom = new ReatomAbortController('test')

  expect(root.isAbortController(native)).toBe(true)
  expect(root.isAbortController(reatom)).toBe(true)
  expect(root.isReatomAbortController(native)).toBe(false)
  expect(root.isReatomAbortController(reatom)).toBe(true)

  let assigned = abortVar.set(native)
  expect(root.isReatomAbortController(assigned)).toBe(true)
})

test('root.isMap and root.isSet', () => {
  let { root } = top()

  expect(root.isMap(new Map())).toBe(true)
  expect(root.isMap([])).toBe(false)
  expect(root.isSet(new Set())).toBe(true)
  expect(root.isSet([])).toBe(false)
})

test('root.isDate and root.isRegExp', () => {
  let { root } = top()

  expect(root.isDate(new Date())).toBe(true)
  expect(root.isDate('2020-01-01')).toBe(false)
  expect(root.isRegExp(/a/)).toBe(true)
  expect(root.isRegExp('a')).toBe(false)
})

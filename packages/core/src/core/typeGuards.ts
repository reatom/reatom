export let isPromise = <T = unknown>(value: unknown): value is Promise<T> =>
  value instanceof Promise ||
  Object.prototype.toString.call(value) === '[object Promise]'

export let isError = (value: unknown): value is Error => value instanceof Error

export let isMap = <Key = unknown, Value = unknown>(
  value: unknown,
): value is Map<Key, Value> => value instanceof Map

export let isSet = <Value = unknown>(value: unknown): value is Set<Value> =>
  value instanceof Set

export let isDate = (value: unknown): value is Date => value instanceof Date

export let isRegExp = (value: unknown): value is RegExp =>
  value instanceof RegExp

export let isAbortController = (value: unknown): value is AbortController =>
  value instanceof AbortController

export let isReatomAbortController = (
  value: unknown,
): value is AbortController & { spawned: boolean; name: string } =>
  isAbortController(value) &&
  typeof (value as { spawned?: unknown }).spawned === 'boolean'

export let isElement = (value: unknown): value is Element =>
  typeof Element !== 'undefined' && value instanceof Element

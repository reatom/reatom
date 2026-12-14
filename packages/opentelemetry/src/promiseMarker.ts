// Shared by lean/strict capture sessions and telemetry instances. Weak keys
// preserve identity without retaining application promises or their results.
const ids = new WeakMap<object, number>()
let counter = 0

export const promiseMarker = (promise: object): string => {
  let id = ids.get(promise)
  if (id === undefined) ids.set(promise, (id = ++counter))
  return `[Promise#${id}]`
}

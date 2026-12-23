// Shared by the generators. No import of Node, so it also runs in a browser.
export const random = (seed) => {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (max) => Math.floor(next() * max),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** `weights` is `{ name: weight }`. */
    weighted(weights) {
      const entries = Object.entries(weights)
      let left = next() * entries.reduce((sum, [, weight]) => sum + weight, 0)
      for (const [name, weight] of entries)
        if ((left -= weight) < 0) return name
      return entries.at(-1)[0]
    },
  }
}

/** Real macrotask: all microtasks and the queues of Reatom are done after it. */
export const settle = () =>
  new Promise((resolve) =>
    globalThis.setImmediate ? setImmediate(resolve) : setTimeout(resolve, 0),
  )

export class Mismatch extends Error {}
export const show = (value) =>
  typeof value === 'string'
    ? value
    : JSON.stringify(value, (_, v) =>
        typeof v === 'number' && !Number.isFinite(v)
          ? String(v)
          : v === undefined
            ? 'undefined'
            : v,
      )
export const same = (what, actual, expected) => {
  const [a, b] = [show(actual), show(expected)]
  if (a !== b) throw new Mismatch(`${what}: ${a}, expected ${b}`)
}

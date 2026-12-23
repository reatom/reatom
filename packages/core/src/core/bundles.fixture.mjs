// Usage: node bundles.fixture.mjs <first bundle> <second bundle>
// Loads two bundles into one page-like realm and mixes their atoms.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const load = (path) =>
  path.endsWith('.cjs')
    ? createRequire(import.meta.url)(path)
    : import(pathToFileURL(path).href)

const first = await load(process.argv[2])
const second = await load(process.argv[3])
assert.notEqual(first.atom, second.atom)
assert.equal(first.STACK, second.STACK)

for (const [a, b] of [
  [first, second],
  [second, first],
]) {
  const count = a.atom(1, 'count')
  const double = b.computed(() => count() * 2, 'double')
  const sum = a.computed(() => double() + count(), 'sum')

  // read and write without subscriptions
  assert.equal(sum(), 3)
  b._set(count, 2)
  assert.equal(sum(), 6)

  // subscribe to the mixed graph and update it from both bundles
  const seen = []
  const unsubscribe = sum.subscribe((value) => seen.push(value))
  count.set(3)
  b.notify()
  b.action(() => count.set(4), 'setFour')()
  a.notify()
  assert.deepEqual(seen, [6, 9, 12])
  assert.ok(b.isConnected(count))
  unsubscribe()
  assert.ok(!b.isConnected(count))
}

// only one bundle starts one more context
const count = first.atom(1, 'count')
const double = second.computed(() => count() * 2, 'double')
count.set(2)
assert.equal(double(), 4)
first.context.start(() => {
  assert.equal(double(), 2)
  count.set(5)
  assert.equal(double(), 10)
})
assert.equal(double(), 4)

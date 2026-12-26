import assert from 'node:assert/strict'
import { test } from 'node:test'

import { FrameBudget } from '../src/view/quality.ts'

const feed = (budget: FrameBudget, gap: number, frames: number) => {
  for (let i = 0; i < frames; i++) budget.sample(gap)
  return budget.step
}

test('quality drops under load, then recovers one step at a time', () => {
  const b = new FrameBudget()
  assert.equal(feed(b, 27, 90), 2)
  assert.equal(feed(b, 17, 315), 2)
  assert.equal(feed(b, 17, 45), 1)
  assert.equal(feed(b, 17, 360), 0)
  assert.equal(feed(b, 17, 900), 0)
})

test('a failed upgrade increases the next wait and a good one clears it', () => {
  const b = new FrameBudget()
  feed(b, 26, 45)
  assert.equal(feed(b, 17, 360), 0)
  assert.equal(feed(b, 26, 45), 1)
  assert.equal(feed(b, 17, 360), 1)
  assert.equal(feed(b, 17, 360), 0)
  feed(b, 17, 225)
  feed(b, 26, 45)
  assert.equal(feed(b, 17, 360), 0)
})

test('a steady 30 Hz cap restores detail, but a slower device still gets relief', () => {
  const b = new FrameBudget()
  assert.equal(feed(b, 1000 / 30, 90), 2)
  assert.equal(feed(b, 1000 / 30, 450), 0)
  assert.equal(feed(b, 40, 450), 4)
  assert.equal(feed(b, 17, 1440), 0)
})

test('pauses and single hitches cannot lower quality or trigger a retry', () => {
  const b = new FrameBudget()
  for (let i = 0; i < 10; i++) {
    feed(b, 100, 1)
    feed(b, 17, 44)
  }
  assert.equal(b.step, 0)
  feed(b, 23, 45)
  feed(b, 17, 315)
  b.sample(30000)
  assert.equal(feed(b, 17, 90), 1)
})

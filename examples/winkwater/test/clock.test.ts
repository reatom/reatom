import assert from 'node:assert/strict'
import { test } from 'node:test'

import { passes, spring, unfold } from '../src/view/clock.ts'

test('a late petal waits, eases open and stays open until a restart', () => {
  const petal = (t: number) => unfold(t, 0.48, 0.62)
  assert.equal(petal(0.48), 0)
  assert.ok(petal(0.635) < 0.25)
  assert.ok(Math.abs(petal(0.79) - 0.5) < 1e-9)
  assert.ok(petal(0.945) > 0.75)
  assert.equal(petal(1.1), 1)
  assert.equal(petal(12), 1)
  assert.equal(petal(-1), 0)
})

test('a moment comes exactly once, for every length of a frame', () => {
  for (const at of [0.15, 0.36, 0.5, 1.15, 1.7, 2.4]) {
    for (let ms = 1; ms <= 50; ms++) {
      for (const dt of [ms / 1000, 1 / (ms + 10)]) {
        let [time, count] = [0, 0]
        while (time < 3) {
          time += dt
          count += Number(passes(time, dt, at))
        }
        assert.equal(count, 1, `${at} s with frames of ${dt} s`)
      }
    }
  }
})

test('a moment comes exactly once, for frames of mixed length', () => {
  // The old comparison loses the moment here: the clock stops at 0.15 s.
  const lengths = [0.05, 0.0167, 0.0167, 0.0333, 0.0333]
  let [time, count] = [0, 0]
  for (let i = 0; time < 1; i++) {
    const dt = lengths[i % lengths.length]
    time += dt
    count += Number(passes(time, dt, 0.15))
  }
  assert.equal(count, 1)
})

test('a spring comes to the same place for every length of a frame', () => {
  const run = (dt: number, time: number) => {
    let now: [number, number] = [0, 0]
    for (let i = 0; i < Math.round(time / dt); i++) now = spring(now, 1, 11, dt)
    return now[0]
  }
  for (const time of [0.1, 0.2, 0.5])
    assert.ok(Math.abs(run(0.001, time) - run(0.05, time)) < 1e-9)
  assert.ok(Math.abs(spring([0, 0], 1, 11, 10)[0] - 1) < 1e-9)
  // It never goes too far.
  for (let i = 1, now: [number, number] = [0, 0]; i < 200; i++) {
    now = spring(now, 1, 11, 0.016)
    assert.ok(now[0] <= 1)
  }
})

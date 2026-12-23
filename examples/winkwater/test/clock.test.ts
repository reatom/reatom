import assert from 'node:assert/strict'
import { test } from 'node:test'

import { passes } from '../src/view/clock.ts'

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

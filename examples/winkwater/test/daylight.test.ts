import assert from 'node:assert/strict'
import { test } from 'node:test'

import { daylight } from '../src/view/daylight.ts'

test('the last two gardens share a night and end at the first sunrise', () => {
  const [dusk, night] = daylight('bloom', false)
  const [start, sunrise] = daylight('mega', false)
  assert.deepEqual(start, night)
  assert.equal(night.disc, 'moon')
  assert.ok(night.light.power < dusk.light.power)
  assert.ok(night.light.power < sunrise.light.power)
  assert.equal(sunrise.disc, 'sun')
  assert.deepEqual(sunrise, daylight('stem', false)[0])
})

test('calm mode keeps the same sky in every garden', () => {
  const calm = daylight('', true)
  for (const id of ['stem', 'pipe', 'bloom', 'mega']) {
    assert.deepEqual(daylight(id, true), calm)
    assert.notDeepEqual(daylight(id, false), calm)
  }
  for (const state of calm) assert.equal(state.disc, undefined)
})

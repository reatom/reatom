import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Matrix4, Quaternion, Vector3 } from 'three'

import { bamboo } from '../src/levels/bamboo.ts'
import { stream } from '../src/levels/stream.ts'
import { Tracks } from '../src/view/tracks.ts'

const turn = new Quaternion()
const offset = new Vector3(0.1, 0, 0.2)

test('a wet sole stays on the lift, dries and clears on restart', () => {
  const tracks = new Tracks()
  const tile = bamboo.blocks.findIndex((b) => b.part === 'bamboo')
  tracks.stamp(bamboo, tile, offset, turn)
  const matrix = new Matrix4()
  for (const y of [0.5, 1, 3.5]) {
    tracks.update(0.2, (id) => {
      assert.equal(id, tile)
      return new Vector3(1, y, 0)
    })
    tracks.mesh.getMatrixAt(0, matrix)
    assert.ok(
      new Vector3()
        .setFromMatrixPosition(matrix)
        .distanceTo(new Vector3(1.1, y + 0.004, 0.2)) < 1e-5,
    )
  }
  tracks.update(3, () => assert.fail('dry prints need no floor'))
  assert.equal(tracks.mesh.visible, false)
  tracks.stamp(bamboo, tile, offset, turn)
  tracks.reset()
  tracks.update(0, () => assert.fail('prints from the previous garden'))
  assert.equal(tracks.mesh.count, 0)
  tracks.dispose()
})

test('only stones under the sole get wet, including both sides of a seam', () => {
  const tracks = new Tracks()
  stream.blocks.forEach((b, id) => {
    if (b.type !== 'p' || b.part) tracks.stamp(stream, id, offset, turn)
  })
  tracks.stamp(bamboo, 0, new Vector3(1, 0, 0), turn)
  tracks.update(0, () => assert.fail('not a stone under the sole'))
  for (const i of [0, 1])
    tracks.stamp(bamboo, i, new Vector3(0.5 - i, 0, 0), turn)
  tracks.update(0, (i) => new Vector3(i, 0, 0))
  const a = new Matrix4(),
    b = new Matrix4()
  assert.equal(tracks.mesh.count, 2)
  tracks.mesh.getMatrixAt(0, a)
  tracks.mesh.getMatrixAt(1, b)
  assert.ok(a.equals(b))
  tracks.dispose()
})

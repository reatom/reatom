import type { Point, Stair } from './board'

// A stair is a solid wedge in one cell, from the horizontal plane at
// p.y to a single inclined top (low edge p.y, high edge p.y + 1).
// A flat block occupies the unit cell immediately below its top.
export function cell([x, y, z]: Point, dir?: Point) {
  if (![x, y, z].every(Number.isSafeInteger))
    throw Error('Expected integer tile coordinates')
  const bottom = dir ? y : y - 1
  const top: number[][] = []
  const base: number[][] = []
  for (const dx of [-1, 1])
    for (const dz of [-1, 1]) {
      const h = dir ? (1 + dx * dir[0] + dz * dir[2]) / 2 : 1
      // Double the coordinates projected onto the y=0 plane.
      const u = 2 * (x - bottom) + dx,
        v = 2 * (z - bottom) + dz
      base.push([u, v])
      top.push([u - 2 * h, v - 2 * h])
    }
  return { x, bottom, z, surface: bounds(top), body: bounds([...top, ...base]) }
}

// Separating axes for the projected convex polygons. Edges come from
// X, Z, verticals, or one of the two non-degenerate stair slopes.
const axes = [
  [1, 0],
  [0, 1],
  [1, -1],
  [1, -2],
  [2, -1],
]
export function bounds(vertices: number[][]) {
  return axes.map(([a, b]) => {
    const values = vertices.map(([u, v]) => a * u + b * v)
    return [Math.min(...values), Math.max(...values)]
  })
}

export function occlusion(
  points: Point[],
  stairs: Map<number, Stair>,
  solids: Point[],
) {
  const nodes = points.map((p, i) => {
    const stair = stairs.get(i)
    return cell(stair?.p ?? p, stair?.dir)
  })
  const blockers = [...nodes, ...solids.map((p) => cell(p))]
  const hidden = new Set<number>()
  const flats = new Set<string>()
  for (const [i, node] of nodes.entries()) {
    const stair = stairs.get(i)
    if (stair) {
      // A slope rising toward the camera projects to a line.
      if (stair.dir[0] + stair.dir[2] > 0) hidden.add(i)
    } else {
      const key = [node.x - node.bottom, node.z - node.bottom].join(',')
      if (flats.has(key)) throw Error('Ambiguous tops at ' + key)
      flats.add(key)
    }
    for (const b of blockers) {
      // Along a camera ray all three coordinates increase. Distinct unit
      // cells thus have fixed depth order wherever their images overlap.
      if (b === node || b.x < node.x || b.z < node.z || b.bottom < node.bottom)
        continue
      if (!stair && b.bottom === node.bottom) continue
      if (
        node.surface.every(
          ([lo, hi], k) => lo < b.body[k][1] && hi > b.body[k][0],
        )
      ) {
        hidden.add(i)
        break
      }
    }
  }
  return hidden
}

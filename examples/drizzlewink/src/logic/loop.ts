import { offset, type Board, type Point } from './board'
import { bounds, cell } from './occlusion'

// Only the structural proof can follow a tower side. Never add these
// links to the board that Wink uses for walking.
export function structure(board: Board) {
  const links = board.edges.map(
    (edges, i) =>
      new Map(
        edges.map(({ to, exit, entry }) => {
          const approach = offset(exit, board.points[i], -1)
          const departure = offset(board.points[to], entry, -1)
          return [to, offset(approach, departure, 1)]
        }),
      ),
  )
  const landings = new Map<string, number>()
  const cubes = new Set(board.solids.map((p) => p.join()))
  const blockers = board.solids.map((p) => cell(p))
  for (const [id, p] of board.points.entries()) {
    const stair = board.stairs.get(id)
    blockers.push(cell(stair?.p ?? p, stair?.dir))
    if (stair) continue
    cubes.add(p.join())
    if (!board.hidden.has(id)) landings.set(p.join(), id)
  }
  for (const from of landings.values()) {
    const [x, y, z] = board.points[from]
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
    ]) {
      for (let h = 1; cubes.has([x, y - h + 1, z].join()); h++) {
        const bottom = y - h
        // Four corners of the +X or +Z face in doubled screen coordinates.
        const u = 2 * (x - bottom) + dx,
          v = 2 * (z - bottom) + dz
        const face = bounds([
          [u - dz, v - dx],
          [u + dz, v + dx],
          [u - dz - 2, v - dx - 2],
          [u + dz - 2, v + dx - 2],
        ])
        if (
          blockers.some(
            (b) =>
              b.x >= x + dx &&
              b.z >= z + dz &&
              b.bottom >= bottom &&
              face.every(
                ([lo, hi], i) => lo < b.body[i][1] && hi > b.body[i][0],
              ),
          )
        )
          break
        const to = landings.get([x + dx, bottom, z + dz].join())
        if (to === undefined) continue
        if (h >= 2) {
          links[from].set(to, [dx, -h, dz])
          links[to].set(from, [-dx, h, -dz])
        }
        break
      }
    }
  }
  return links
}

// Compare accumulated 3D displacements along two paths to one node.
export function impossibleLoop(board: Board) {
  const links = structure(board)
  const paths = new Map<number, { route: number[]; shift: Point }>()
  for (const root of board.points.keys()) {
    if (paths.has(root) || board.hidden.has(root)) continue
    paths.set(root, { route: [root], shift: [0, 0, 0] })
    const queue = [root]
    for (const from of queue) {
      const { route, shift } = paths.get(from)!
      for (const [to, step] of links[from]) {
        const next = offset(shift, step, 1)
        const previous = paths.get(to)
        if (!previous) {
          paths.set(to, { route: [...route, to], shift: next })
          queue.push(to)
          continue
        }
        const displacement = offset(next, previous.shift, -1)
        if (displacement.some(Boolean)) {
          let common = 0
          while (
            route[common + 1] !== undefined &&
            route[common + 1] === previous.route[common + 1]
          )
            common++
          return {
            loop: [
              ...route.slice(common),
              ...previous.route.slice(common).reverse(),
            ],
            displacement,
          }
        }
      }
    }
  }
}

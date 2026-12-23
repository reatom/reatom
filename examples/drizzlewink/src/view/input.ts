import { onEvent } from '@reatom/core'
import { transform, type Point, type Stair } from '../logic/board'
import { clamp } from './effects'
import { lift, type Framing } from './framing'
import { up } from './route'
import type { Game, Stage } from './stage'

/** A tap this near to the drawn handle is on the handle. */
const HANDLE_MARGIN = 4
/** A tap on nothing goes to the nearest target in this distance. */
const NEAR = 24
const TAP_TRAVEL = 10
/** Inside this distance from the pivot, a small move is a large angle. */
const DEAD_ZONE = 0.45

/** The tile or solid at a point of the projection plane. */
function hit(stage: Stage, u: number, v: number) {
  const { level, board, state } = stage
  // The view ray is (x + k, k, z + k). A larger k is nearer.
  const [x, , z] = lift(u, v, 0)
  let best: { tile?: number; part?: number; top: boolean } | undefined
  let nearest = -Infinity
  const test = (
    [cx, cy, cz]: Point,
    tile?: number,
    part?: number,
    dir?: Point,
  ) => {
    const sides = Math.min(cx + 0.5 - x, cz + 0.5 - z)
    // The ray leaves a stair that rises away from the camera at its slope.
    const top = dir
      ? dir[0] + dir[2] > 0
        ? Infinity
        : (cy - 0.5 + (dir[0] ? cx - x : cz - z)) / 2
      : cy
    const enter = Math.min(sides, cy, top)
    const leave = Math.max(cx - 0.5 - x, cy - 1, cz - 0.5 - z)
    if (enter <= leave || enter <= nearest) return
    nearest = enter
    best = { tile, part, top: enter === top }
  }
  board.points.forEach((p, i) => {
    const part = level.mechanisms.findIndex((m) => m.id === board.owners[i])
    const stair = board.stairs.get(i)
    test(stair ? up(stair.p, 1) : p, i, part < 0 ? undefined : part, stair?.dir)
  })
  for (const { p } of level.solids) test(p)
  level.mechanisms.forEach((m, i) => {
    for (const p of m.solids)
      test(transform(m, p, state.poses[i]), undefined, i)
  })
  return best
}

/** CSS px from a point to the outline of a tile top, 0 inside. */
function distanceToTile(
  framing: Framing,
  [x, y, z]: Point,
  stair: Stair | undefined,
  px: number,
  py: number,
) {
  const corners = (
    [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ] as const
  ).map(([a, b]) => {
    const rise = stair ? a * stair.dir[0] + b * stair.dir[2] : 0
    return framing.toCss([x + a, y + rise, z + b])
  })
  return Math.min(
    ...corners.map(([ax, ay], i) => {
      const [bx, by] = corners[(i + 1) % 4]
      const [dx, dy] = [bx - ax, by - ay]
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))
      return Math.hypot(px - ax - t * dx, py - ay - t * dy)
    }),
  )
}

type Drag = {
  part: number
  /** Committed value. It grows without limit while a wheel turns. */
  base: number
  value: number
  angle?: number
  last: readonly [number, number]
}

/** Taps and drags on the canvas. */
export function attachInput({
  canvas,
  framing,
  target,
  invalidate,
}: {
  canvas: HTMLCanvasElement
  framing: Framing
  /** The stage and game that accept input now. */
  target: () => { stage: Stage; game: Game } | undefined
  invalidate: () => void
}) {
  let press:
    | {
        id: number
        x: number
        y: number
        stage: Stage
        part: number
        moved: boolean
      }
    | undefined
  let drag: Drag | undefined

  const local = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect()
    return [event.clientX - rect.left, event.clientY - rect.top] as const
  }

  /** The handle under the finger, or the nearest one in reach. */
  function handleNear(stage: Stage, x: number, y: number, exact: boolean) {
    const at = framing.toPlane(x, y)
    const margin = HANDLE_MARGIN / framing.scale
    let best = -1
    let nearest = NEAR
    stage.level.mechanisms.forEach((_, i) => {
      if (exact && !stage.onHandle(i, at, margin)) return
      const [hx, hy] = framing.toCss(stage.handleAt(i))
      const distance = Math.hypot(hx - x, hy - y)
      if (distance <= nearest) [best, nearest] = [i, distance]
    })
    return { handle: best, distance: nearest }
  }

  function tap(stage: Stage, game: Game, x: number, y: number) {
    if (stage.busy || game.motion()) return
    const { board, level, state } = stage
    const pull = (handle: number) => game.move(level.mechanisms[handle].id)
    const walk = (tile: number) => {
      if (tile === state.robot) stage.poke()
      else game.walk(tile)
    }
    const { handle } = handleNear(stage, x, y, true)
    if (handle >= 0) return pull(handle)
    const [potX, potY, potZ] = level.pot
    const [px, py] = framing.toCss([potX, potY + 0.35, potZ])
    if (Math.hypot(px - x, py - y) < 0.45 * framing.scale)
      return walk(level.goal)
    const found = hit(stage, ...framing.toPlane(x, y))
    if (found?.top && found.tile !== undefined && !board.hidden.has(found.tile))
      return walk(found.tile)
    let tile = -1
    let nearest = NEAR
    board.points.forEach((p, i) => {
      if (board.hidden.has(i)) return
      const distance = distanceToTile(framing, p, board.stairs.get(i), x, y)
      if (distance <= nearest) [tile, nearest] = [i, distance]
    })
    const near = handleNear(stage, x, y, false)
    if (near.handle >= 0 && near.distance < nearest) return pull(near.handle)
    if (tile >= 0) walk(tile)
  }

  function angleAt(stage: Stage, part: number, x: number, y: number) {
    const m = stage.level.mechanisms[part]
    if (m.kind !== 'turn') return
    const [wx, , wz] = lift(...framing.toPlane(x, y), m.pivot[1])
    const [dx, dz] = [wx - m.pivot[0], wz - m.pivot[2]]
    if (Math.hypot(dx, dz) < DEAD_ZONE) return
    return Math.atan2(-dz, dx) / (Math.PI / 2)
  }

  function startDrag(
    stage: Stage,
    game: Game,
    part: number,
    x: number,
    y: number,
  ) {
    const m = stage.level.mechanisms[part]
    if (!game.enabled().has(m.id)) {
      game.move(m.id)
      return
    }
    const base = m.detents[stage.state.poses[part]]
    stage.hold(part)
    drag = {
      part,
      base,
      value: base,
      last: [x, y],
      angle: angleAt(stage, part, x, y),
    }
  }

  function moveDrag(stage: Stage, x: number, y: number) {
    if (!drag) return
    const { part } = drag
    const m = stage.level.mechanisms[part]
    if (m.kind === 'turn') {
      const angle = angleAt(stage, part, x, y)
      if (angle !== undefined && drag.angle !== undefined) {
        const step = angle - drag.angle
        drag.value += step - 4 * Math.round(step / 4)
      }
      drag.angle = angle
    } else {
      const [ox, oy] = framing.toCss([0, 0, 0])
      const [ax, ay] = framing.toCss(m.axis)
      const [dx, dy] = [ax - ox, ay - oy]
      drag.value +=
        ((x - drag.last[0]) * dx + (y - drag.last[1]) * dy) /
        (dx * dx + dy * dy)
    }
    drag.last = [x, y]

    for (;;) {
      const delta = drag.value > drag.base ? 1 : -1
      const pose = stage.state.poses[part]
      const next = m.wrap ? drag.base + delta : m.detents[pose + delta]
      const step = next === undefined ? 0 : Math.abs(next - drag.base)
      const past = Math.abs(drag.value - drag.base)
      if (next === undefined || past <= step / 2) {
        // An end stop gives a little.
        stage.values[part].now =
          next === undefined
            ? drag.base + delta * 0.12 * (1 - Math.exp(-past * 2))
            : drag.value
        return
      }
      if (!stage.commit(part, delta)) {
        drag.value = drag.base + (delta * step) / 2
        stage.values[part].now = drag.base + delta * 0.12
        return
      }
      drag.base = next
    }
  }

  function end() {
    if (press && drag) press.stage.release(drag.part)
    press = undefined
    drag = undefined
    invalidate()
  }

  const cancel = (event: PointerEvent) => {
    if (press?.id === event.pointerId) end()
  }
  const listeners = [
    onEvent(canvas, 'pointerdown', (event) => {
      if (press) {
        // A second finger is not a tap.
        if (event.pointerId !== press.id) press.moved = true
        return
      }
      const current = target()
      if (!current || event.button > 0) return
      const [x, y] = local(event)
      const { stage } = current
      const under = handleNear(stage, x, y, true).handle
      const part =
        under >= 0
          ? under
          : (hit(stage, ...framing.toPlane(x, y))?.part ??
            handleNear(stage, x, y, false).handle)
      press = { id: event.pointerId, x, y, stage, part, moved: false }
      canvas.setPointerCapture(event.pointerId)
    }),
    onEvent(canvas, 'pointermove', (event) => {
      if (press?.id !== event.pointerId) return
      const current = target()
      if (current?.stage !== press.stage) return end()
      const [x, y] = local(event)
      if (!press.moved && Math.hypot(x - press.x, y - press.y) > TAP_TRAVEL) {
        press.moved = true
        const free = !current.stage.busy && !current.game.motion()
        if (press.part >= 0 && free)
          startDrag(current.stage, current.game, press.part, press.x, press.y)
      }
      // Undo or reset can take the part away from the finger.
      if (drag && !current.stage.holds(drag.part)) return end()
      if (drag) {
        moveDrag(current.stage, x, y)
        invalidate()
      }
    }),
    onEvent(canvas, 'pointerup', (event) => {
      if (press?.id !== event.pointerId) return
      const current = target()
      const { moved, stage } = press
      const [x, y] = local(event)
      end()
      if (!moved && current?.stage === stage) tap(stage, current.game, x, y)
    }),
    onEvent(canvas, 'pointercancel', cancel),
    onEvent(canvas, 'lostpointercapture', cancel),
  ]
  return {
    /** Ends a drag at the last committed detent. */
    cancel: end,
    dispose() {
      for (const unsubscribe of listeners) unsubscribe()
    },
  }
}

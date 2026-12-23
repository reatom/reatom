import * as T from 'three'
import type { Cue } from '../audio'
import {
  board as buildScene,
  project,
  type Level,
  type Point,
} from '../logic/board'
import { initial, reach, type State } from '../logic/game'
import type { reatomGame } from '../model'
import { palettes } from '../palettes'
import { buildBoard } from './board'
import { createCues } from './cues'
import { buildGhost, clamp, createEffects, ease, type Sprite } from './effects'
import { lift, type Framing } from './framing'
import { buildMeadow, buildPlant } from './plant'
import { buildRobot, REST, type Pose } from './robot'
import {
  between,
  follow,
  joins,
  near,
  openEdge,
  planWalk,
  stand,
  turnTo,
  up,
  yawOf,
  type Walk,
} from './route'

export type Game = ReturnType<typeof reatomGame>
type Motion = NonNullable<ReturnType<Game['motion']>>

const PART_MS = 320
const PAD_HEIGHT = 0.05
const FLASH_MS = 260

/** How soon the next frame is due. */
type Pace = 'fast' | 'flow' | 'slow' | 'still'

interface StageOptions {
  level: Level
  /** Without a game the stage plays its own scene. */
  game?: Game
  scene: 'play' | 'title' | 'finale'
  /** Poses of the parts in the finale. */
  solved?: readonly number[]
  framing: Framing
  onCue: (cue: Cue) => void
  reduced: () => boolean
  time: number
}

/** All objects and animations of one level. The clock is the only input. */
export function createStage({
  level,
  game,
  scene: mode,
  solved,
  framing,
  onCue,
  reduced,
  time: opened,
}: StageOptions) {
  const facing = framing.camera.quaternion
  const colors = palettes[level.n - 1]
  const finale = mode === 'finale'
  const world = new T.Scene()
  const front = new T.Scene()
  const board = buildBoard(level, colors, facing, finale)
  const plant = buildPlant(level.pot, level.flower, facing)
  const meadow = finale
    ? buildMeadow(
        level.props.flatMap(({ p, kind }) => (kind === 'great' ? [] : [p])),
        facing,
      )
    : undefined
  const robot = buildRobot(facing)
  const effects = createEffects(facing)
  const cues = createCues(effects, colors, { world, front, facing })
  world.add(board.root, plant.group)
  if (meadow) world.add(meadow.group)
  front.add(robot.root)
  if (mode === 'title')
    for (const { handle } of board.parts) handle.visible = false

  let now = opened
  let state: State = finale
    ? { robot: level.goal, poses: solved! }
    : (game?.state() ?? initial(level))
  let scene = game?.scene() ?? buildScene(level, state.poses)
  let motion: Motion | null = null
  let motionStart = 0
  let walk: Walk | undefined
  let stepped = 0
  let hintId: number | undefined
  let feedbackId = game?.feedback()?.id
  let turning: { from: number; to: number; start: number } | undefined
  let watering: number | undefined
  let bloomed = finale || !!game?.complete()
  let yaw = yawOf(bloomed ? level.goalFacing : level.startFacing)
  let poured = 0
  let wokeAt = -Infinity
  let shakeAt = -Infinity
  let hopAt = -Infinity
  let joinAt = -Infinity
  let landAt = -Infinity
  /** A figure closed, and its water starts at this node. */
  let figure: { at: number; source: number } | undefined
  /** The sound knows that a figure is closed. */
  let sounding = false
  let blinkAt = opened + 1800
  let used = false
  /** The player gave a command that the rules accepted. */
  let acted = false
  let busyUntil = 0
  let ghost: (ReturnType<typeof buildGhost> & { start: number }) | undefined
  let coach: Sprite | undefined
  const padSince = new Map<number, number>()

  const values = level.mechanisms.map((m, i) => ({
    now: m.detents[state.poses[i]],
    from: 0,
    to: 0,
    start: -Infinity,
    held: false,
    /** This drag has moved the part a detent, so Undo takes back that move. */
    dragged: false,
    /** Overshoot at the end of a turn. */
    snap: false,
    lock: m.pad === undefined || m.pad === state.robot ? 0 : 1,
  }))
  const detent = (i: number) => level.mechanisms[i].detents[state.poses[i]]
  const indexOf = (id: string) => level.mechanisms.findIndex((m) => m.id === id)
  const handleAt = (i: number, value = values[i].now) =>
    board.parts[i].handleAt(value)
  const locked = (i: number) => {
    const { pad } = level.mechanisms[i]
    return pad !== undefined && pad !== state.robot
  }
  const keepBusy = (ms: number) => {
    busyUntil = Math.max(busyUntil, now + ms)
  }

  board.seal(scene)
  let known = joins(scene)
  board.figures.check(scene, -Infinity)

  /** Ends all small gestures of Wink, so that nothing moves a walking robot. */
  function calmDown() {
    hopAt = shakeAt = wokeAt = joinAt = landAt = -Infinity
    figure = undefined
    turning = undefined
  }

  function face(to: number) {
    turning = { from: yaw, to, start: now }
    keepBusy(140)
  }

  // --- reactions -----------------------------------------------------------

  function flashJoins(fresh: (readonly [number, number])[]) {
    if (!fresh.length) return
    joinAt = now
    keepBusy(300)
    cues.join(now, scene, state.robot, fresh, reduced())
  }

  /** Tells the sound when a figure opens, and when its water starts. */
  function listen(closed: boolean) {
    if (closed === sounding) return
    sounding = closed
    const { falls } = board.figures
    if (!closed) onCue({ type: 'open' })
    else if (falls !== undefined) onCue({ type: 'ring', falls })
  }

  const moving = () => values.some((v) => v.held || v.start > -Infinity)

  /** Shows the new joins when every part has arrived. */
  function announce() {
    if (moving()) return
    const latest = joins(scene)
    const fresh = [...latest].filter(([pair]) => !known.has(pair))
    known = latest
    flashJoins(fresh.map(([, pair]) => pair))
    // The water follows the flash.
    const closed = board.figures.check(scene, now, fresh.length ? FLASH_MS : 0)
    if (!fresh.length) return
    onCue(closed ? { type: 'close', level: level.n } : { type: 'join' })
    if (!closed) return
    figure = { at: now + FLASH_MS, source: board.figures.sources[0] }
    keepBusy(FLASH_MS + 700)
  }

  /** Moves a drawn part to a value. The rules do not wait for it. */
  function glide(i: number, to: number, snap = false) {
    const value = values[i]
    if (value.held) game?.drag.set(null)
    value.held = false
    value.from = value.now
    value.to = to
    value.start = now
    value.snap = snap
    board.figures.check(undefined, now)
    keepBusy(PART_MS)
  }
  /** Returns a part to its committed detent by the short way. */
  const rest = (i: number) =>
    glide(
      i,
      level.mechanisms[i].wrap ? near(values[i].now, detent(i), 4) : detent(i),
    )

  /**
   * The part is in the hand of the player. That ends when anything else than
   * this drag changes the game, also before the next frame.
   */
  const holds = (i: number) =>
    values[i].held &&
    game?.state() === state &&
    !game.motion() &&
    (values[i].dragged || game.drag() === level.mechanisms[i].id)

  function press(pad: number, down: boolean) {
    onCue({ type: 'pad', down })
    keepBusy(520)
    padSince.set(pad, down ? now : -Infinity)
    if (!down) return
    used = true
    level.mechanisms.forEach((m, i) => {
      if (m.pad !== pad || reduced()) return
      cues.wire(now, up(level.tiles[pad], 0.1), handleAt(i))
    })
  }

  /** Shows a new committed state. A jump comes from undo or reset. */
  function settle(game: Game, jump: boolean) {
    const before = state
    state = game.state()
    scene = game.scene()
    if (jump) {
      calmDown()
      effects.clear()
      values.forEach((_, i) => {
        if (before.poses[i] !== state.poses[i]) rest(i)
      })
    }
    board.seal(scene, level.mechanisms[values.findIndex((v) => v.held)]?.id)
    if (jump) {
      known = joins(scene)
      if (!moving()) board.figures.check(scene, now)
    } else announce()

    if (before.robot !== state.robot)
      for (const pad of board.pads.keys()) {
        if (before.robot === pad) press(pad, false)
        if (state.robot === pad) press(pad, true)
      }
    if (jump) {
      if (before.robot !== state.robot) landAt = now
      if (state.robot === level.start) face(yawOf(level.startFacing))
      watering = undefined
      bloomed = game.complete()
      keepBusy(300)
    } else if (state.robot === level.goal && !bloomed) {
      watering = now
      poured = 0
      face(yawOf(level.goalFacing))
    }
  }

  function begin(next: Motion) {
    motion = next
    motionStart = now
    stepped = 0
    acted = true
    if ('walk' in next.command) {
      walk = planWalk(scene, next.route)
      return calmDown()
    }
    effects.clear()
    const { move, delta } = next.command
    const i = indexOf(move)
    const m = level.mechanisms[i]
    used = true
    glide(i, m.wrap ? detent(i) + delta : m.detents[next.after.poses[i]], true)
    board.seal(scene, m.id)
    onCue({ type: 'move', pose: next.after.poses[i] })
  }

  /** The one end of every command: walk, tap or drag. */
  function finish(done: Motion) {
    motion = null
    game!.finishMotion(done.id)
    settle(game!, false)
    if ('move' in done.command)
      onCue({
        type: 'detent',
        pose: done.after.poses[indexOf(done.command.move)],
      })
  }

  function refuse(mechanism: string) {
    onCue({ type: 'refused' })
    hopAt = now
    keepBusy(520)
    cues.refused(now, handleAt(indexOf(mechanism)))
  }

  function reject(tile: number) {
    onCue({ type: 'refused' })
    const target = scene.points[tile]
    cues.touched(now, target)
    if (tile === state.robot) return
    shakeAt = now
    keepBusy(520)
    const [u, v] = project(target)
    const [u0, v0] = project(scene.points[state.robot])
    const [dx, , dz] = lift(u - u0, v - v0, 0)
    // Wink looks along the grid, so its feet stay on the tile. On a stair it
    // looks up or down.
    const stair = scene.stairs.get(state.robot)
    const alongX = stair ? stair.dir[0] !== 0 : Math.abs(dx) > Math.abs(dz)
    face(
      alongX
        ? yawOf([Math.sign(dx) || 1, 0, 0])
        : yawOf([0, 0, Math.sign(dz) || 1]),
    )

    cues.gap(now, openEdge(scene, state.robot, tile))
  }

  function dropGhost() {
    ghost?.dispose()
    ghost = undefined
  }

  function showHint(hint: NonNullable<ReturnType<Game['hint']>>) {
    const sign = reduced() ? cues.mark : cues.drip
    if ('walk' in hint.command) {
      hint.route
        .slice(1)
        .forEach((tile, k) => sign(now + k * 130, scene.points[tile]))
      return
    }
    const { move, delta } = hint.command
    const i = indexOf(move)
    const m = level.mechanisms[i]
    const pose = state.poses[i] + delta
    sign(now, handleAt(i))
    ghost = { ...buildGhost(board.parts[i].group), start: now + 280 }
    board.parts[i].place(
      m.wrap ? detent(i) + delta : m.detents[pose],
      ghost.group,
    )
    ghost.group.visible = false
    world.add(ghost.group)
    keepBusy(1300)
  }

  function read() {
    if (!game) return
    const current = game.motion()
    if (motion && current?.id !== motion.id) {
      if ('move' in motion.command) rest(indexOf(motion.command.move))
      effects.clear()
      motion = null
    }
    values.forEach(({ held }, i) => {
      if (held && !holds(i)) rest(i)
    })
    if (game.state() !== state) settle(game, true)
    if (current && !motion) begin(current)
    const hint = game.hint()
    if (hint?.id !== hintId) {
      hintId = hint?.id
      effects.clear('hint')
      dropGhost()
      if (hint) showHint(hint)
    }
    const feedback = game.feedback()
    if (feedback?.id !== feedbackId) {
      feedbackId = feedback?.id
      effects.clear('feedback')
      if (feedback?.kind === 'refused') refuse(feedback.mechanism)
      if (feedback?.kind === 'unreachable') reject(feedback.tile)
    }
  }

  // --- animation -----------------------------------------------------------

  function blink(pose: Pose) {
    if (now > blinkAt + 180) blinkAt = now + 3000 + ((now * 7919) % 2000)
    const t = (now - blinkAt) / 90
    if (t > 0 && t < 2) pose.lid = Math.max(pose.lid, 1 - Math.abs(1 - t))
    return t > 0 && t < 2
  }

  /** Turn to the pot, pour, stand up, hop. The flower grows. */
  function water(pose: Pose) {
    if (watering === undefined) return false
    const ms = now - watering
    if (reduced()) {
      bloomed = true
      watering = undefined
      onCue({ type: 'water' })
      onCue({ type: 'flower', petals: level.flower.petals, level: level.n })
      return false
    }
    const down = ease.inOut(clamp((ms - 120) / 260))
    const back = ease.inOut(clamp((ms - 880) / 220))
    pose.tilt += ((24 * Math.PI) / 180) * (down - back)
    pose.gaze = [0, -1]
    if (ms > 1500) pose.hop += 0.15 * ease.bump((ms - 1500) / 300)
    while (poured < 5 && ms > 380 + poured * 95) {
      if (!poured) onCue({ type: 'water' })
      poured++
      robot.pose(pose)
      robot.root.updateMatrixWorld(true)
      const from = robot.nozzle()
      const [x, y, z] = up(level.pot, 0.44)
      effects.play('board', 'drop', '#5cc6e8', front, now, 230, (t, drop) => {
        drop.at(
          [
            between(from.x, x, t),
            between(from.y - 0.05, y, t * t),
            between(from.z, z, t),
          ],
          0.075,
        )
        drop.fade(1)
      })
      if (poured === 5) growAt = watering + 1100
    }
    if (ms > 2500) {
      watering = undefined
      bloomed = true
    }
    return true
  }
  let growAt = Infinity
  let sang = false

  function flower(sway: number) {
    if (watering === undefined) {
      plant.pose(bloomed ? 1 : 0, bloomed ? 1 : 0, sway, cloudGone)
      sang = false
      growAt = Infinity
      return
    }
    const ms = now - growAt
    if (ms > 0 && !sang) {
      sang = true
      onCue({ type: 'flower', petals: level.flower.petals, level: level.n })
    }
    plant.pose(
      ms > 0 ? ease.back(clamp(ms / 900)) : 0,
      ease.out(clamp((ms - 550) / 800)),
      sway * clamp(ms / 1400),
    )
  }

  /** Wordless help that waits for the first move of the player. */
  function teach() {
    if (mode !== 'play' || !game) return false
    const still = reduced()
    const age = now - opened
    const calm = !motion && !values.some((v) => v.held)
    let active = false

    if (level.n === 1) {
      const [to, from] = level.mechanisms[0].detents.map((v) => handleAt(0, v))
      const t = still ? 0.5 : (age - 1500) / 1700
      const show = calm && (still ? !acted : !used && t > 0 && t < 2)
      if (show) {
        coach ??= effects.sprite('hand', '#ffffff', front)
        const beat = t % 1
        const pull = still ? 0 : ease.inOut(clamp((beat - 0.25) / 0.45))
        coach.mesh.visible = true
        coach.at(
          [0, 1, 2].map((c) =>
            between(from[c], to[c], pull),
          ) as unknown as Point,
          1.12 - 0.12 * ease.inOut(clamp(beat / 0.2)),
        )
        coach.fade(clamp(Math.min(beat, 1 - beat) * 8))
      } else if (coach) {
        effects.remove(coach)
        coach = undefined
      }
      if (!used && age < 5000) active = true
    }
    // Once the route is open, the goal ring asks for the first walk.
    const invite =
      level.n === 1 &&
      calm &&
      used &&
      state.robot === level.start &&
      reach(scene, state.robot).has(level.goal)
    const pulse = !invite ? 0 : still ? 1 : 0.5 - 0.5 * Math.cos(now / 190)
    board.goal.scale.setScalar(1 + 0.16 * pulse)
    active ||= invite

    if (level.n === 2) {
      const { handle } = board.parts[0]
      const beat = (age - 4000) % 4000
      const wiggle = !used && calm && !still && beat > 0 && beat < 700
      handle.rotation.y = wiggle
        ? ((6 * Math.PI) / 180) * Math.sin((beat / 700) * 4 * Math.PI)
        : 0
      handle.scale.setScalar(still && !acted ? 1.15 : 1)
      active ||= wiggle
    }
    return active && !still
  }

  function moveParts() {
    let active = false
    level.mechanisms.forEach((m, i) => {
      const value = values[i]
      const t = clamp((now - value.start) / (reduced() ? 120 : PART_MS))
      if (!value.held && value.start > -Infinity) {
        const curve =
          m.kind === 'turn' && value.snap && !reduced()
            ? ease.back(t, 1)
            : ease.out(t)
        value.now = between(value.from, value.to, curve)
        active = true
        if (t === 1) {
          value.start = -Infinity
          const mine =
            motion && 'move' in motion.command && motion.command.move === m.id
          if (mine) finish(motion!)
          else {
            board.seal(scene)
            announce()
          }
          value.now = detent(i)
        }
      }
      active ||= value.held
      board.parts[i].place(value.now)

      // A pad wakes its handle after the dots have arrived.
      const since = padSince.get(m.pad ?? -1) ?? -Infinity
      const target = locked(i) ? 1 : now - since < 260 && !reduced() ? 1 : 0
      const next = value.lock + clamp(target - value.lock, -0.12, 0.12)
      value.lock = reduced() ? target : next
      active ||= value.lock !== target
      const rhythm = calling(m.pad)
      board.parts[i].lock(value.lock * (1 - 0.55 * rhythm))
    })
    for (const [tile, mesh] of board.pads) {
      const [x, y, z] = level.tiles[tile]
      const sunk = state.robot === tile && !motion?.route.length
      const h = y + (sunk ? -PAD_HEIGHT + 0.01 : 0)
      const gap = h - mesh.position.y
      const near = reduced() || Math.abs(gap) < 0.004
      mesh.position.set(x, near ? h : mesh.position.y + gap * 0.3, z)
      active ||= !near
      const size = 1 + 0.1 * calling(tile)
      mesh.scale.set(size, 1, size)
      active ||= !used && mode === 'play' && !reduced()
    }
    return active
  }
  /**
   * 0 to 1: a pad that was never used and its handle pulse together. Without
   * motion both stay large and bright.
   */
  const calling = (pad?: number) =>
    pad === undefined || used || padSince.size || mode !== 'play'
      ? 0
      : reduced()
        ? 1
        : 0.5 - 0.5 * Math.cos((now - opened) / 320)

  /** Wink looks at the nearest handle that it can use, or at the goal. */
  function look(): readonly [number, number] {
    const eye = project(up(scene.points[state.robot], 0.8))
    const active = level.mechanisms.findIndex(
      (m, i) =>
        values[i].held ||
        (motion && 'move' in motion.command && motion.command.move === m.id),
    )
    let best: readonly [number, number] = [0, 0]
    let distance = Infinity
    level.mechanisms.forEach((_, i) => {
      if (active >= 0 ? active !== i : locked(i)) return
      const [u, v] = project(handleAt(i))
      const d = [u - eye[0], v - eye[1]] as const
      if (Math.hypot(...d) < distance) [distance, best] = [Math.hypot(...d), d]
    })
    if (distance === Infinity) {
      const [u, v] = project(scene.points[level.goal])
      best = [u - eye[0], v - eye[1]]
    }
    return best
  }

  /** The first pose of the title drawer that opens a route to the goal. */
  function findJoin() {
    const [{ detents }] = level.mechanisms
    for (const [pose, value] of detents.entries()) {
      const joined = buildScene(level, [pose])
      const route = reach(joined, level.start).get(level.goal)
      if (!route) continue
      const [across, home] = [route, route.toReversed()].map((way) => ({
        way,
        walk: planWalk(joined, way),
      }))
      return { apart: scene, joined, across, home, from: detent(0), value }
    }
    throw Error('The title level has no route')
  }
  const title = mode === 'title' ? findJoin() : undefined

  /** Wink looks at two planters, blinks, and they are one. */
  function playTitle(
    pose: Pose,
    { apart, joined, across, home, from, value }: NonNullable<typeof title>,
  ) {
    const still = reduced()
    const t = still ? 0 : (now - opened) % 10400
    const next = t < 2070 || t > 8300 ? apart : joined
    if (scene !== next) {
      scene = next
      board.seal(scene)
      if (scene === joined) {
        onCue({ type: 'join' })
        flashJoins([...joins(scene).values()])
      }
    }
    const slide =
      ease.inOut(clamp((t - 1750) / 320)) - ease.inOut(clamp((t - 8300) / 420))
    values[0].now = between(from, value, slide)
    board.parts[0].place(values[0].now)
    // The eye is closed while the drawer moves.
    pose.lid =
      ease.inOut(clamp((t - 1450) / 160)) * ease.inOut(clamp((2200 - t) / 180))
    pose.gaze = t < 900 ? [0.2, 0.1] : t < 3000 ? [1, -0.6] : [0, 0]
    if (t <= 2500) return !still

    // Across, a look at the player, and back.
    const back = t >= 6200
    const [leave, turn] = back ? [6200, 7600] : [2500, 4900]
    const start = yawOf(level.startFacing)
    const player = yawOf([0, 0, 1])
    const { way, walk } = back ? home : across
    const { end } = follow(
      joined,
      pose,
      way,
      walk,
      t - leave,
      back ? player : start,
      still,
    )
    if (t > leave + walk.total)
      pose.yaw = turnTo(end, back ? start : player, (t - turn) / 300)
    return true
  }

  /** The clouds rain on Wink, and all flowers of the garden open. */
  let cloudGone = 0
  function playFinale(pose: Pose) {
    const still = reduced()
    const ms = still ? 1e5 : now - opened
    pose.yaw = turnTo(yawOf(level.goalFacing), yawOf([1, 0, 1]), ms / 200)
    pose.tilt =
      -0.16 *
      ease.inOut(clamp((ms - 200) / 400)) *
      (1 - ease.inOut(clamp((ms - 2000) / 500)))
    pose.gaze = ms < 2600 ? [0, 1] : [0, 0.25]
    pose.flower = ms > 1500 ? ease.back(clamp((ms - 1500) / 1100)) : 0
    if (ms > 2500) pose.hop = 0.15 * ease.bump((ms - 2500) / 320)
    const sway = still
      ? 0
      : Math.sin(now / 900) * 0.06 * clamp((ms - 2600) / 900)
    pose.sway = sway
    pose.twist = sway * 1.5
    cloudGone = ease.inOut(clamp((ms - 200) / 900))
    board.props.greet(
      0.6 + 0.4 * ease.back(clamp((ms - 600) / 1100)),
      sway * 0.6,
    )
    meadow?.pose((i) => ease.back(clamp((ms - 500 - i * 120) / 700)), sway)
    return ms < 4200
  }

  function frame(time: number): Pace {
    const before = now
    now = time
    read()
    const still = reduced()
    let fast = moveParts()
    const pose: Pose = { ...REST, at: scene.points[state.robot], gaze: look() }

    if (turning) {
      const t = (now - turning.start) / 120
      yaw = turnTo(turning.from, turning.to, t)
      if (t >= 1) turning = undefined
    }
    pose.yaw = yaw

    if (motion?.route.length && walk) {
      fast = true
      const { route } = motion
      const ms = now - motionStart
      const { walked, end } = follow(scene, pose, route, walk, ms, yaw, still)
      // In eighths of a tile: an edge is 4, a tile centre is 8. A stair has
      // one footfall for each tread. The first one replaces the edge.
      while (stepped < Math.floor(walked * 8)) {
        stepped++
        const stop = Math.round(stepped / 8)
        const stair = walk.stairs[stop]
        const edge = stepped % 8 === 4
        if (stair ? stepped % 2 : edge)
          onCue({
            type: 'step',
            joint:
              (edge || stepped % 8 === 5) && walk.edges[stop - 1].projected,
            stair: stair && (stair.climbs ? 1 : -1),
          })
        if (
          !still &&
          stepped % 4 === 0 &&
          board.figures.isWet(route[stepped >> 3])
        )
          cues.splash(now, pose.at)
      }
      if (ms >= walk.total) {
        yaw = end
        finish(motion)
        pose.at = scene.points[state.robot]
      }
    } else stand(pose, scene, state.robot)
    if (title) fast = playTitle(pose, title) || fast
    if (finale) fast = playFinale(pose) || fast
    fast = water(pose) || fast

    if (!still) {
      if (mode !== 'title') fast = blink(pose) || fast
      pose.breath = 0.5 - 0.5 * Math.cos(((now - opened) / 2400) * 2 * Math.PI)
      if (motion && 'move' in motion.command) {
        // Wink leans toward the part that moves.
        const [u] = pose.gaze
        pose.tilt +=
          0.052 *
          ease.bump((now - motionStart) / PART_MS) *
          (u < 0 === Math.sin(yaw) - Math.cos(yaw) < 0 ? 1 : -1)
      }
      const shake = (now - shakeAt - 120) / 360
      if (shake > 0 && shake < 1)
        pose.twist = ((8 * Math.PI) / 180) * Math.sin(shake * 4 * Math.PI)
      const hop = (now - hopAt) / 260
      if (hop < 1) pose.hop += 0.06 * ease.bump(hop)
      const poke = (now - wokeAt) / 300
      if (poke < 1) pose.hop += 0.12 * ease.bump(poke)
      const land = (now - landAt) / 200
      if (land < 1) pose.size = 0.75 + 0.25 * ease.back(clamp(land))
      if (figure) {
        // Wink looks along the first water.
        const [u, v] = project(scene.points[figure.source])
        const [u0, v0] = project(up(scene.points[state.robot], 0.8))
        const age = now - figure.at
        if (age > 0) pose.gaze = [u - u0, v - v0]
        const cheer = age / 400
        if (cheer > 0 && cheer < 1) {
          pose.hop += 0.08 * ease.bump(cheer)
          pose.surprise = 1 + 0.15 * ease.bump(cheer)
        }
        if (age > 700) figure = undefined
      }
      const joy = (now - joinAt) / 260
      if (joy < 1) pose.surprise = 1 + 0.16 * ease.bump(joy)
    }
    if (now - hopAt < 500) pose.gaze = [0, -1]
    robot.pose(pose)
    flower(bloomed && !still ? 0.03 * Math.sin(now / 1100) : 0)

    if (ghost) {
      // Without motion the ghost stays until the hint ends.
      const t = still ? 0.5 : (now - ghost.start) / 900
      ghost.group.visible = t > 0
      ghost.fade(0.5 * clamp(Math.min(t, 1 - t) * 6))
      if (t > 1) dropGhost()
    }
    fast = teach() || fast
    fast = effects.frame(now) || fast
    const passing = motion?.route.length && !still ? pose.at : undefined
    fast = board.props.frame(passing, now - before) || fast
    const flow = board.figures.frame(now, still)
    listen(board.figures.sources.length > 0)
    if (fast || flow === 'fast' || motion || now < busyUntil) return 'fast'
    if (flow) return flow
    return still ? 'still' : 'slow'
  }

  return {
    world,
    front,
    level,
    frame,
    get board() {
      return scene
    },
    get state() {
      return state
    },
    get busy() {
      return !!motion || watering !== undefined
    },
    get effects() {
      return effects.size
    },
    get water() {
      return board.figures.levels
    },
    values,
    holds,
    handleAt,
    /** Centre of a tile or handle in the committed pose. Null if hidden. */
    targetAt(target: number | string) {
      if (typeof target === 'number') {
        const { points, hidden } = game?.scene() ?? scene
        return hidden.has(target) ? null : (points[target] ?? null)
      }
      const i = indexOf(target)
      if (i < 0 || mode === 'title') return null
      const { poses } = game?.state() ?? state
      return handleAt(i, level.mechanisms[i].detents[poses[i]])
    },
    /** The drawn position of Wink in normalized device coordinates. */
    robotOnScreen: () =>
      robot.root.getWorldPosition(new T.Vector3()).project(framing.camera),
    onHandle: (i: number, at: readonly [number, number], margin: number) =>
      board.parts[i].onHandle(values[i].now, at, margin),
    poke() {
      wokeAt = now
      blinkAt = now
      keepBusy(320)
    },
    hold(i: number) {
      effects.clear()
      values[i].held = true
      values[i].dragged = false
      game?.drag.set(level.mechanisms[i].id)
      values[i].start = -Infinity
      board.figures.check(undefined, now)
      board.seal(scene, level.mechanisms[i].id)
    },
    /** The player dragged a part past the middle between two detents. */
    commit(i: number, delta: -1 | 1) {
      game!.move(level.mechanisms[i].id, delta)
      const next = game!.motion()
      if (!next) return false
      used = acted = true
      values[i].dragged = true
      game!.drag.set(null)
      finish(next)
      return true
    },
    /** Lets go of a part. It moves to its committed detent. */
    release(i: number) {
      if (values[i].held) rest(i)
    },
    dispose() {
      listen(false)
      dropGhost()
      if (coach) effects.remove(coach)
      effects.dispose()
      board.dispose()
      plant.dispose()
      meadow?.dispose()
      robot.dispose()
    },
  }
}
export type Stage = ReturnType<typeof createStage>

import { wrap } from '@reatom/core'
import * as THREE from 'three'

import type { Part } from '../../lanternfold/src/engine/build.ts'
import {
  add,
  type Dir,
  DIRS,
  type Mover,
  normalize,
  type PlacedSpot,
  route,
  scale,
  type Vec,
} from '../../lanternfold/src/engine/world.ts'
import { Beads } from '../../lanternfold/src/view/beads.ts'
import { glowTexture, makeLamp } from '../../lanternfold/src/view/lamp.ts'
import { notchesOf } from '../../lanternfold/src/view/gesture.ts'
import { Mesher, partGeometry, place } from '../../lanternfold/src/view/mesh.ts'
import { Robot } from '../../lanternfold/src/view/robot.ts'
import { SkyLights } from '../../lanternfold/src/view/skylights.ts'
import {
  blockMaterial,
  setMood,
  setOwnTones,
  shared,
  skyMaterial,
} from '../../lanternfold/src/view/shader.ts'
import type { TurnGame } from './model.ts'
import { directionOf, type Look, placeBlocks, turnBy } from './views.ts'

const v3 = (v: Vec) => new THREE.Vector3(...v)
const Y = new THREE.Vector3(0, 1, 0)

export interface TurnEvents {
  onJoin?: () => void
  onPart?: () => void
  onNo?: () => void
  onPet?: () => void
  onNotch?: (value: number) => void
  onLand?: () => void
}

/**
 * A gate at the end of a path. It stands in the way until the path goes on. So
 * a floor that only lies behind another one never looks like a way.
 */
interface EndMark {
  index: number
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  /** 0 is a closed gate, 1 is a line of light in the floor. */
  open: number
}

/** Something rigid on the screen. */
interface Piece {
  part: Part
  model?: TurnGame['parts'][number]
  object: THREE.Group
  /** Pose on the screen. It runs after the value of the model. */
  live: number
  /** The axis of a turn, or the middle of the floor of a lift. */
  middle: THREE.Vector3
  /** From the middle to the farthest tile. */
  wide: number
}

interface Pull {
  piece: Piece
  /** Where the finger wants the part. The part itself stops at its ends. */
  from: number
  angle: number
  /** Height of the finger along the axis. */
  high: number
  notch: number
}

/** Draws one level and turns it under the finger. */
export class TurnStage {
  readonly robot = new Robot()
  private readonly canvas: HTMLCanvasElement
  private readonly events: TurnEvents
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly world = new THREE.Group()
  private readonly camera = new THREE.OrthographicCamera(
    -5,
    5,
    5,
    -5,
    -200,
    400,
  )
  private readonly material = blockMaterial()
  private readonly lamp = new THREE.Group()
  private readonly lampLight: THREE.Mesh
  private readonly glow: THREE.Sprite
  private readonly marker: THREE.Mesh<
    THREE.RingGeometry,
    THREE.MeshBasicMaterial
  >
  private markerLife = 0
  private game: TurnGame | null = null
  private ends: EndMark[] = []
  private pieces: Piece[] = []
  /** Bent arrows at the wheels. They stay on the side of the viewer. */
  private arrows: THREE.Mesh[] = []
  private readonly raycaster = new THREE.Raycaster()
  /** The camera as it is drawn. It follows the model without a jump. */
  private look: Look = { yaw: 0, pitch: 35 }
  private readonly middle = new THREE.Vector3()
  private reach = 5
  private rise = 3
  private width = 1
  private height = 1
  private zoom = 40
  private facing = new THREE.Vector3(1, 0, 0)
  private flash = 0
  private readonly beads = new Beads()
  /** Between two gates that are close to each other on the screen. */
  private readonly thread = new Beads()
  private threadKey = ''
  /** The camera moves slowly at the beginning of a level. */
  private slow = false
  /** Where the camera rests after a win. */
  private restYaw: number | null = null
  private readonly lights = new SkyLights()
  private lastView: number | null = null
  /** Seconds since nobody plays. */
  private rest = 0
  private climb = 0
  private trail: number[] = []
  private trailTime = -1
  private readonly spark: THREE.Sprite
  moon = 1
  private press: {
    id: number
    x: number
    y: number
    startX: number
    startY: number
    far: boolean
    grab: { piece: Piece; point: THREE.Vector3 } | null
    pull: Pull | null
  } | null = null

  constructor(canvas: HTMLCanvasElement, events: TurnEvents = {}) {
    this.canvas = canvas
    this.events = events
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    })
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.autoClear = false
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMaterial())
    sky.frustumCulled = false
    sky.renderOrder = -10
    this.robot.material.transparent = true
    setOwnTones()

    const { post, light } = makeLamp(0.24)
    this.lampLight = light
    this.lamp.add(post, light)
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.glow.renderOrder = 5
    this.spark = new THREE.Sprite(this.glow.material.clone())
    this.spark.scale.setScalar(1.1)
    this.spark.renderOrder = 5
    this.spark.visible = false
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.36, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }),
    )
    this.marker.renderOrder = 4
    this.scene.add(
      sky,
      this.world,
      this.robot.root,
      this.lamp,
      this.glow,
      this.spark,
      this.marker,
      this.beads.group,
      this.thread.group,
      this.lights.group,
    )

    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.cancel)
    canvas.addEventListener('lostpointercapture', this.cancel)
  }

  load(game: TurnGame) {
    this.clear()
    this.game = game
    const { level } = game
    const { still } = game.scene()
    setMood(level.mood)
    shared.uLit.value = 0
    shared.uFoldOn.value = 0
    shared.uMist.value = -60
    shared.uCall.value = 0

    this.pieces = level.groups.map((part): Piece => {
      const object = new THREE.Group()
      const add3 = (geometry: THREE.BufferGeometry) => {
        const mesh = new THREE.Mesh(geometry, this.material)
        mesh.frustumCulled = false
        object.add(mesh)
      }
      add3(partGeometry(part))
      add3(this.kerbs(game, part.id))
      if (part.mover?.kind === 'turn') add3(wheel(part.mover.pivot!))
      this.world.add(object)
      const model = game.parts.find((p) => p.id === part.id)
      const floors = part.blocks.filter((b) => b.walk).map((b) => b.at)
      const middle = v3(part.mover?.pivot ?? middleOf(floors))
      const wide = Math.max(
        ...floors.map(([x, , z]) => Math.hypot(x - middle.x, z - middle.z)),
      )
      return { part, model, object, live: model?.value() ?? 0, middle, wide }
    })

    this.frame(game)

    this.arrows = this.pieces.flatMap((piece) => {
      const { mover } = piece.part
      if (!mover) return []
      const mesh = new THREE.Mesh(
        mover.kind === 'turn' ? bentArrow() : longArrow(piece.wide),
        ARROW,
      )
      mesh.position.copy(piece.middle).y += WHEEL_LOW
      mesh.userData.y = mesh.position.y
      mesh.frustumCulled = false
      // A wheel stays where it is, but the arrow of a lift goes along.
      ;(mover.kind === 'turn' ? this.world : piece.object).add(mesh)
      return mesh
    })
    this.ends = level.ends.map(({ at, out, group }, index): EndMark => {
      const d = DIRS[out]
      // Its origin is the floor, so it sinks when it gets lower.
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(
          d[0] ? 0.1 : 0.76,
          1,
          d[2] ? 0.1 : 0.76,
        ).translate(0, 0.5, 0),
        new THREE.MeshBasicMaterial(),
      )
      mesh.position.copy(v3(add(add(at, d, 0.44), [0, 0.501, 0])))
      const home = this.pieces.find((p) => p.part.id === group)
      ;(home?.object ?? this.world).add(mesh)
      return { index, mesh, open: 0 }
    })

    this.facing.copy(v3(DIRS[level.start.look ?? '+x']))
    this.lastView = null
    this.flash = 0
    this.markerLife = 0
    this.press = null
    this.look = level.opening ?? game.seen().look
    this.slow = !!level.opening
    game.glide.set(this.slow)
    this.resize()
    this.update(0)
  }

  /**
   * The smallest round space for the whole level, also with moved parts. The
   * level turns in it, so nothing ever leaves the screen at the sides.
   */
  private frame({ level, compiled, states }: TurnGame) {
    const cells = states.flatMap((state) =>
      placeBlocks(compiled, level, state).map(
        ({ min, max }) => scale(add(min, max), 0.5) as Vec,
      ),
    )
    const floors = this.game!.scene().still.spots.filter((s) => s.normal[1] > 0)
    const heights = floors.map((s) => s.center[1])
    const { middle } = this
    middle.set(0, (Math.min(...heights) + Math.max(...heights)) / 2, 0)
    const away = ([x, , z]: Vec) => Math.hypot(x - middle.x, z - middle.z)
    // A step to the farthest cell, and every step is smaller.
    for (let i = 1; i < 300; i++) {
      const far = cells.reduce((a, b) => (away(b) > away(a) ? b : a))
      middle.x += (far[0] - middle.x) / (i + 1)
      middle.z += (far[2] - middle.z) / (i + 1)
    }
    this.reach = Math.max(...cells.map(away))
    this.rise = Math.max(...heights) - middle.y
  }

  /** Low walls on every side that never joins. An end has none. */
  private kerbs({ level, scene }: TurnGame, group: string) {
    const { still } = scene()
    const mesh = new Mesher()
    for (const { spot, active } of still.spots) {
      if (!active || spot.group !== group) continue
      if (spot.kind === 'stair') cheeks(mesh, spot.block.at, spot.block.up!)
      if (spot.kind !== 'face') continue
      // In the coordinates of the part, so they go along with it.
      spot.ports.forEach((port, i) => {
        if (still.edges[spot.id]!.some((e) => e.out === i)) return
        const isEnd = level.ends.some(
          (e) =>
            e.at.join() === spot.block.at.join() &&
            DIRS[e.out].join() === port.out.join(),
        )
        if (isEnd) return
        const [dx, , dz] = port.out
        const [x, y, z] = add(port.mid, port.out, -0.055)
        mesh.box(
          [x - (dx ? 0.055 : 0.5), y, z - (dz ? 0.055 : 0.5)],
          [x + (dx ? 0.055 : 0.5), y + 0.13, z + (dz ? 0.055 : 0.5)],
          1,
        )
      })
    }
    return mesh.build()
  }

  private clear() {
    this.world.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
    })
    for (const { mesh } of this.ends) mesh.material.dispose()
    this.ends = []
    this.pieces = []
    this.world.clear()
    this.beads.clear()
    this.thread.clear()
    this.threadKey = ''
    this.restYaw = null
    this.lights.clear()
  }

  resize() {
    this.release()
    this.width = this.canvas.clientWidth || 1
    this.height = this.canvas.clientHeight || 1
    this.renderer.setSize(this.width, this.height, false)
    this.renderer.getDrawingBufferSize(shared.uScreen.value)
    // The same zoom from every side, so only the finger moves the picture.
    const { reach, rise } = this
    const across = this.width / (reach * 2 + 1.5)
    // Seen from above and from the side, with a tower and the rock below.
    // Room for the buttons. On a lying phone they are at the side.
    const buttons = this.width > this.height ? 24 : 150
    const up = (this.height - buttons) / (Math.hypot(reach, rise) * 2 + 2.5)
    this.zoom = Math.min(80, across, up)
    this.aim(this.look)
  }

  private aim(look: Look) {
    const { camera, zoom } = this
    camera.left = -this.width / 2 / zoom
    camera.right = this.width / 2 / zoom
    camera.top = this.height / 2 / zoom
    camera.bottom = -this.height / 2 / zoom
    camera.position
      .copy(this.middle)
      .addScaledVector(v3(directionOf(look)), 100)
    camera.up.copy(Y)
    camera.lookAt(this.middle)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    shared.uUp.value.copy(Y).applyQuaternion(camera.quaternion)
    shared.uPan.value.set(look.yaw / 60, look.pitch / 90)
  }

  // ------------------------------------------------------------------- input

  private local(event: PointerEvent) {
    const box = this.canvas.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  private readonly down = wrap((event: PointerEvent) => {
    if (!this.game || this.press) return
    this.canvas.setPointerCapture?.(event.pointerId)
    const { x, y } = this.local(event)
    const grab = this.pick(x, y)
    this.press = {
      id: event.pointerId,
      x,
      y,
      startX: x,
      startY: y,
      far: false,
      grab,
      pull: null,
    }
    this.game.held.setTrue()
  })

  /** The finger on a part moves the part. Everywhere else it turns the scene. */
  private readonly move = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    const { x, y } = this.local(event)
    const dx = x - press.x
    const dy = y - press.y
    // A small slide is still a tap.
    if (!press.far && Math.hypot(dx, dy) < 9) return
    // A lift goes up and down. A swipe to the side means the scene.
    const lift = press.grab?.piece.part.mover!.kind === 'slide'
    if (!press.far && lift) {
      const { mover, value } = press.grab!.piece.model!
      const next = normalize(mover, value() - Math.sign(dy))
      // At the end of its way there is nothing to pull: also the scene.
      if (Math.abs(dx) > Math.abs(dy) || next === value()) {
        press.grab = null
      }
    }
    press.far = true
    if (press.grab) {
      const { piece, point } = press.grab
      if (!press.pull) {
        // The robot finishes its step first.
        if (game.step()) {
          game.target.set(null)
          press.x = x
          press.y = y
          return
        }
        if (!game.mayPull(piece.model!)) {
          this.release()
          this.events.onNo?.()
          this.robot.no()
          return
        }
        game.target.set(null)
        piece.model!.shown.set(null)
        const high = point.y - this.pivotOf(piece).y
        const turns = piece.part.mover!.kind === 'turn'
        press.pull = {
          piece,
          from: piece.live,
          high,
          angle: turns ? this.angleAt(piece, press.x, press.y, high) : 0,
          notch: normalize(piece.part.mover!, Math.round(piece.live)),
        }
      }
      this.pullTo(press.pull, x, y, dx, dy)
    } else {
      game.glide.setFalse()
      const { width } = this
      game.turn((-dx / width) * SWIPE_YAW, (dy / width) * SWIPE_PITCH)
    }
    press.x = x
    press.y = y
  })

  private readonly up = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    this.release()
    if (press.pull) {
      const { piece } = press.pull
      const { x, y } = this.local(event)
      const swipe = Math.hypot(x - press.startX, y - press.startY)
      const model = piece.model!
      game.pullPart(model, notchesOf(piece.live - model.value(), swipe))
    } else if (!press.far) this.tap(press.x, press.y)
  })

  private readonly cancel = wrap((event: PointerEvent) => {
    if (this.press?.id === event.pointerId) this.release()
  })

  /**
   * The way of a finger that turns the scene by these angles, or as far as a
   * thumb can go. It begins where no part is, because there it would pull.
   */
  swipePath(yaw: number, pitch: number): [[number, number], [number, number]] {
    const { width, height } = this
    let dx = (-yaw / SWIPE_YAW) * width
    let dy = (pitch / SWIPE_PITCH) * width
    const short = Math.min(1, (width * 0.6) / (Math.hypot(dx, dy) || 1))
    dx *= short
    dy *= short
    const inside = (v: number, size: number) =>
      Math.max(size * 0.08, Math.min(size * 0.92, v))
    let best: [number, number] = [width / 2 - dx / 2, height * 0.72 - dy / 2]
    search: for (const y of [0.72, 0.8, 0.62, 0.5, 0.35, 0.25]) {
      for (const x of [0, 0.12, -0.12, 0.2, -0.2]) {
        const at: [number, number] = [
          inside(width * (0.5 + x) - dx / 2, width),
          inside(height * y - dy / 2, height),
        ]
        if (this.pick(...at)) continue
        best = at
        break search
      }
    }
    return [best, [best[0] + dx, best[1] + dy]]
  }

  /** Without a finger a part goes back to its last place. */
  private release() {
    this.press = null
    this.game?.held.setFalse()
  }

  /** The part under the finger. Small fingers get some room. */
  private pick(x: number, y: number) {
    const near = [[0, 0]]
    for (const far of [9, 18]) {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        near.push([Math.cos(a) * far, Math.sin(a) * far])
      }
    }
    const objects = this.pieces.map((p) => p.object)
    for (const [i, [dx, dy]] of near.entries()) {
      this.rayTo(x + dx!, y + dy!)
      const [hit] = this.raycaster.intersectObjects(objects, true)
      const piece = this.pieces.find(
        (p) => hit && p.object.children.includes(hit.object),
      )
      if (piece?.model) return { piece, point: hit!.point }
      // Right on another building: this finger does not mean the part.
      if (i === 0 && piece) return null
    }
    return null
  }

  private rayTo(x: number, y: number) {
    this.raycaster.setFromCamera(
      new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2),
      this.camera,
    )
    return this.raycaster.ray
  }

  private pivotOf({ part, middle, live }: Piece) {
    const { kind } = part.mover!
    return kind === 'turn'
      ? middle.clone()
      : middle.clone().addScaledVector(Y, live * paceOf(part.mover!))
  }

  /** Pixels between two states of a lift. The camera is never above it. */
  private notchHeight(mover: Mover) {
    const flat = Math.cos((this.look.pitch * Math.PI) / 180)
    return paceOf(mover) * this.zoom * flat
  }

  /** Angle of the finger around the axis, in the plane that it touched. */
  private angleAt(piece: Piece, x: number, y: number, high: number) {
    const pivot = this.pivotOf(piece)
    const ray = this.rayTo(x, y)
    const k = (pivot.y + high - ray.origin.y) / ray.direction.y
    const p = ray.origin.clone().addScaledVector(ray.direction, k).sub(pivot)
    return Math.atan2(p.x, p.z)
  }

  private pullTo(pull: Pull, x: number, y: number, dx: number, dy: number) {
    const { piece } = pull
    const mover = piece.part.mover!
    if (mover.kind === 'slide') {
      pull.from -= dy / this.notchHeight(mover)
      // At its ends it gives way only a little.
      const end = normalize(mover, pull.from)
      piece.live = end + Math.max(-0.12, Math.min(0.12, pull.from - end)) * 0.5
    } else piece.live = this.turnTo(pull, x, y, dx)
    const notch = normalize(mover, Math.round(piece.live))
    if (notch !== pull.notch) {
      pull.notch = notch
      this.events.onNotch?.(notch)
    }
  }

  private turnTo(pull: Pull, x: number, y: number, dx: number) {
    const { piece, high } = pull
    const angle = this.angleAt(piece, x, y, high)
    let by = angle - pull.angle
    if (by > Math.PI) by -= Math.PI * 2
    if (by < -Math.PI) by += Math.PI * 2
    pull.angle = angle
    // Close to the pivot an angle says nothing. A swipe does.
    const [px, py] = this.toScreen(
      this.pivotOf(piece).add(new THREE.Vector3(0, high, 0)),
    )
    if (Math.hypot(x - px, y - py) < this.zoom * 0.7)
      by = (dx / this.zoom) * 0.9
    pull.from += by / (Math.PI / 2)
    return pull.from
  }

  /** The way of a finger that moves a part by some notches. */
  handlePath(id: string, by: number): [number, number][] {
    const piece = this.pieces.find((p) => p.part.id === id)!
    const { mover } = piece.part
    if (mover!.kind === 'slide') {
      const [x, y] = this.toScreen(this.pivotOf(piece).addScaledVector(Y, 0.5))
      const way = this.notchHeight(mover!) * by
      return Array.from({ length: 21 }, (_, i) => [x, y - (way * i) / 20])
    }
    const pivot = this.pivotOf(piece).add(new THREE.Vector3(0, WHEEL_LOW, 0))
    const front = Math.atan2(
      ...(([x, , z]) => [x, z] as const)(directionOf(this.look)),
    )
    return Array.from({ length: 21 }, (_, i) => {
      const a = front + (Math.PI / 2) * by * (i / 20 - 0.5)
      return this.toScreen(
        pivot
          .clone()
          .add(
            new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(
              WHEEL,
            ),
          ),
      )
    })
  }

  private toScreen(p: THREE.Vector3): [number, number] {
    const v = p.clone().project(this.camera)
    return [((v.x + 1) / 2) * this.width, ((1 - v.y) / 2) * this.height]
  }

  /** Middle of a spot on the page, for the hint and the tests. */
  spotOnScreen(id: number): [number, number] {
    const { center, normal } = this.game!.graph().spots[id]!
    return this.toScreen(v3(add(center, normal, 0.05)))
  }

  private tap(x: number, y: number) {
    const game = this.game!
    const [rx, ry] = this.toScreen(
      this.robot.root.position.clone().addScaledVector(Y, 0.6),
    )
    let best: PlacedSpot | null = null
    let distance = 44
    for (const spot of game.graph().spots) {
      if (!spot.active) continue
      const [sx, sy] = this.spotOnScreen(spot.spot.id)
      const d =
        Math.hypot(sx - x, (sy - y) * 1.3) +
        (game.canReach(spot.spot.id) ? 0 : 12)
      if (d < distance) {
        distance = d
        best = spot
      }
    }
    if (
      Math.hypot(rx - x, ry - y) < 24 &&
      (!best || best.spot.id === game.at())
    ) {
      this.robot.wave()
      this.events.onPet?.()
      return
    }
    if (!best) return
    const good = game.canReach(best.spot.id)
    this.marker.position.copy(v3(add(best.center, best.normal, 0.04)))
    this.marker.material.color.set(good ? '#fff6d8' : '#ff8f8a')
    this.markerLife = 1
    if (good) void game.walk(best.spot.id)
    else void this.goNear(best)
  }

  /** Goes as far as it can, so the player sees where the way ends. */
  private async goNear({ center }: PlacedSpot) {
    const game = this.game!
    const { spots } = game.graph()
    const [tx, ty] = this.toScreen(v3(center))
    const far = (spot: PlacedSpot) => {
      const [x, y] = this.toScreen(v3(spot.center))
      return Math.hypot(x - tx, y - ty)
    }
    const here = spots[game.step()?.edge.to ?? game.at()]!
    let end = here
    for (const spot of spots) {
      if (!spot.active || far(spot) > far(end) - 1) continue
      if (game.canReach(spot.spot.id)) end = spot
    }
    const { id } = end.spot
    if (end !== here) await wrap(game.walk(id))
    if (game !== this.game || game.at() !== id || game.walking()) return
    this.robot.no()
    this.events.onNo?.()
  }

  // ------------------------------------------------------------------- frame

  update(dt: number) {
    const { game } = this
    if (!game) return
    const time = (shared.uTime.value += dt)
    this.placePieces(dt)
    const free = game.won() || !game.isLive()
    this.rest = free ? this.rest + dt : 0
    if (free) {
      // Around the building: now everybody sees how far apart it is.
      if (this.rest === dt) game.glide.setTrue()
      if (!game.held()) game.drift(dt * this.driftSpeed(game.won()))
      // The camera rests where the finger leaves it.
      else this.restYaw = game.look().yaw - this.sway()
    } else if (!game.held()) game.settle(dt)
    const { look: wanted, close, warmth } = game.seen()
    this.follow(wanted, dt)
    const view = game.view()
    const { look } = this
    this.aim(look)

    if (view !== this.lastView) {
      if (view !== null) {
        this.flash = 1
        game.hint.set(null)
        this.showWay(view)
        this.events.onJoin?.()
      } else if (!free) this.events.onPart?.()
      this.lastView = view
    }
    this.flash = Math.max(0, this.flash - dt * 1.8)
    this.material.uniforms.uFlash!.value = this.flash * 0.7

    // The ends that belong to the closest view get warm before they meet.
    const beat = 0.5 + 0.5 * Math.sin(time * 4)
    const { views, docked } = game.scene()
    const joins = (i: number | null, end: number) =>
      i !== null &&
      views[i]!.joints.some((j) => j.far === end || j.near === end)
    for (const end of this.ends) {
      const { mesh, index } = end
      const isOpen = game.still() && (docked.has(index) || joins(view, index))
      const heat = isOpen ? 1 : joins(close, index) ? warmth ** 2 * 0.7 : 0
      end.open += (Number(isOpen) - end.open) * Math.min(1, dt * 11)
      mesh.scale.y = 0.24 - 0.215 * end.open
      mesh.material.color
        .set('#d98c4a')
        .lerp(HOT, Math.min(1, heat * (0.8 + 0.2 * beat)))
    }
    // They show the way of the first pull, and then they go.
    ARROW.opacity +=
      (Number(!game.pulled()) * 0.95 - ARROW.opacity) * Math.min(1, dt * 5)
    for (const arrow of this.arrows) {
      arrow.visible = ARROW.opacity > 0.02
      arrow.rotation.y = (look.yaw * Math.PI) / 180
      const swing = Math.sin(time * 2.2)
      if (arrow.parent === this.world) arrow.rotation.y += swing * 0.22
      else arrow.position.y = arrow.userData.y + swing * 0.16
    }
    const call = game.parts.length && !game.pulled() && !game.won() ? 1 : 0
    shared.uCall.value += (call - shared.uCall.value) * Math.min(1, dt * 4)
    this.placeTrail(dt)
    this.placeBeads(time)
    this.placeThread(time)
    this.lights.group.position.copy(this.lamp.position)
    this.lights.update(dt)

    const lit = shared.uLit
    lit.value += Math.max(
      -dt,
      Math.min(dt * 0.55, Number(game.won()) - lit.value),
    )
    this.placeRobot(dt, look)
    this.placeLamp(time, lit.value, look)

    const moon = shared.uMoon.value
    moon.set(0.66, 0.8, 0.2, this.moon)
    this.markerLife = Math.max(0, this.markerLife - dt * 1.7)
    this.marker.visible = this.markerLife > 0
    this.marker.scale.setScalar(0.7 + 0.6 * (1 - this.markerLife))
    this.marker.material.opacity = this.markerLife
  }

  /** Degrees in a second: slow around the title, and one swing after a win. */
  private driftSpeed(won: boolean) {
    if (!won) return 7
    if (this.rest < 1.1) return 0
    this.restYaw ??= this.clearYaw()
    // It never stands still: the depth shows only in a movement.
    const way = this.restYaw + this.sway() - this.game!.look().yaw
    return way * Math.min(2.4, (this.rest - 1.1) * 4)
  }

  private sway() {
    return Math.sin(Math.max(0, this.rest - 1.1) * 0.7) * 7
  }

  /** A side from where nothing hides the robot and the lantern. */
  private clearYaw() {
    const { yaw, pitch } = this.game!.look()
    const objects = this.pieces.map((p) => p.object)
    const { position } = this.robot.root
    let best = yaw + 50
    let least = Infinity
    for (const by of [50, -50, 62, -62, 40, -40, 75, -75, 90, -90]) {
      const to = v3(directionOf({ yaw: yaw + by, pitch }))
      const hidden = [0.3, 0.7, 1.1, 1.8].filter((high) => {
        const from = position.clone().addScaledVector(Y, high)
        this.raycaster.set(from.addScaledVector(to, 100), to.clone().negate())
        this.raycaster.far = 99.6
        const [hit] = this.raycaster.intersectObjects(objects, true)
        this.raycaster.far = Infinity
        return hit
      }).length
      if (hidden < least) {
        least = hidden
        best = yaw + by
      }
    }
    return best
  }

  /**
   * Close to a view a line of light hangs between its two gates. It gets
   * shorter on the way to the view, so it shows if the height or the side is
   * wrong. In the view it is a point.
   */
  private placeThread(time: number) {
    const game = this.game!
    const { close, warmth } = game.seen()
    const near = close !== null && game.view() === null && !game.won()
    if (near) {
      const { views, ends } = game.scene()
      const key = `${JSON.stringify(game.state())} ${close}`
      if (key !== this.threadKey) {
        this.threadKey = key
        this.thread.show(
          views[close]!.joints.map(
            ({ far, near }) => [ends[far]!.edge, ends[near]!.edge] as const,
          ),
        )
      }
    }
    // From 27 degrees on, and clear from 14 degrees on.
    const shown = near ? Math.min(1, Math.max(0, (warmth - 0.4) / 0.28)) : 0
    this.thread.update(time, shown * 0.9)
  }

  /**
   * Lines of light between the gates that the robot went through. In the right
   * view each one is a point, and the swing of the camera pulls it apart.
   */
  private placeBeads(time: number) {
    const game = this.game!
    if (game.won() && this.beads.isEmpty) {
      const { ends } = game.scene()
      const unique = new Map(game.jumps().map((j) => [[...j].sort().join(), j]))
      this.beads.show(
        [...unique.values()].map(
          ([a, b]) => [ends[a]!.edge, ends[b]!.edge] as const,
        ),
      )
    }
    const shown = game.won() ? Math.min(1, Math.max(0, this.rest - 0.7) * 2) : 0
    this.beads.update(time, shown)
  }

  /** After the last lantern of the game. */
  celebrate(colors: readonly string[]) {
    this.lights.start(colors)
  }

  private placePieces(dt: number) {
    for (const piece of this.pieces) {
      const { model, part, object } = piece
      if (!model) continue
      const before = piece.live
      if (this.press?.pull?.piece !== piece) {
        const gap = model.value() - piece.live
        if (Math.abs(gap) < 0.002) {
          piece.live = model.value()
          if (model.shown() !== piece.live) {
            // If this makes a view, the camera has to glide into it.
            this.game!.glide.setTrue()
            model.shown.set(piece.live)
            this.events.onLand?.()
          }
        } else {
          const by = Math.max(Math.abs(gap) * Math.min(1, dt * 13), dt * 0.25)
          piece.live += Math.sign(gap) * Math.min(Math.abs(gap), by)
        }
      }
      if (part.mover!.kind === 'slide') {
        object.position.y = piece.live * paceOf(part.mover!)
        object.updateMatrixWorld()
        continue
      }
      const angle = (piece.live * Math.PI) / 2
      const pivot = piece.middle
      object.rotation.y = angle
      object.position.copy(pivot).sub(pivot.clone().applyAxisAngle(Y, angle))
      object.updateMatrixWorld()
      const game = this.game!
      if (game.scene().still.spots[game.at()]!.spot.group === part.id) {
        this.facing.applyAxisAngle(Y, ((piece.live - before) * Math.PI) / 2)
      }
    }
  }

  /**
   * The camera follows the model at once. Only when a part lands right in a
   * view it would jump, so then it glides.
   */
  private follow({ yaw, pitch }: Look, dt: number) {
    const turn = turnBy(this.look.yaw, yaw)
    const lift = pitch - this.look.pitch
    const { glide } = this.game!
    // Only now the floors meet on the screen, and the way opens.
    if (glide() && Math.hypot(turn, lift) < 0.05) glide.setFalse()
    if (!glide()) this.slow = false
    const k = glide() ? Math.min(1, dt * (this.slow ? 2.2 : 11)) : 1
    this.look =
      k === 1
        ? { yaw, pitch }
        : { yaw: this.look.yaw + turn * k, pitch: this.look.pitch + lift * k }
  }

  /** A light runs from the robot over the new joint: this is a way now. */
  private showWay(view: number) {
    const game = this.game!
    const graph = game.graph()
    this.trail = []
    const { views, ends } = game.scene()
    for (const { far, near } of views[view]!.joints) {
      for (const end of [far, near]) {
        const way = route(graph, game.at(), ends[end]!.spot)
        if (way && way.length > this.trail.length) this.trail = way
      }
    }
    this.trail.unshift(game.at())
    this.trailTime = this.trail.length > 1 ? 0 : -1
  }

  private placeTrail(dt: number) {
    const { spark, trail } = this
    const game = this.game!
    if (this.trailTime < 0 || game.view() === null) {
      this.trailTime = -1
      spark.visible = false
      return
    }
    this.trailTime += dt * 6.5
    const i = Math.floor(this.trailTime)
    if (i >= trail.length - 1) {
      this.trailTime = -1
      // The light stops where the finger should go, the first time.
      if (!game.crossed() && !game.walking()) {
        game.hint.set({ kind: 'walk', to: trail.at(-1)! })
      }
      return
    }
    const { spots, edges } = game.graph()
    const [a, b] = [spots[trail[i]!]!, spots[trail[i + 1]!]!]
    const edge = edges[a.spot.id]!.find((e) => e.to === b.spot.id)
    if (!edge) return
    const k = this.trailTime - i
    const [out, into] = [a.ports[edge.out]!.mid, b.ports[edge.in]!.mid]
    if (k < 0.5) spark.position.copy(v3(a.center)).lerp(v3(out), k * 2)
    else spark.position.copy(v3(into)).lerp(v3(b.center), k * 2 - 1)
    spark.position.y += 0.25
    spark.visible = true
  }

  private placeRobot(dt: number, look: Look) {
    const game = this.game!
    const { spots } = game.graph()
    const step = game.step()
    const from = spots[step?.from ?? game.at()]!
    // It rides with the part under it.
    const piece = this.pieces.find((p) => p.part.id === from.spot.group)!
    const position = v3(from.spot.center).applyMatrix4(piece.object.matrixWorld)
    let climb = 0
    if (step) {
      const to = spots[step.edge.to]!
      const out = from.ports[step.edge.out]!
      const into = to.ports[step.edge.in]!
      const k = Math.max(
        0,
        Math.min(1, (performance.now() - step.start) / step.ms),
      )
      const gap = v3(add(into.mid, out.mid, -1))
      // Nothing changes on the screen, but it is in front of both floors.
      const closer = gap.dot(v3(directionOf(look))) > 0
      if (k < 0.5) {
        position.lerp(v3(out.mid), k * 2)
        if (closer) position.add(gap)
      } else {
        position.copy(v3(into.mid)).lerp(v3(to.center), k * 2 - 1)
        if (!closer) position.sub(gap)
      }
      this.facing.copy(v3(k < 0.5 ? out.out : scale(into.out, -1)))
      climb = Math.sign(
        Math.round(
          (to.center[1] - into.mid[1] + out.mid[1] - from.center[1]) * 100,
        ),
      )
    }
    this.climb += (climb - this.climb) * Math.min(1, dt * 10)
    if (game.won()) {
      // Shows its happy face, wherever the player looks from.
      const [x, , z] = directionOf(look)
      this.facing.set(x, 0, z).normalize()
    }
    const turn = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      this.facing.clone().normalize(),
    )
    if (this.facing.z < -0.999) turn.setFromAxisAngle(Y, Math.PI)
    if (dt === 0) this.robot.root.quaternion.copy(turn)
    else this.robot.root.quaternion.slerp(turn, Math.min(1, dt * 13))
    this.robot.root.position.copy(position)
    this.robot.update(dt, !!step, this.climb)
  }

  private placeLamp(time: number, lit: number, look: Look) {
    const game = this.game!
    const goal = game.graph().spots[game.goal]!
    this.lamp.position.copy(v3(goal.center))
    // The post stays behind the robot from every side.
    this.lamp.rotation.y = ((look.yaw - 45) * Math.PI) / 180
    ;(this.lampLight.material as THREE.MeshBasicMaterial).color
      .set('#63658f')
      .lerp(HOT, Math.min(1, lit * 3))
    this.glow.position.copy(this.lamp.position).addScaledVector(Y, 1.79)
    this.glow.scale.setScalar(
      (0.8 + lit * 1.7) * (1 + Math.sin(time * 2.3) * 0.05),
    )
    this.glow.material.opacity = 0.25 + 0.4 * Math.min(1, lit * 2)
  }

  render() {
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    const { canvas } = this
    canvas.removeEventListener('pointerdown', this.down)
    canvas.removeEventListener('pointermove', this.move)
    canvas.removeEventListener('pointerup', this.up)
    canvas.removeEventListener('pointercancel', this.cancel)
    canvas.removeEventListener('lostpointercapture', this.cancel)
    this.clear()
    this.beads.dispose()
    this.thread.dispose()
    this.lights.dispose()
    this.material.dispose()
    this.renderer.dispose()
  }
}

/** One swipe over the whole width of a phone is half a turn. */
const SWIPE_YAW = 190
const SWIPE_PITCH = 110

const paceOf = (mover: Mover) => mover.pace ?? 1
const middleOf = (cells: Vec[]): Vec =>
  scale(
    cells.reduce((sum, at) => add(sum, at), [0, 0, 0]),
    1 / (cells.length || 1),
  )

const ARROW = new THREE.MeshBasicMaterial({
  color: '#fff0bd',
  transparent: true,
  opacity: 0,
})
/** An arrow with two heads along the rim, in front of the viewer. */
const bentArrow = () => {
  const mesh = new Mesher()
  const reach = WHEEL + 0.46
  const half = 0.62
  mesh.solid(
    new THREE.TorusGeometry(reach, 0.055, 10, 32, half * 2),
    place([0, 0, 0], 1, [Math.PI / 2, 0, Math.PI / 2 - half]),
    0,
  )
  for (const k of [-1, 1]) {
    const a = k * (half + 0.09)
    mesh.solid(
      new THREE.ConeGeometry(0.17, 0.32, 14),
      new THREE.Matrix4()
        .makeRotationY(a)
        .multiply(place([0, 0, reach], 1, [0, 0, (-k * Math.PI) / 2])),
      0,
    )
  }
  return mesh.build()
}

/** An arrow up and down, in front of a column. */
const longArrow = (wide: number) => {
  const mesh = new Mesher()
  const reach = wide + 1
  mesh.solid(
    new THREE.CylinderGeometry(0.055, 0.055, 0.8, 12),
    place([0, 0, reach]),
    0,
  )
  for (const k of [-1, 1]) {
    mesh.solid(
      new THREE.ConeGeometry(0.17, 0.32, 14),
      place([0, k * 0.52, reach], 1, [k > 0 ? 0 : Math.PI, 0, 0]),
      0,
    )
  }
  return mesh.build()
}

/** A wheel under a part: it looks the same from every side. */
const WHEEL = 1.12
const WHEEL_LOW = -0.62
const wheel = (pivot: Vec) => {
  const mesh = new Mesher()
  const [x, y, z] = pivot
  mesh.solid(
    new THREE.TorusGeometry(WHEEL, 0.085, 12, 56),
    place([x, y + WHEEL_LOW, z], 1, [Math.PI / 2, 0, 0]),
    2,
  )
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    mesh.solid(
      new THREE.SphereGeometry(0.19, 18, 14),
      place([x + Math.sin(a) * WHEEL, y + WHEEL_LOW, z + Math.cos(a) * WHEEL]),
      2,
    )
  }
  mesh.solid(
    new THREE.CylinderGeometry(WHEEL, WHEEL * 0.7, 0.12, 40),
    place([x, y + WHEEL_LOW, z]),
    1,
  )
  return mesh.build()
}

/**
 * Side walls of a stair. From behind, steps are only a row of teeth. A straight
 * wall on both sides shows from everywhere that it is a stair.
 */
const cheeks = (mesh: Mesher, at: Vec, up: Dir) => {
  const way = v3(DIRS[up])
  const side = way.clone().cross(Y)
  const shape = new THREE.Shape([
    new THREE.Vector2(-0.512, -0.5),
    new THREE.Vector2(0.512, -0.5),
    new THREE.Vector2(0.512, 0.628),
    new THREE.Vector2(0.25, 0.628),
    new THREE.Vector2(-0.512, -0.13),
  ])
  for (const k of [-1, 1]) {
    // The shape lies in the plane of the way up, and its thickness is the side.
    const wall = new THREE.ExtrudeGeometry(shape, {
      depth: 0.112,
      bevelEnabled: false,
    })
    const matrix = new THREE.Matrix4()
      .makeBasis(way, Y, side)
      .setPosition(v3(at).addScaledVector(side, k > 0 ? 0.4 : -0.512))
    mesh.solid(wall, matrix, 1)
  }
}
const HOT = new THREE.Color('#ffe9a0')

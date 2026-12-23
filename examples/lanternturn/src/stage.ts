import { wrap } from '@reatom/core'
import * as THREE from 'three'

import {
  add,
  type Dir,
  DIRS,
  type PlacedSpot,
  route,
  scale,
  type Vec,
} from '../../lanternfold/src/engine/world.ts'
import { glowTexture, makeLamp } from '../../lanternfold/src/view/lamp.ts'
import { Mesher, partGeometry } from '../../lanternfold/src/view/mesh.ts'
import { Robot } from '../../lanternfold/src/view/robot.ts'
import {
  blockMaterial,
  setMood,
  setOwnTones,
  shared,
  skyMaterial,
} from '../../lanternfold/src/view/shader.ts'
import type { TurnGame } from './model.ts'
import { directionOf, type Look } from './views.ts'

const v3 = (v: Vec) => new THREE.Vector3(...v)
const Y = new THREE.Vector3(0, 1, 0)

export interface TurnEvents {
  onJoin?: () => void
  onPart?: () => void
  onNo?: () => void
  onPet?: () => void
}

/**
 * A gate at the end of a path. It stands in the way until the path goes on. So
 * a floor that only lies behind another one never looks like a way.
 */
interface EndMark {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  views: number[]
  /** 0 is a closed gate, 1 is a line of light in the floor. */
  open: number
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
  private readonly middle = new THREE.Vector3()
  private reach = 5
  private width = 1
  private height = 1
  private zoom = 40
  private facing = new THREE.Vector3(1, 0, 0)
  private flash = 0
  private lastView: number | null = null
  private climb = 0
  private trail: number[] = []
  private trailTime = -1
  private readonly spark: THREE.Sprite
  moon = 1
  private press: { id: number; x: number; y: number; far: boolean } | null =
    null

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
    const { level, graphs } = game
    setMood(level.mood)
    shared.uLit.value = 0
    shared.uFoldOn.value = 0
    shared.uMist.value = -60
    shared.uCall.value = 0

    const add3 = (geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.Mesh(geometry, this.material)
      mesh.frustumCulled = false
      this.world.add(mesh)
    }
    for (const part of level.groups) add3(partGeometry(part))
    add3(this.kerbs(game))

    const box = new THREE.Box3()
    for (const { center, active } of graphs.still.spots) {
      if (active) box.expandByPoint(v3(center))
    }
    box.getCenter(this.middle)
    this.reach = 0
    for (const { center, active } of graphs.still.spots) {
      if (active) {
        this.reach = Math.max(this.reach, v3(center).distanceTo(this.middle))
      }
    }

    this.ends = level.ends.map(({ at, out }, index): EndMark => {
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
      this.world.add(mesh)
      const views = game.views.flatMap((view, i) =>
        view.joints.some((j) => j.far === index || j.near === index) ? [i] : [],
      )
      return { mesh, views, open: 0 }
    })

    this.facing.copy(v3(DIRS[level.start.look ?? '+x']))
    this.lastView = null
    this.flash = 0
    this.markerLife = 0
    this.press = null
    this.resize()
    this.update(0)
  }

  /** Low walls on every side that never joins. An end has none. */
  private kerbs({ level, graphs }: TurnGame) {
    const mesh = new Mesher()
    for (const { spot, ports, active } of graphs.still.spots) {
      if (!active) continue
      if (spot.kind === 'stair') cheeks(mesh, spot.block.at, spot.block.up!)
      if (spot.kind !== 'face') continue
      ports.forEach((port, i) => {
        if (graphs.still.edges[spot.id]!.some((e) => e.out === i)) return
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
    this.world.clear()
  }

  resize() {
    this.press = null
    this.width = this.canvas.clientWidth || 1
    this.height = this.canvas.clientHeight || 1
    this.renderer.setSize(this.width, this.height, false)
    this.renderer.getDrawingBufferSize(shared.uScreen.value)
    // The same zoom from every side, so only the finger moves the picture.
    const side = Math.min(this.width, (this.height - 150) * 0.9)
    this.zoom = Math.min(80, side / (this.reach * 2 + 1))
    this.aim(this.game!.seen().look)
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
    this.press = { id: event.pointerId, ...this.local(event), far: false }
    this.game.held.setTrue()
  })

  private readonly move = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    const { x, y } = this.local(event)
    const dx = x - press.x
    const dy = y - press.y
    // A small slide is still a tap.
    if (!press.far && Math.hypot(dx, dy) < 9) return
    press.far = true
    press.x = x
    press.y = y
    // One swipe over the whole phone is half a turn.
    game.turn((-dx / this.width) * 190, (dy / this.width) * 110)
  })

  private readonly up = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    this.press = null
    game.held.setFalse()
    if (!press.far) this.tap(press.x, press.y)
  })

  private readonly cancel = wrap((event: PointerEvent) => {
    if (this.press?.id !== event.pointerId) return
    this.press = null
    this.game?.held.setFalse()
  })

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
    if (!game.held()) game.settle(dt)
    const { look, view, close, warmth } = game.seen()
    this.aim(look)

    if (view !== this.lastView) {
      if (view !== null) {
        this.flash = 1
        this.showWay(view)
        this.events.onJoin?.()
      } else this.events.onPart?.()
      this.lastView = view
    }
    this.flash = Math.max(0, this.flash - dt * 1.8)
    this.material.uniforms.uFlash!.value = this.flash * 0.7

    // The ends that belong to the closest view get warm before they meet.
    const beat = 0.5 + 0.5 * Math.sin(time * 4)
    for (const end of this.ends) {
      const { mesh, views } = end
      const mine = close !== null && views.includes(close)
      const free = view !== null && views.includes(view)
      const heat = free ? 1 : mine ? warmth ** 2 * 0.7 : 0
      end.open += (Number(free) - end.open) * Math.min(1, dt * 11)
      mesh.scale.y = 0.24 - 0.215 * end.open
      mesh.material.color
        .set('#d98c4a')
        .lerp(HOT, Math.min(1, heat * (0.8 + 0.2 * beat)))
    }
    this.placeTrail(dt)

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

  /** A light runs from the robot over the new joint: this is a way now. */
  private showWay(view: number) {
    const game = this.game!
    const graph = game.graph()
    this.trail = []
    for (const { far, near } of game.views[view]!.joints) {
      for (const end of [far, near]) {
        const { at } = game.level.ends[end]!
        const spot = graph.spots.find(
          (s) => s.active && s.spot.block.at.join() === at.join(),
        )!
        const way = route(graph, game.at(), spot.spot.id)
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
    const position = v3(from.center)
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
    this.material.dispose()
    this.renderer.dispose()
  }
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
    const place = new THREE.Matrix4()
      .makeBasis(way, Y, side)
      .setPosition(v3(at).addScaledVector(side, k > 0 ? 0.4 : -0.512))
    mesh.solid(wall, place, 1)
  }
}
const HOT = new THREE.Color('#ffe9a0')

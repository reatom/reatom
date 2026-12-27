import * as THREE from 'three'
import type { Journey, Round } from '../chapter.ts'
import { HUB, solved } from '../turns.ts'
import { sounds } from '../sound.ts'
import { passes, unfold } from './clock.ts'
import {
  arm,
  island,
  ray,
  SEAM,
  SPOUT as LIP,
  spring,
  STOP,
  top,
  YAW,
} from './orchard.ts'
import { Butterfly } from './parts.ts'
import { Sky } from './sky.ts'
import { soul } from './soul.ts'
import { SPOUT, Wink } from './wink.ts'
import { isCalm } from './look.ts'

const { PI, sin } = Math
const WALK = 1.38
const TURN = 0.62
const ease = THREE.MathUtils.lerp
const HEIGHT = 1.12
const cameraAt = (view: number) => ease(-YAW, YAW, view)

/**
 * The camera and the quarter-turn of the world are independent. Wink stays
 * upright on the central turntable. Each raised wall has its own local up.
 */
export class Turning {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 180)
  readonly round: Round
  readonly arms: ReturnType<typeof arm>[]
  readonly spring: ReturnType<typeof spring>

  private readonly sky: Sky
  private readonly sun = new THREE.DirectionalLight()
  private readonly wheel = new THREE.Group()
  private readonly wink: Wink
  private readonly moth: Butterfly
  private readonly shared: Set<THREE.Material>
  private width = 1
  private height = 1
  private time = 0
  private elapsed = 0
  private wonTime = 0
  private current: Journey | null = null
  private view = 1
  private startView = 1
  private drag: number | null = null
  private facing = 0.5
  private readonly quiet = matchMedia('(prefers-reduced-motion: reduce)')
  constructor(round: Round, materials: Record<string, THREE.Material>) {
    this.round = round
    this.shared = new Set(Object.values(materials))
    this.sky = new Sky(materials)
    this.sun.position.set(-5, 9, 6)
    this.sun.shadow.normalBias = 0.035
    this.sun.shadow.intensity = 0.55
    this.sun.shadow.mapSize.set(1024, 1024)
    Object.assign(this.sun.shadow.camera, {
      left: -8,
      right: 8,
      top: 8,
      bottom: -8,
    })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.wink = new Wink(materials)
    this.wink.root.scale.setScalar(HEIGHT)
    this.wink.onStep = (f) => sounds.step(f, false)
    this.moth = new Butterfly(materials)
    this.spring = spring(materials)
    this.arms = round.plot.branches.map((_, i) => arm(round.plot, i, materials))
    this.wheel.add(...this.arms.map((a) => a.root))
    this.scene.add(
      this.sky.root,
      this.sky.fill,
      this.sun,
      this.sun.target,
      this.wheel,
      island(true, 11).build(materials),
      this.wink.root,
      this.moth.root,
      this.spring.root,
    )
  }

  resize(renderer: THREE.WebGLRenderer, w: number, h: number) {
    this.width = w
    this.height = h
    this.sky.paint(
      renderer,
      w,
      h,
      ['pipe', 'stem', '', 'bloom', 'mega'][this.round.index],
    )
  }
  /** Drag the sky. A short drag can still settle back to the same view. */
  preview(amount: number | null) {
    this.drag = amount
  }
  private aim(yaw: number, flip: number) {
    const w = this.width,
      h = this.height
    const portrait = h > w * 1.1
    const hasWall = this.arms.some((a) => a.branch.gravity === 1)
    const long = hasWall && this.arms.length >= 3
    const below = this.arms.length === 4 ? 6.6 : long ? ease(3, 6.6, flip) : 3.1
    const above = hasWall ? 7.4 : 5.8
    const reserve = portrait ? 190 : Math.min(126, h * 0.31)
    const span = 10.65 + 3.45 * unfold(YAW - yaw, 0, 45)
    const zoom = Math.min(w / span, (h - reserve) / (above + below))
    const cam = this.camera
    cam.left = -(cam.right = w / Math.max(1, zoom) / 2)
    cam.bottom = -(cam.top = h / Math.max(1, zoom) / 2)
    cam.position.copy(ray(yaw)).multiplyScalar(36)
    cam.lookAt(0, 0, 0)
    cam.translateY((above - below) / 2)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }

  private flow(on: boolean, quiet: boolean) {
    const s = this.spring
    const t = quiet ? 0 : this.time
    s.stream.visible = on
    s.rain.forEach((d, i) => {
      const a = i * 2.4,
        f = (i / 12 + t * 1.45) % 1
      d.position.set(
        0.49 * sin(a),
        LIP + 1.42 * (1 - f * f),
        -s.far + 0.41 * Math.cos(a),
      )
    })
    s.fall.forEach((d, i) => {
      const f = (t * 2 + i / 12) % 1
      d.visible = on
      d.position.set(
        0.07 * sin(i * 7),
        ease(LIP, HEIGHT, f * f),
        -0.15 + 0.16 * f,
      )
    })
  }

  private holes(targets: Map<number, HTMLButtonElement>) {
    for (const [index, el] of targets) {
      const p =
        index === HUB
          ? new THREE.Vector3(0, 0.35, 0)
          : this.arms[index].bloom.root.localToWorld(
              new THREE.Vector3(0, 1.05, 0),
            )
      p.project(this.camera)
      const x = ((p.x + 1) * this.width) / 2,
        y = ((1 - p.y) * this.height) / 2
      el.style.transform =
        'translate(' +
        x.toFixed(2) +
        'px,' +
        y.toFixed(2) +
        'px) translate(-50%,-50%)'
    }
  }

  update(
    dt: number,
    shadows: boolean,
    targets: Map<number, HTMLButtonElement>,
  ) {
    const { round, wink } = this
    const j = round.pending(),
      s = round.state()
    const quiet = isCalm || this.quiet.matches
    const move = j?.move
    if (j !== this.current) {
      this.current = j
      this.elapsed = 0
      this.startView = this.view
      if (move === 'stairs') sounds.notch('lift', j!.to.stairs)
      if (move === 'gravity') sounds.notch('sun', j!.to.gravity)
      if (move === 'view') sounds.open()
    }
    this.elapsed += dt
    this.time += dt
    const t = this.elapsed
    const walk = typeof move === 'number'
    const to = j?.to ?? s
    const fill = to.water > s.water
    const duration = walk
      ? move === HUB
        ? WALK
        : WALK + 1.46
      : TURN + (fill ? 0.59 : 0)
    const k = quiet ? 1 : unfold(t, 0, TURN)
    this.view =
      this.drag ??
      (move === 'view'
        ? ease(this.startView, to.view, k)
        : ease(this.view, s.view, quiet ? 1 : Math.min(1, dt * 22)))
    if (this.drag === null && Math.abs(this.view - to.view) < 0.001)
      this.view = to.view
    const gravity = ease(s.gravity, to.gravity, k)
    const stairs = ease(s.stairs, to.stairs, k)
    const yaw = cameraAt(this.view)
    this.aim(yaw, gravity)
    this.sun.castShadow = shadows
    this.wheel.rotation.z = (-gravity * PI) / 2
    // The gutter folds behind its spring when the wall becomes a floor.
    this.spring.root.scale.setScalar(Math.max(0.001, 1 - gravity))
    this.spring.root.position.set(0, gravity * 3, -gravity * 4)
    this.spring.root.visible = gravity < 1
    const running = this.view === 0 && gravity === 0 && s.at === HUB
    this.flow(running, quiet)
    if (j && passes(t, dt, TURN)) {
      if (fill) sounds.fountain()
      else if (!walk && to.view === 1) sounds.join()
    }
    const growAt = WALK + 0.69
    if (walk && move !== HUB) {
      if (passes(t, dt, WALK)) {
        wink.pour()
        sounds.pour()
      }
      if (passes(t, dt, growAt)) sounds.bloom()
    }
    for (const [i, a] of this.arms.entries()) {
      // The two decks pivot on opposite edges of the hub, clear of Wink.
      const wall = a.branch.gravity === 1
      const lift = wall ? 1 - gravity : gravity
      a.root.position.set(wall ? -lift * 1.35 : 0, wall ? 0 : lift * 1.35, 0)
      if (a.steps)
        a.inner.position.y = -1.24 * Math.abs(stairs - a.branch.stairs!)
      const flower = s.order.includes(i)
        ? 1
        : move === i
          ? unfold(t, growAt, quiet ? 0.05 : 0.62)
          : 0
      a.bloom.closed.visible = flower < 0.5
      a.bloom.closed.scale.setScalar(1 - flower)
      a.bloom.petals.visible = flower > 0
      a.bloom.petals.scale.setScalar(flower + 0.22 * sin(flower * PI))
      const open =
        (a.branch.gravity ?? 0) === gravity &&
        a.inner.position.y === 0 &&
        this.view === 1
      for (const light of a.ends) light.visible = open
    }
    const i = move !== undefined && walk && move !== HUB ? move : s.at
    const a = this.arms[i]
    let speed = 0
    let yawTo = (yaw * PI) / 180
    wink.root.position.set(0, 0, 0)
    if (a) {
      const out = move !== HUB
      const f = walk ? Math.min(1, t / WALK) : 1
      const dist = (out ? f : 1 - f) * STOP
      // At the cut both positions project to exactly the same pixel.
      wink.root.position.set(a.sign * dist, top(dist, a.steps), 0)
      if (dist >= SEAM) wink.root.position.add(a.shift)
      if (f < 1) {
        speed = STOP / WALK
        yawTo = ((out ? 1 : -1) * a.sign * PI) / 2
      } else if (out && walk) yawTo = (a.sign * PI) / 2 - SPOUT
    }
    const diff = yawTo - this.facing
    this.facing += Math.atan2(sin(diff), Math.cos(diff)) * Math.min(1, dt * 19)
    wink.root.rotation.y = this.facing
    wink.lookTo(ray(yaw), dt)
    wink.update(dt, speed)
    if (solved(round.plot, s)) {
      if (!this.wonTime && s.star) sounds.butterfly()
      this.wonTime += dt
    }
    this.moth.root.visible = s.star
    if (s.star) {
      const t = quiet ? 2 : this.wonTime
      this.moth.root.position.set(
        1.7 * sin(t * 1.75),
        1.85 + 0.5 * sin(t * 3),
        1.15,
      )
      this.moth.root.scale.setScalar(0.68 * unfold(t, 0, 0.4))
      this.moth.root.quaternion.copy(this.camera.quaternion)
      this.moth.pose(0.47 + 0.4 * sin(t * 15))
    }
    this.sky.update(
      this.camera,
      yaw,
      quiet ? 0 : this.time,
      unfold(this.wonTime, 0, 1.7),
      this.sun,
    )
    soul.uLife.value = 1
    soul.uTime.value = quiet ? 0 : this.time
    soul.uWind.value.set(0, 0, 0)
    soul.uBrush.value.w = 0
    for (const spot of soul.uSpots.value) spot.w = 0
    this.holes(targets)
    if (j && t >= duration) round.land(j)
  }

  dispose() {
    const materials = new Set<THREE.Material>()
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose()
        if (!this.shared.has(o.material)) materials.add(o.material)
      }
    })
    for (const m of materials) m.dispose()
    this.sky.dispose()
    this.sun.shadow.dispose()
  }
}

import { wrap } from '@reatom/core'
import * as THREE from 'three'

import type { Part } from '../engine/build.ts'
import {
  add,
  DIRS,
  dot,
  graphOf,
  normalize,
  type PlacedSpot,
  type Pose,
  poses,
  project,
  settle,
  type State,
  type Vec,
} from '../engine/world.ts'
import type { Game } from '../model.ts'
import { Mesher, partGeometry, place, wheelGeometry } from './mesh.ts'
import { Robot } from './robot.ts'
import { blockMaterial, OWN, shared, skyMaterial } from './shader.ts'

const VIEW = new THREE.Vector3(1, 1, 1).normalize()
/** Fireflies that rise when a lantern burns. */
const SWARM = 24
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)
const AXES = { x: X, y: Y, z: Z }
const v3 = (v: Vec) => new THREE.Vector3(...v)

const OWN_TONES: [string, string, string][] = [
  ['#fffaf0', '#f3d9c4', '#e2c3bd'], // body
  ['#5fd6c4', '#35a6a4', '#2c8a97'], // bands
  ['#ff7f74', '#e2504f', '#b93f56'], // magnets
  ['#3b3c66', '#2a2a50', '#24244a'], // visor
  ['#c9fff2', '#a6fbea', '#8ff3e4'], // eyes
  ['#eef0fa', '#b9bfd8', '#99a0c4'], // metal
  ['#fff3b8', '#ffe07a', '#ffcf5a'], // bulb
  ['#6a5a78', '#4d4163', '#40375a'], // iron
]

interface View {
  part: Part
  model?: Game['parts'][number]
  object: THREE.Group
  mesh: THREE.Mesh
  material: THREE.ShaderMaterial
  /** Pose on the screen. It runs after the value of the model. */
  live: number
  folded: 0 | 1
}

const SHOW_YAW = Math.PI / 4 + 0.85
const SHOW_PITCH = 0.7
const viewFrom = (yaw: number, pitch: number) =>
  new THREE.Vector3(
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    Math.cos(yaw) * Math.cos(pitch),
  )

const BEAD = new THREE.SphereGeometry(0.075, 12, 10)
const BEAD_PAINT = new THREE.MeshBasicMaterial({
  color: '#ffe58f',
  transparent: true,
  depthTest: false,
})

interface Drag {
  /** Pose without the limits. */
  from: number
  x: number
  y: number
  /** Height of the finger along the axis of a turn, and its angle. */
  high: number
  angle: number
  notch: number
}

interface Grab {
  view: View
  onHandle: boolean
  point: THREE.Vector3
}

export interface StageEvents {
  onStep?: (height: number, bend: boolean) => void
  onNotch?: (part: string, value: number) => void
  onSnap?: (part: string, joined: boolean) => void
  onNo?: () => void
  onPet?: () => void
}

export class Stage {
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
  private readonly raycaster = new THREE.Raycaster()
  readonly robot = new Robot()
  private views: View[] = []
  private game: Game | null = null
  private readonly canvas: HTMLCanvasElement
  private readonly events: StageEvents
  private readonly center = new THREE.Vector3()
  private bounds = { x0: -4, x1: 4, y0: -4, y1: 4 }
  /** The picture when the camera shows the trick: middle and zoom. */
  private readonly middle = new THREE.Vector3()
  private wide = 1
  private points: THREE.Vector3[] = []
  private zoom = 1
  private width = 1
  private height = 1
  private peek = 0
  peekTo = 0
  private sway = 0
  private peekTime = 0
  private readonly gaps = new THREE.Group()
  private litTo = 0
  private flash = 0
  moon = 0
  private intro = 0
  /** The finger that plays now. */
  private press: {
    id: number
    x: number
    y: number
    /** It left its place, so it is not a tap. */
    far: boolean
    /** It had to wait for a step of the robot. */
    late?: boolean
    grab: Grab | null
    drag: Drag | null
  } | null = null
  private readonly marker: THREE.Mesh
  private markerLife = 0
  private readonly sparks: THREE.Points
  private readonly swarm: THREE.Points
  private readonly seeds = Array.from(
    { length: SWARM },
    () => Math.random() * 100,
  )
  private readonly motes: { seed: number; free: number }[] = []
  private readonly lamp = new THREE.Group()
  private lampLight!: THREE.Mesh
  private readonly glow: THREE.Sprite
  private joints: string[] = []
  private readonly wheels: THREE.Mesh[] = []
  private readonly wheelShape = wheelGeometry()
  private lastRobot = new THREE.Vector3()
  private climb = 0
  private readonly quaternion = new THREE.Quaternion()
  private facing: Vec = [0, 0, 1]
  /** Pixels at the top and the bottom that belong to the buttons. */
  private inset = { top: 84, bottom: 56 }

  constructor(canvas: HTMLCanvasElement, events: StageEvents = {}) {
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
    this.scene.add(sky, this.world, this.robot.root)
    // Drawn after the light of the lantern, so the light never hides its face.
    this.robot.material.transparent = true

    OWN_TONES.forEach((tone, i) =>
      tone.forEach((c, k) => shared.uTones.value[(OWN + i) * 3 + k]!.set(c)),
    )

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.36, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#fff6d8',
        transparent: true,
        depthTest: false,
      }),
    )
    this.marker.renderOrder = 1
    this.scene.add(this.marker)

    const dot2 = document.createElement('canvas')
    dot2.width = dot2.height = 64
    const ctx = dot2.getContext('2d')!
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.22, 'rgba(255,240,190,.9)')
    gradient.addColorStop(0.5, 'rgba(255,214,120,.25)')
    gradient.addColorStop(1, 'rgba(255,200,90,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    const texture = new THREE.CanvasTexture(dot2)
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.glow.renderOrder = 5
    const points = () => {
      const result = new THREE.Points(
        new THREE.BufferGeometry(),
        new THREE.PointsMaterial({
          map: texture,
          color: '#ffe58f',
          sizeAttenuation: false,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          // A firefly behind a wall still shines.
          depthTest: false,
        }),
      )
      result.frustumCulled = false
      result.renderOrder = 4
      return result
    }
    this.sparks = points()
    this.swarm = points()
    this.scene.add(this.sparks, this.swarm, this.glow)
    this.buildLamp()
    this.scene.add(this.lamp, this.gaps)

    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.cancel)
    canvas.addEventListener('lostpointercapture', this.cancel)
  }

  // ------------------------------------------------------------------- level

  private clear() {
    for (const view of this.views) {
      view.mesh.geometry.dispose()
      view.material.dispose()
    }
    this.views = []
    this.wheels.length = 0
    this.world.clear()
    this.gaps.clear()
  }

  load(game: Game) {
    this.clear()
    this.press = null
    this.game = game
    const { level } = game

    const { mood } = level
    mood.sky.forEach((c, i) => shared.uSky.value[i]!.set(c))
    mood.dusk.forEach((c, i) => shared.uDusk.value[i]!.set(c))
    shared.uShade.value.set(mood.shade)
    shared.uGlow.value.set(mood.glow)
    mood.tones.forEach((tone, i) =>
      tone.forEach((c, k) => shared.uTones.value[i * 3 + k]!.set(c)),
    )
    // The cat has the same fur everywhere.
    ;['#f7b267', '#e08e50', '#bf6d52'].forEach((c, k) =>
      shared.uTones.value[7 * 3 + k]!.set(c),
    )
    shared.uLit.value = this.litTo = 0
    this.flash = 0

    this.views = level.groups.map((part): View => {
      const material = blockMaterial()
      const mesh = new THREE.Mesh(partGeometry(part), material)
      mesh.frustumCulled = false
      const object = new THREE.Group()
      object.matrixAutoUpdate = false
      object.add(mesh)
      for (const item of part.decor) {
        if (item.kind !== 'wheel') continue
        const wheel = new THREE.Mesh(this.wheelShape, material)
        wheel.position.set(...item.at)
        wheel.frustumCulled = false
        object.add(wheel)
        this.wheels.push(wheel)
      }
      this.world.add(object)
      const model = game.parts.find((p) => p.id === part.id)
      return {
        part,
        model,
        object,
        mesh,
        material,
        live: model
          ? part.mover!.auto
            ? game.state()[part.id]!
            : model.value()
          : 0,
        folded: 0,
      }
    })
    // The picture holds every place where the robot can stand.
    const { bounds } = this
    bounds.x0 = bounds.y0 = Infinity
    bounds.x1 = bounds.y1 = -Infinity
    this.points = []
    const everywhere = level.groups.flatMap((group) => {
      const { mover } = group
      if (!mover) return [game.graph()]
      const { min = 0, max = 3 } = mover
      return Array.from({ length: max - min + 1 }, (_, i) =>
        graphOf(
          game.compiled,
          settle(level, { ...game.state(), [group.id]: min + i }),
        ),
      )
    })
    for (const { center, active } of everywhere.flatMap((g) => g.spots)) {
      if (!active) continue
      this.points.push(v3(center))
      const [x, y] = project(center)
      bounds.x0 = Math.min(bounds.x0, x - 1)
      bounds.x1 = Math.max(bounds.x1, x + 1)
      bounds.y0 = Math.min(bounds.y0, y - 1.7)
      bounds.y1 = Math.max(bounds.y1, y + 2.4)
    }
    for (const { blocks } of level.groups) {
      for (const block of blocks) {
        if (block.kind !== 'water') continue
        const [x, y] = project(block.at)
        bounds.x0 = Math.min(bounds.x0, x - 1)
        bounds.x1 = Math.max(bounds.x1, x + 1)
        bounds.y0 = Math.min(bounds.y0, y - 1.7)
      }
    }
    shared.uMist.value = level.mist ?? bounds.y0 + 0.4
    const frame = level.frame
    if (frame?.pad) {
      bounds.x0 -= frame.pad
      bounds.x1 += frame.pad
    }
    bounds.x0 += frame?.x ?? 0
    bounds.x1 += frame?.x ?? 0
    bounds.y0 += frame?.y ?? 0
    bounds.y1 += frame?.y ?? 0

    this.motes.length = 0
    for (const spot of game.sparks) {
      this.motes.push({ seed: spot, free: 0 })
    }
    for (const [points, count] of [
      [this.sparks, game.sparks.length],
      [this.swarm, SWARM],
    ] as const) {
      points.geometry.dispose()
      points.geometry = new THREE.BufferGeometry()
      points.geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      )
    }

    const look = level.start.look ?? '+z'
    this.facing = DIRS[look]
    this.joints = this.jointKeys()
    this.intro = 0
    this.markerLife = 0
    this.resize()
    this.update(0)
  }

  private buildLamp() {
    this.lamp.matrixAutoUpdate = false
    const material = blockMaterial()
    const iron = OWN + 7
    const m = new Mesher()
    // A post with a hook at the back corner of the tile.
    m.solid(
      new THREE.CylinderGeometry(0.035, 0.05, 2.2, 12),
      place([-0.4, 1.1, -0.4]),
      iron,
    )
    m.solid(
      new THREE.CylinderGeometry(0.1, 0.13, 0.12, 16),
      place([-0.4, 0.06, -0.4]),
      iron,
    )
    m.solid(
      new THREE.TorusGeometry(0.283, 0.032, 10, 20, Math.PI),
      place([-0.2, 2.18, -0.2], 1, [0, -Math.PI / 4, 0]),
      iron,
    )
    m.solid(
      new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8),
      place([0, 2.12, 0]),
      iron,
    )
    m.solid(new THREE.ConeGeometry(0.25, 0.17, 6), place([0, 2.02, 0]), iron)
    m.solid(
      new THREE.CylinderGeometry(0.17, 0.13, 0.05, 6),
      place([0, 1.6, 0]),
      iron,
    )
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      m.solid(
        new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6),
        place([Math.sin(a) * 0.18, 1.79, Math.cos(a) * 0.18]),
        iron,
      )
    }
    const post = new THREE.Mesh(m.build(), material)
    post.frustumCulled = false
    const g = new Mesher()
    g.solid(
      new THREE.CylinderGeometry(0.175, 0.14, 0.34, 6),
      place([0, 1.79, 0]),
      OWN + 7,
    )
    this.lampLight = new THREE.Mesh(
      g.build(),
      new THREE.MeshBasicMaterial({ color: '#7d7fa8' }),
    )
    this.lampLight.frustumCulled = false
    this.lamp.add(post, this.lampLight)
  }

  /** Keys of the false joints, to notice when a new one appears. */
  private jointKeys() {
    return this.game!.graph().edges.flatMap((list, from) =>
      list.filter((e) => !e.real).map((e) => `${from}-${e.to}`),
    )
  }

  resize() {
    // The place under the finger is another one now.
    this.press = null
    const { canvas, bounds } = this
    this.width = canvas.clientWidth || 1
    this.height = canvas.clientHeight || 1
    // On a phone that lies on its side the buttons are beside the level.
    this.inset =
      this.width > this.height && this.height < 560
        ? { top: 6, bottom: 0 }
        : { top: 84, bottom: 56 }
    this.renderer.setSize(this.width, this.height, false)
    this.renderer.getDrawingBufferSize(shared.uScreen.value)
    const free = Math.max(120, this.height - this.inset.top - this.inset.bottom)
    this.zoom = Math.min(
      this.width / (bounds.x1 - bounds.x0),
      free / (bounds.y1 - bounds.y0),
      78,
    )
    const middle = [
      (bounds.x0 + bounds.x1) / 2,
      (bounds.y0 + bounds.y1) / 2,
    ] as const
    const shift = (this.inset.top - this.inset.bottom) / 2 / this.zoom
    // Any point of the view line works: only its place on the screen counts.
    const right = new THREE.Vector3(1, 0, -1).normalize()
    const up = new THREE.Vector3(-1, 2, -1).normalize()
    this.center
      .set(0, 0, 0)
      .addScaledVector(right, middle[0])
      .addScaledVector(up, middle[1] + shift)
    this.frameShow()
    this.aimCamera()
  }

  /** Fits the level into the picture that shows the trick. */
  private frameShow() {
    const dir = viewFrom(SHOW_YAW, SHOW_PITCH)
    const right = new THREE.Vector3(0, 1, 0).cross(dir).normalize()
    const up = dir.clone().cross(right)
    const box = new THREE.Box3()
    for (const p of this.points) {
      const flat = new THREE.Vector3(p.dot(right), p.dot(up), p.dot(dir))
      box.expandByPoint(flat.clone().add(new THREE.Vector3(1.4, 2.6, 0)))
      box.expandByPoint(flat.add(new THREE.Vector3(-1.4, -1, 0)))
    }
    const size = box.getSize(new THREE.Vector3())
    const middle = box.getCenter(new THREE.Vector3())
    // The words are above the level, and the big button is below it.
    const [above, below] = this.inset.top > 50 ? [150, 150] : [70, 20]
    this.wide = Math.min(
      this.width / size.x,
      Math.max(120, this.height - above - below) / size.y,
      this.zoom,
    )
    this.middle
      .set(0, 0, 0)
      .addScaledVector(right, middle.x)
      .addScaledVector(up, middle.y + (above - below) / 2 / this.wide)
      .addScaledVector(dir, middle.z)
  }

  private aimCamera() {
    const { camera } = this
    const zoom =
      (this.zoom + (this.wide - this.zoom) * this.peek) *
      (0.94 + 0.06 * this.intro)
    const center = this.center.clone().lerp(this.middle, this.peek)
    camera.left = -this.width / 2 / zoom
    camera.right = this.width / 2 / zoom
    camera.top = this.height / 2 / zoom
    camera.bottom = -this.height / 2 / zoom
    const yaw = Math.PI / 4
    const pitch = Math.asin(1 / Math.sqrt(3))
    const dir = viewFrom(
      yaw + (SHOW_YAW + this.sway - yaw) * this.peek,
      pitch + (SHOW_PITCH - pitch) * this.peek,
    )
    if (this.peek === 0) dir.copy(VIEW)
    camera.position.copy(center).addScaledVector(dir, 100)
    camera.up.set(0, 1, 0)
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    shared.uUp.value.set(0, 1, 0).applyQuaternion(camera.quaternion)
  }

  // ------------------------------------------------------------------- input

  private toScreen(p: THREE.Vector3 | Vec): [number, number] {
    const v = p instanceof THREE.Vector3 ? p.clone() : v3(p)
    v.project(this.camera)
    return [((v.x + 1) / 2) * this.width, ((1 - v.y) / 2) * this.height]
  }

  /** Middle of a spot on the page, for the hint and the tests. */
  spotOnScreen(id: number): [number, number] {
    const spot = this.game!.graph().spots[id]!
    return this.toScreen(add(spot.center, spot.normal, 0.05))
  }

  /** Where a finger is after it moved a part by some notches. */
  handleOnScreen(id: string, by: number): [number, number] {
    const view = this.views.find((v) => v.part.id === id)!
    const mover = view.part.mover!
    const turn = this.parentTurn(view)
    const p = this.handle(view)
    if (mover.kind === 'slide') {
      return this.toScreen(
        p.add(v3(DIRS[mover.dir!]).multiplyScalar(by).applyQuaternion(turn)),
      )
    }
    const pivot = v3(mover.pivot!).applyMatrix4(this.parentMatrix(view))
    const axis = AXES[mover.axis!].clone().applyQuaternion(turn)
    const arm = p.clone().sub(pivot)
    const high = arm.dot(axis)
    arm.addScaledVector(axis, -high)
    if (arm.length() < 0.3) {
      // The handle is the middle of the turn. The far end shows the way.
      arm.copy(this.farEnd(view)).sub(pivot)
      arm.addScaledVector(axis, -arm.dot(axis))
    }
    arm.applyAxisAngle(axis, (Math.PI / 2) * by)
    return this.toScreen(pivot.addScaledVector(axis, high).add(arm))
  }

  /** The way of a finger that moves a part by one notch. */
  handlePath(id: string, by = 1): [number, number][] {
    return Array.from({ length: 19 }, (_, i) =>
      this.handleOnScreen(id, (by * i) / 18),
    )
  }

  private parentMatrix(view: View) {
    const parent = this.views.find((v) => v.part.id === view.part.parent)
    return parent ? parent.object.matrix : new THREE.Matrix4()
  }
  private parentTurn(view: View) {
    return new THREE.Quaternion().setFromRotationMatrix(this.parentMatrix(view))
  }

  /** The crank or knob of a part, or the top of its far end. */
  private handle(view: View) {
    const { decor } = view.part
    const knob = decor.find((d) => d.kind === 'crank' || d.kind === 'knob')
    if (knob) return v3(knob.at).applyMatrix4(view.object.matrix)
    return this.farEnd(view)
  }

  private farEnd(view: View) {
    const { blocks, mover } = view.part
    const pivot = v3(mover!.pivot ?? blocks[0]!.at)
    const away = (at: Vec) => v3(at).distanceTo(pivot)
    const end = blocks.reduce((a, b) => (away(b.at) > away(a.at) ? b : a))
    const face = mover!.kind === 'turn' ? AXES[mover!.axis!] : Y
    return v3(end.at)
      .addScaledVector(face, 0.5)
      .applyMatrix4(view.object.matrix)
  }

  private rayTo(x: number, y: number) {
    this.raycaster.setFromCamera(
      new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2),
      this.camera,
    )
    return this.raycaster.ray
  }

  // The browser calls these, so they need the context of the app.
  private readonly down = wrap((event: PointerEvent) => {
    // One finger plays. The others only rest on the glass.
    if (!this.game || this.press || this.peekTo) return
    this.canvas.setPointerCapture?.(event.pointerId)
    const { x, y } = this.local(event)
    const grab = this.pick(x, y)
    this.press = { id: event.pointerId, x, y, far: false, grab, drag: null }
  })

  private readonly move = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    const { x, y } = this.local(event)
    if (Math.hypot(x - press.x, y - press.y) >= 9) press.far = true
    if (!press.far || !press.grab) return
    // The robot finishes its step first. It may be on this part after it.
    if (!press.drag) {
      game.target.set(null)
      game.hint.set(null)
      if (game.step()) {
        press.late = true
        return
      }
      if (!game.mayMove(press.grab.view.model!)) {
        this.press = null
        this.refuse()
        return
      }
      // After a wait the part starts from where the finger is now.
      press.drag = press.late
        ? this.startDrag(press.grab, x, y)
        : this.startDrag(press.grab, press.x, press.y)
    }
    this.drag(press.grab.view, press.drag, x, y)
  })

  private readonly up = wrap((event: PointerEvent) => {
    const { game, press } = this
    if (!game || press?.id !== event.pointerId) return
    this.press = null
    if (press.drag) {
      const { live, part, model } = press.grab!.view
      // A short pull means one notch. Nobody has to finish the whole turn.
      const { x, y } = this.local(event)
      const swipe = Math.hypot(x - press.x, y - press.y)
      const way = live - model!.value()
      const notches =
        Math.abs(way) < 1
          ? Math.sign(way) * Number(Math.abs(way) > (swipe > 26 ? 0.05 : 0.2))
          : Math.round(way)
      const { min = -Infinity, max = Infinity } = part.mover!
      // `+ 0` makes a zero of a negative zero.
      const value = Math.max(min, Math.min(max, model!.value() + notches)) + 0
      if (
        value !== model!.value() &&
        game.mayMove(model!) &&
        game.fits(model!, value)
      ) {
        game.moves.set((n) => n + 1)
        model!.value.set(value)
      }
      return
    }
    if (press.far) {
      // A tap of a small child slides a little.
      const { x, y } = this.local(event)
      if (!press.grab) this.tap(x, y)
      return
    }
    if (press.grab?.onHandle) {
      const { model, part } = press.grab.view
      if (game.nudge(model!)) {
        this.events.onNotch?.(part.id, game.state()[part.id]!)
      } else this.refuse()
      return
    }
    this.tap(press.x, press.y)
  })

  /** The part goes back to where it was. */
  private readonly cancel = wrap((event?: PointerEvent) => {
    if (!event || this.press?.id === event.pointerId) this.press = null
  })

  private refuse() {
    this.robot.no()
    this.events.onNo?.()
  }

  private local(event: PointerEvent) {
    const box = this.canvas.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  /** The part under the finger. Small fingers get some room. */
  private pick(x: number, y: number): Grab | null {
    let close: View | null = null
    let distance = 44
    for (const view of this.views) {
      if (!view.part.mover || view.part.mover.auto) continue
      if (!view.part.decor.some((d) => d.kind === 'crank' || d.kind === 'knob'))
        continue
      const [hx, hy] = this.toScreen(this.handle(view))
      const d = Math.hypot(hx - x, hy - y)
      if (d < distance) {
        distance = d
        close = view
      }
    }
    if (close) {
      return { view: close, onHandle: true, point: this.handle(close) }
    }
    this.rayTo(x, y)
    const hits = this.raycaster.intersectObjects(
      this.views.map((v) => v.mesh),
      false,
    )
    const top = hits[0]?.object
    let view = this.views.find((v) => v.mesh === top)
    while (view && !view.part.mover) {
      view = this.views.find((v) => v.part.id === view!.part.parent)
    }
    return view && !view.part.mover!.auto
      ? { view, onHandle: false, point: hits[0]!.point }
      : null
  }

  private pivotOf(view: View, high: number) {
    const mover = view.part.mover!
    const axis = AXES[mover.axis!]
      .clone()
      .applyQuaternion(this.parentTurn(view))
    return v3(mover.pivot!)
      .applyMatrix4(this.parentMatrix(view))
      .addScaledVector(axis, high)
  }

  /** Where a point is along the axis of a turn, from the pivot. */
  private heightOf(view: View, point: THREE.Vector3) {
    const mover = view.part.mover!
    if (mover.kind !== 'turn') return 0
    const pivot = v3(mover.pivot!).applyMatrix4(this.parentMatrix(view))
    const axis = AXES[mover.axis!]
      .clone()
      .applyQuaternion(this.parentTurn(view))
    return point.clone().sub(pivot).dot(axis)
  }

  /** Angle of the finger around the axis, seen in the plane of the turn. */
  private angleAt(view: View, x: number, y: number, high: number) {
    const mover = view.part.mover!
    if (mover.kind !== 'turn') return 0
    const parent = this.parentMatrix(view)
    const pivot = v3(mover.pivot!).applyMatrix4(parent)
    const axis = AXES[mover.axis!]
      .clone()
      .applyQuaternion(this.parentTurn(view))
      .normalize()
    // The plane goes through the point that the finger holds.
    pivot.addScaledVector(axis, high)
    const ray = this.rayTo(x, y)
    const k = pivot.clone().sub(ray.origin).dot(axis) / ray.direction.dot(axis)
    const p = ray.origin.clone().addScaledVector(ray.direction, k).sub(pivot)
    const u = mover.axis === 'y' ? Z : mover.axis === 'x' ? Y : X
    const right = u.clone().applyQuaternion(this.parentTurn(view))
    const up = axis.clone().cross(right)
    return Math.atan2(p.dot(up), p.dot(right))
  }

  private startDrag({ view, point }: Grab, x: number, y: number): Drag {
    view.model!.shown.set(null)
    const high = this.heightOf(view, point)
    return {
      from: view.live,
      x,
      y,
      high,
      angle: this.angleAt(view, x, y, high),
      notch: Math.round(view.live),
    }
  }

  private drag(view: View, drag: Drag, x: number, y: number) {
    const mover = view.part.mover!
    const { id } = view.part
    const { min, max } = mover
    /** Notches for a finger that goes along a straight line on the screen. */
    const along = (a: [number, number], b: [number, number]) => {
      const cx = b[0] - a[0]
      const cy = b[1] - a[1]
      return ((x - drag.x) * cx + (y - drag.y) * cy) / (cx * cx + cy * cy)
    }
    if (mover.kind === 'slide') {
      drag.from += along(this.handleOnScreen(id, 0), this.handleOnScreen(id, 1))
    } else if (min !== undefined && max! - min === 1) {
      // A small child pulls a hinge straight to where it has to be. Fine.
      drag.from += along(
        this.handleOnScreen(id, min - view.live),
        this.handleOnScreen(id, max! - view.live),
      )
    } else {
      const angle = this.angleAt(view, x, y, drag.high)
      let by = angle - drag.angle
      if (by > Math.PI) by -= Math.PI * 2
      if (by < -Math.PI) by += Math.PI * 2
      drag.angle = angle
      // Close to the pivot an angle says nothing. A swipe does.
      const [px, py] = this.toScreen(this.pivotOf(view, drag.high))
      if (Math.hypot(drag.x - px, drag.y - py) < this.zoom * 0.9) {
        by = ((x - drag.x) / this.zoom) * (mover.axis === 'y' ? 0.9 : -0.9)
      }
      drag.from += by / (Math.PI / 2)
    }
    drag.x = x
    drag.y = y
    let live = drag.from
    if (min !== undefined && max !== undefined) {
      if (live < min) live = min - Math.min(0.12, (min - live) * 0.25)
      if (live > max) live = max + Math.min(0.12, (live - max) * 0.25)
    }
    view.live = live
    const notch = Math.round(live)
    if (notch !== drag.notch) {
      drag.notch = notch
      this.events.onNotch?.(id, normalize(mover, notch))
    }
  }

  private tap(x: number, y: number) {
    const game = this.game!
    const [rx, ry] = this.toScreen(
      this.robot.root.position
        .clone()
        .add(
          new THREE.Vector3(0, 0.6, 0).applyQuaternion(
            this.robot.root.quaternion,
          ),
        ),
    )
    const spots = game.graph().spots
    let best: PlacedSpot | null = null
    let distance = 46
    for (const spot of spots) {
      if (!spot.active || !spot.visible) continue
      const [sx, sy] = this.spotOnScreen(spot.spot.id)
      // A place that the robot can reach wins over a closer one it cannot.
      const d =
        Math.hypot(sx - x, (sy - y) * 1.35) +
        (game.canReach(spot.spot.id) ? 0 : 12)
      if (d < distance) {
        distance = d
        best = spot
      }
    }
    if (
      Math.hypot(rx - x, ry - y) < 26 &&
      (!best || best.spot.id === game.at())
    ) {
      this.robot.wave()
      this.events.onPet?.()
      return
    }
    if (!best) return
    const { id } = best.spot
    this.marker.position.copy(v3(add(best.center, best.normal, 0.04)))
    this.marker.quaternion.setFromUnitVectors(Y, v3(best.normal))
    this.markerLife = 1
    if (game.canReach(id)) {
      ;(this.marker.material as THREE.MeshBasicMaterial).color.set('#fff6d8')
      void game.walk(id)
    } else {
      ;(this.marker.material as THREE.MeshBasicMaterial).color.set('#ff8f8a')
      void this.goNear(best)
    }
  }

  /** Goes as far as it can, so the player sees where the way ends. */
  private async goNear({ center }: PlacedSpot) {
    const game = this.game!
    const spots = game.graph().spots
    const [tx, ty] = project(center)
    const far = (spot: PlacedSpot) => {
      const [x, y] = project(spot.center)
      return Math.hypot(x - tx, y - ty)
    }
    const here = spots[game.step()?.edge.to ?? game.at()]!
    let end = here
    for (const spot of spots) {
      if (!spot.active || far(spot) > far(end) - 0.01) continue
      if (game.canReach(spot.spot.id)) end = spot
    }
    const { id } = end.spot
    if (end !== here) await wrap(game.walk(id))
    if (game !== this.game || game.at() !== id || game.walking()) return
    const [x, y] = project(end.center)
    this.lookAt(end.normal, tx - x, ty - y)
    this.refuse()
  }

  /** Turns the robot to a place on the screen. */
  private lookAt(up: Vec, dx: number, dy: number) {
    let best = -Infinity
    for (const dir of Object.values(DIRS)) {
      if (dot(dir, up) !== 0) continue
      const [x, y] = project(dir)
      const k = x * dx + y * dy
      if (k > best) {
        best = k
        this.facing = dir
      }
    }
  }

  // ------------------------------------------------------------------- frame

  private place(view: View) {
    const { mover } = view.part
    const m = view.object.matrix.identity()
    if (mover?.kind === 'slide') {
      const d = DIRS[mover.dir!]
      m.makeTranslation(d[0] * view.live, d[1] * view.live, d[2] * view.live)
    } else if (mover) {
      const pivot = v3(mover.pivot!)
      if (mover.pop) {
        const out = Math.sin(view.live * Math.PI) ** 2 * mover.pop
        pivot.addScaledVector(AXES[mover.axis!], out)
      }
      m.makeTranslation(pivot)
        .multiply(
          new THREE.Matrix4().makeRotationAxis(
            AXES[mover.axis!],
            (view.live * Math.PI) / 2,
          ),
        )
        .multiply(
          new THREE.Matrix4().makeTranslation(v3(mover.pivot!).negate()),
        )
    }
    if (view.part.parent) m.premultiply(this.parentMatrix(view))
    view.object.matrixWorldNeedsUpdate = true
  }

  update(dt: number) {
    const { game } = this
    if (!game) return
    const time = (shared.uTime.value += dt)
    const state = game.state()
    if (this.peekTo) this.press = null

    // Parts run after their values.
    for (const view of this.views) {
      const { mover } = view.part
      if (mover) {
        const held = this.press?.drag && this.press.grab?.view === view
        const model = view.model!
        const goal = game.goalOf(model)
        if (!held) {
          const gap = goal - view.live
          if (Math.abs(gap) < 0.002) {
            view.live = goal
            if (model.shown() !== goal) {
              model.shown.set(goal)
              this.landed(view)
            }
          } else {
            const speed = mover.auto ? 3.2 : 13
            const by = gap * Math.min(1, dt * speed)
            view.live +=
              Math.sign(gap) *
              Math.max(Math.abs(by), Math.min(Math.abs(gap), dt * 0.25))
          }
        }
      }
      this.place(view)
    }

    // A fold that depends on the poses holds when all parts are in place. The
    // last bit of the way counts as there, or a pillar would cover the robot.
    const close = this.views.every(
      ({ model, live }) =>
        !model ||
        (model.shown() !== null && Math.abs(live - game.goalOf(model)) < 0.15),
    )
    for (const view of this.views) {
      const { part, material } = view
      const on =
        part.fold && (!part.foldWhen || (close && part.foldWhen(state)))
      view.folded = on ? 1 : 0
      material.uniforms.uFold!.value = view.folded
      material.uniforms.uFlash!.value = this.flash
    }
    this.flash = Math.max(0, this.flash - dt * 2.2)

    // Parts that move shine until somebody touches the level.
    const call = game.moves() || game.won() ? 0 : 1
    shared.uCall.value += (call - shared.uCall.value) * Math.min(1, dt * 4)

    if (game.won() && !this.litTo) {
      this.litTo = 1
      // Shows its happy face.
      this.facing = [0, 0, 1]
    }
    const lit = shared.uLit
    lit.value += Math.max(-dt, Math.min(dt * 0.55, this.litTo - lit.value))
    this.intro += (1 - this.intro) * Math.min(1, dt * 2.6)

    // Look behind the trick, and back.
    const before = this.peek
    this.peek += (this.peekTo - this.peek) * Math.min(1, dt * 4.5)
    if (Math.abs(this.peekTo - this.peek) < 0.003) this.peek = this.peekTo
    this.peekTime = this.peek > 0 ? this.peekTime + dt : 0
    // It rests at the clearest side, and sways a little to show the depth.
    this.sway = Math.sin(this.peekTime * 0.8) * 0.13
    this.placeGaps()
    shared.uFoldOn.value = this.peek > 0 ? 0 : 1
    if (before !== this.peek || this.peek > 0 || this.intro < 0.999)
      this.aimCamera()

    this.placeRobot(dt)
    this.placeLamp(time, lit.value)
    this.placeSparks(dt, time, lit.value)

    const wet = game.still() && game.level.wet?.(state) ? 1 : 0
    shared.uWet.value += (wet - shared.uWet.value) * Math.min(1, dt * 3)
    for (const wheel of this.wheels) {
      wheel.rotation.x -= dt * 2.2 * shared.uWet.value
    }
    const moon = shared.uMoon.value
    moon.w += (this.moon - moon.w) * Math.min(1, dt * 1.2)
    moon.x = this.width > this.height ? 0.72 : 0.66
    moon.y = this.width > this.height ? 0.7 : 0.665
    moon.z = this.width > this.height ? 0.17 : 0.27

    this.markerLife = Math.max(0, this.markerLife - dt * 1.7)
    this.marker.visible = this.markerLife > 0
    this.marker.scale.setScalar(0.7 + 0.6 * (1 - this.markerLife))
    ;(this.marker.material as THREE.MeshBasicMaterial).opacity = this.markerLife
  }

  /**
   * Beads between the two edges of a false joint. They lie along the view, so
   * the player sees one point, until the camera leaves its place.
   */
  private placeGaps() {
    const game = this.game!
    this.gaps.visible = this.peek > 0
    if (!this.gaps.visible) {
      if (this.gaps.children.length) this.gaps.clear()
      return
    }
    if (!this.gaps.children.length) {
      const { edges, spots } = game.graph()
      const joints = game.crossed().length
        ? game.crossed()
        : edges.flatMap((list, from) =>
            list
              .filter((e) => !e.real && from < e.to)
              .map((e) => ({ from, to: e.to, out: e.out, in: e.in })),
          )
      const unique = new Map(
        joints.map((j) => [[j.from, j.to].sort().join(), j]),
      )
      const pairs = game.level.gaps?.(game.state()) ?? []
      for (const joint of unique.values()) {
        pairs.push([
          spots[joint.from]!.ports[joint.out]!.mid,
          spots[joint.to]!.ports[joint.in]!.mid,
        ])
      }
      for (const pair of pairs) {
        const a = v3(pair[0])
        const b = v3(pair[1])
        const count = Math.round(a.distanceTo(b) * 2.2)
        for (let i = 0; i <= count; i++) {
          const bead = new THREE.Mesh(BEAD, BEAD_PAINT)
          bead.position.copy(a).lerp(b, i / count)
          bead.renderOrder = 5
          this.gaps.add(bead)
        }
      }
    }
    BEAD_PAINT.opacity = this.peek
    const time = shared.uTime.value
    this.gaps.children.forEach((bead, i) =>
      bead.scale.setScalar(1 + 0.45 * Math.sin(time * 6 - i * 0.7)),
    )
  }

  private landed(view: View) {
    const now = this.jointKeys()
    const fresh = now.some((k) => !this.joints.includes(k))
    this.joints = now
    if (fresh) this.flash = 1
    this.events.onSnap?.(view.part.id, fresh)
  }

  private readonly pose = new THREE.Matrix4()
  /** Snapped poses, and the state they belong to. */
  private rest = new Map<string, Pose>()
  private restOf: State | null = null
  private viewOf(spot: PlacedSpot): View {
    return this.views.find((v) => v.part.id === spot.spot.group)!
  }

  private placeRobot(dt: number) {
    const game = this.game!
    const { robot } = this
    const graph = game.graph()
    const step = game.step()
    const from = graph.spots[step?.from ?? game.at()]!
    const position = new THREE.Vector3()
    let up = v3(from.normal)
    let fold = from.fold * this.viewOf(from).folded
    let climb = 0

    if (step) {
      const to = graph.spots[step.edge.to]!
      const out = from.ports[step.edge.out]!
      const into = to.ports[step.edge.in]!
      const k = Math.max(
        0,
        Math.min(1, (performance.now() - step.start) / step.ms),
      )
      const first = k < 0.5
      const local = first ? k * 2 : k * 2 - 1
      if (first) position.copy(v3(from.center)).lerp(v3(out.mid), local)
      else position.copy(v3(into.mid)).lerp(v3(to.center), local)
      // Same place on the screen, but in front of both floors.
      const gapFrom = 0
      const gapTo = (project3(into.mid) - project3(out.mid)) / 3
      const a = from.fold + gapFrom
      const b = to.fold + gapTo
      const front = Math.max(a, b)
      fold = first ? front : front - gapTo
      this.facing = first ? out.out : scaleVec(into.out, -1)
      if (step.edge.bend) {
        up = v3(from.normal).lerp(v3(to.normal), k).normalize()
      } else {
        climb = Math.sign(
          Math.round(
            (to.center[1] - into.mid[1] + out.mid[1] - from.center[1]) * 100,
          ),
        )
      }
    } else {
      // Rides with the part under it.
      const view = this.viewOf(from)
      position.copy(v3(from.spot.center)).applyMatrix4(view.object.matrix)
      const state = game.state()
      if (this.restOf !== state) {
        this.restOf = state
        this.rest = poses(game.level, state)
      }
      const rest = this.rest.get(from.spot.group)!
      this.pose.set(
        ...rest.r[0],
        0,
        ...rest.r[1],
        0,
        ...rest.r[2],
        0,
        0,
        0,
        0,
        1,
      )
      const extra = new THREE.Quaternion()
        .setFromRotationMatrix(view.object.matrix)
        .multiply(
          new THREE.Quaternion().setFromRotationMatrix(this.pose).invert(),
        )
      up.applyQuaternion(extra)
      if (Math.abs(1 - Math.abs(extra.w)) > 1e-5) this.ride.copy(extra)
      else if (this.ride.w !== 1) {
        // Keep the new direction after the ride.
        const f = v3(this.facing).applyQuaternion(this.ride)
        this.facing = [Math.round(f.x), Math.round(f.y), Math.round(f.z)]
        this.ride.identity()
      }
    }
    this.climb += (climb - this.climb) * Math.min(1, dt * 10)

    const forward = v3(this.facing).applyQuaternion(this.ride)
    forward.addScaledVector(up, -forward.dot(up)).normalize()
    if (forward.lengthSq() < 0.1) forward.set(0, 0, 1)
    const side = up.clone().cross(forward)
    const turn = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(side, up, forward),
    )
    if (dt === 0) this.quaternion.copy(turn)
    else this.quaternion.slerp(turn, Math.min(1, dt * 13))

    if (this.peek === 0) position.addScalar(fold)
    robot.root.position.copy(position)
    robot.root.quaternion.copy(this.quaternion)
    robot.update(dt, !!step, this.climb)
    this.lastRobot.copy(position)
  }
  private readonly ride = new THREE.Quaternion()

  private placeLamp(time: number, lit: number) {
    const game = this.game!
    const goal = game.graph().spots[game.goal]!
    const view = this.viewOf(goal)
    // The post stays behind the robot, however the floor under it turns.
    const at = v3(goal.spot.center).applyMatrix4(view.object.matrix)
    if (this.peek === 0) at.addScalar(goal.fold * view.folded)
    const m = this.lamp.matrix.makeTranslation(at)
    this.lamp.matrixWorldNeedsUpdate = true
    const color = (this.lampLight.material as THREE.MeshBasicMaterial).color
    color.set('#63658f').lerp(new THREE.Color('#fff0b0'), Math.min(1, lit * 3))
    this.glow.position.set(0, 1.79, 0).applyMatrix4(m)
    const beat = 1 + Math.sin(time * 2.3) * 0.05
    this.glow.scale.setScalar((0.8 + lit * 1.7) * beat)
    this.glow.material.opacity = 0.25 + 0.4 * Math.min(1, lit * 2)
  }

  private placeSparks(dt: number, time: number, lit: number) {
    const game = this.game!
    const spots = game.graph().spots
    const p = this.sparks.geometry.getAttribute('position')
    const swarm = this.swarm.geometry.getAttribute('position')
    const found = game.found()
    game.sparks.forEach((id, i) => {
      const spot = spots[id]!
      const view = this.viewOf(spot)
      const mote = this.motes[i]!
      const q = v3(spot.spot.center)
        .addScaledVector(
          v3(spot.spot.normal),
          0.62 + Math.sin(time * 2 + mote.seed) * 0.08,
        )
        .applyMatrix4(view.object.matrix)
      q.x += Math.sin(time * 1.3 + mote.seed) * 0.12
      q.z += Math.cos(time * 1.7 + mote.seed) * 0.12
      if (found.includes(i)) {
        // Follows the robot.
        mote.free = Math.min(1, mote.free + dt * 1.6)
        const near = this.lastRobot.clone()
        near.x += Math.sin(time * 2.6 + i) * 0.45
        near.y += 1.35 + Math.sin(time * 4) * 0.12
        near.z += Math.cos(time * 2.6 + i) * 0.45
        q.lerp(near, mote.free)
      } else if (this.peek === 0) q.addScalar(spot.fold * view.folded + 0.4)
      p.setXYZ(i, q.x, q.y, q.z)
    })
    p.needsUpdate = true
    const size = this.zoom * this.renderer.getPixelRatio()
    ;(this.sparks.material as THREE.PointsMaterial).size = size * 0.62

    // Free fireflies rise when the lantern burns.
    this.swarm.visible = lit > 0
    if (!this.swarm.visible) return
    ;(this.swarm.material as THREE.PointsMaterial).size = size * 0.26
    const { x0, x1, y0, y1 } = this.bounds
    for (let i = 0; i < SWARM; i++) {
      const s = this.seeds[i]!
      const life = (time * (0.05 + (s % 1) * 0.05) + s) % 1
      const show = Math.min(1, lit * 1.4) > (s * 3.7) % 1
      const x =
        x0 + ((s * 7.13) % 1) * (x1 - x0) + Math.sin(time * 0.7 + s) * 0.4
      const y = show ? y0 + life * (y1 - y0) * 1.1 : -999
      // From the screen back into the world, well in front of the level.
      const right = x / Math.SQRT2
      const up = y / Math.sqrt(6)
      swarm.setXYZ(i, right - up + 20, 2 * up + 20, -right - up + 20)
    }
    swarm.needsUpdate = true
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
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose()
        object.material.dispose()
      }
    })
    this.glow.material.map?.dispose()
    this.glow.material.dispose()
    this.wheelShape.dispose()
    this.renderer.dispose()
  }
}

const project3 = (p: Vec) => p[0] + p[1] + p[2]
const scaleVec = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k]

import { effect, peek, wrap } from '@reatom/core'
import * as THREE from 'three'

import type { Round } from '../chapter.ts'
import type { Garden } from '../model.ts'
import {
  add,
  type Block,
  directionOf,
  DIRS,
  dot,
  isTied,
  linksOf,
  type Look,
  lookOf,
  type Move,
  place,
  same,
  scale,
  SIDES,
  solve,
  type State,
  turnBy,
  type Vec,
  waterOf,
} from '../rules.ts'
import { Bloom } from './bloom.ts'
import { passes, spring, unfold } from './clock.ts'
import { Critters } from './critters.ts'
import { Finale } from './finale.ts'
import { Land, shadeCorners } from './land.ts'
import { isCalm } from './look.ts'
import {
  bamboo,
  Butterfly,
  halfBody,
  lotus,
  PathFlower,
  Pond,
  WaterStem,
  wing,
} from './parts.ts'
import { Quality } from './quality.ts'
import { aim, mix, Pen, v3 } from './shapes.ts'
import { Sky } from './sky.ts'
import { makeMaterials, soul, SPOTS } from './soul.ts'
import { Turning } from './turning.ts'
import { Tracks } from './tracks.ts'
import { SPOUT, Wink } from './wink.ts'

const Y = new THREE.Vector3(0, 1, 0)
/** One swipe over the whole width of a phone is half a turn. */
const SWIPE_YAW = 190
const SWIPE_PITCH = 110

/** Something rigid: the land, or one part. */
interface Piece {
  id: string | undefined
  object: THREE.Group
  /** Pose on the screen. It runs after the rules. */
  live: number
  speed: number
  /** The last place that it came to. */
  notch?: number
}
/** A finger holds a part. */
interface Pull {
  piece: Piece
  from: number
  angle: number
  high: number
}
interface Gate {
  id: string
  way: 'stone' | 'water'
  bud: boolean
  object: THREE.Object3D
  glow: THREE.MeshBasicMaterial
  /** Water that has no way falls from here. */
  fall?: THREE.Mesh
  open: number
}
interface Stem {
  id: string
  pipe: WaterStem
  grown: number
}
interface Wet {
  tile: number
  mesh: THREE.Object3D
  fill: number
  wait: number
}

const COLORS = {
  stone: '#f1ead9',
  kerb: '#d8ccb4',
  earth: '#e0a765',
  low: '#9c6340',
  gutter: '#86aebf',
  gate: '#e2705c',
  waterGate: '#3f9fd0',
  water: '#3cb4e6',
  green: '#6fbf57',
  sky: ['#7fb8dc', '#f3e6d2'],
}

/** Moments that a player can hear. Each comes with the first picture of it. */
export interface StageEvents {
  /** The finger turns the garden. 1 is a view, 0 is far away or already there. */
  near: (warmth: number) => void
  join: () => void
  open: () => void
  step: (force: number, wet: boolean) => void
  ripple: () => void
  phrase: (i: number) => void
  /** How many tiles have water, in every frame. */
  water: (tiles: number) => void
  fountain: () => void
  stem: () => void
  cup: () => void
  fern: () => void
  notch: (kind: string, value: number) => void
  butterfly: () => void
  petals: () => void
  no: () => void
  pour: () => void
  bloom: () => void
  breaks: () => void
}

export class Stage {
  readonly wink: Wink
  private readonly tracks = new Tracks()
  private ending: Finale | null = null
  private inFinale = false
  private readonly reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  )
  private readonly canvas: HTMLCanvasElement
  private readonly events: Partial<StageEvents>
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly world = new THREE.Group()
  private readonly camera = new THREE.OrthographicCamera(
    -5,
    5,
    5,
    -5,
    -100,
    200,
  )
  private readonly sun = new THREE.DirectionalLight('#fff0d4', 3.1)
  private readonly materials: Record<string, THREE.Material>
  private readonly sky: Sky
  readonly quality: Quality
  /** The land of the last garden. It takes the longest to build. */
  private land: { level: Garden['level']; object: THREE.Group } | null = null
  private readonly marker: THREE.Mesh<
    THREE.RingGeometry,
    THREE.MeshBasicMaterial
  >
  private markerLife = 0
  private game: Garden | null = null
  private pieces: Piece[] = []
  private gates: Gate[] = []
  private stems: Stem[] = []
  private wets: Wet[] = []
  private cups: {
    tile: number
    petals: THREE.Group[]
    water: THREE.Object3D
    full: number
  }[] = []
  private ferns: {
    id: string
    object: THREE.Group
    curl: THREE.Object3D
    grown: number
  }[] = []
  private rain: THREE.Group[] = []
  private fountains: { piece: string; object: THREE.Object3D }[] = []
  private flower: Bloom | null = null
  private readonly critters: Critters
  /** Water makes these places green: the joint, the steps of Wink, the flower. */
  private readonly spots = Array.from({ length: SPOTS }, () => ({
    at: new THREE.Vector3(),
    r: 0,
    to: 0,
    speed: 3,
  }))
  private trail = 0
  private call = 0
  /** Drops of water that run over the open way to the flower. */
  private readonly lights: THREE.Object3D[] = []
  private lightTime = 0
  private lightWay: Vec[] = []
  private lightState: State | null = null
  private life = 0
  /** The title shows the whole garden, as it was. */
  isTitle = false
  /** Seconds since the garden broke. */
  private intro = Infinity
  private readonly wind = new THREE.Vector2()
  private lastYaw = 0
  private sunHead: THREE.Object3D | null = null
  private sunArm: THREE.Object3D | null = null
  /** Half turns of the branch: 0 is to the right of Wink, 1 is to the left. */
  private sunSide = 0
  private halves: { object: THREE.Object3D; base: number }[] = []
  private readonly butterfly: Butterfly
  private pathFlower: PathFlower | null = null
  /** Seconds since the halves met. */
  private flight = 0
  private pond: Pond | null = null
  private bloom = 0
  /** The camera as it is drawn. */
  private look: Look = { yaw: 0, pitch: 35 }
  private readonly middle = new THREE.Vector3()
  private readonly target = new THREE.Vector3()
  private cells: Vec[] = [[0, 0, 0]]
  private width = 1
  private height = 1
  zoom = 40
  private readonly facing = new THREE.Vector3(1, 0, 0)
  private lastView: Vec | null = null
  /** Seconds since a stem has grown. The picture leans aside and shows it. */
  private lean = Infinity
  /** Seconds since a finger touched the sunflower. */
  private nod = Infinity
  private time = 0
  private wonTime = 0
  private press: {
    id: number
    x: number
    y: number
    far: boolean
    grab: { piece: Piece; point: THREE.Vector3 } | null
    pull: Pull | null
  } | null = null
  private readonly raycaster = new THREE.Raycaster()
  private unsubscribe = () => {}

  constructor(canvas: HTMLCanvasElement, events: Partial<StageEvents> = {}) {
    this.canvas = canvas
    this.events = events
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.materials = makeMaterials()
    this.sky = new Sky(this.materials)
    this.wink = new Wink(this.materials)
    this.wink.root.scale.setScalar(WINK)
    this.wink.onStep = (force) => {
      const game = this.game!
      const tile = game.level.blocks[game.step()?.from ?? game.state().at]
      const leaf = tile.part && game.level.parts[tile.part].kind === 'lily'
      this.events.step?.(force, !!leaf && this.isPoolFull())
    }
    this.butterfly = new Butterfly(this.materials)
    this.critters = new Critters(this.materials)
    for (let i = 0; i < 7; i++) {
      const pen = new Pen()
      pen.ball(0.2 - i * 0.02, i % 3 ? '#3fbdf2' : '#b8ecff', {}, 'glow', 12)
      const light = pen.build(this.materials)
      this.lights.push(light)
      this.scene.add(light)
    }
    this.sun.castShadow = true
    this.quality = new Quality(this.renderer, this.sun, () => this.resize())
    this.sun.shadow.normalBias = 0.04
    this.sun.shadow.radius = 3.5
    this.sun.shadow.intensity = 0.72
    this.sun.shadow.bias = -0.0006
    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.26, 0.36, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }),
    )
    this.marker.renderOrder = 4
    this.scene.add(
      this.sky.root,
      this.world,
      this.butterfly.root,
      this.critters.root,
      this.wink.root,
      this.tracks.mesh,
      this.marker,
      this.sun,
      this.sun.target,
      this.sky.fill,
    )
    canvas.addEventListener('pointerdown', this.down)
    canvas.addEventListener('pointermove', this.move)
    canvas.addEventListener('pointerup', this.up)
    canvas.addEventListener('pointercancel', this.cancel)
  }

  // ------------------------------------------------------------------ building

  load(game: Garden) {
    this.clear()
    this.canvas.style.opacity = '1'
    this.game = game
    const { level } = game
    const pens = new Map<string | undefined, Pen>()
    const penOf = (id?: string) => {
      let pen = pens.get(id)
      if (!pen) pens.set(id, (pen = new Pen()))
      return pen
    }
    const pieceOf = (id?: string) => {
      let piece = this.pieces.find((p) => p.id === id)
      if (!piece) {
        piece = { id, object: new THREE.Group(), live: 0, speed: 0 }
        this.pieces.push(piece)
        this.world.add(piece.object)
      }
      return piece.object
    }
    const { states } = solve(level)
    const open = openSides(game, states)
    const earth = new Pen()
    const land = new Land(earth, level)
    const isNew = this.land?.level !== level
    level.blocks.forEach((b, i) => {
      const part = b.part ? level.parts[b.part] : undefined
      const pen = penOf(b.part)
      const top = add(b.at, [0, 0.5, 0])
      const sides = open.get(i) ?? new Set<string>()
      const kind = part?.kind
      if (kind === 'fern' || kind === 'petal') return
      if (part?.kind === 'boat') {
        lotus(pen, b.at)
        return
      }
      if (part?.kind === 'lift') {
        // Under a gutter one bundle is enough.
        const first = level.blocks.findIndex((x) => x.part === b.part) === i
        if (b.type !== 'w' || first)
          bamboo(pen, b.at, part.max * part.pace + 1.8, SIDES)
        if (b.type === 'l') return
      }
      if (kind === 'sun') {
        pen.box([0.96, 0.12, 0.99], COLORS.green, {
          p: add(top, [0, -0.06, 0]),
        })
        return
      }
      if (kind === 'lily') {
        const jet = new Pen()
        jet.rod(0.3, 0.2, 1, '#5cc4ee', { p: [0, 0.5, 0] }, 'stream', 18)
        for (let k = 0; k < 6; k++)
          jet.rod(
            0.03,
            0.02,
            1,
            '#d8f4ff',
            {
              p: [Math.sin(k * 1.05) * 0.25, 0.5, Math.cos(k * 1.05) * 0.25],
            },
            'glow',
            5,
          )
        const object = jet.build(this.materials)
        object.position.set(...top)
        this.world.add(object)
        this.fountains.push({ piece: b.part!, object })
        pen.rod(
          0.42,
          0.48,
          0.1,
          COLORS.green,
          { p: add(top, [0, -0.05, 0]) },
          'matte',
          28,
        )
        return
      }
      if (!part) {
        if (isNew) {
          if (b.type === 'g') land.grass(b.at)
          else if (b.type === 'p') land.path(b.at, sides)
          else land.earth(b.at)
        }
        if (b.type !== 'g' && b.type !== 'p')
          this.buildWater(b, i, pen, pieceOf(b.part), sides)
        return
      }
      const grass = b.type === 'g'
      pen.box(
        [1, 0.86, 1],
        (k) => mix(COLORS.low, COLORS.earth, k),
        { p: add(b.at, [0, -0.07, 0]) },
        'matte',
        0.03,
      )
      pen.add(
        new THREE.IcosahedronGeometry(0.5, 1),
        (k) => mix('#6f6270', COLORS.low, k),
        {
          p: add(b.at, [0, -0.5, 0]),
          s: [0.98, 0.9, 0.98],
          r: [0, i * 1.7, 0],
        },
      )
      if (grass) {
        pen.box(
          [1.02, 0.18, 1.02],
          '#a9cf8c',
          { p: add(top, [0, -0.08, 0]) },
          'matte',
          0.06,
        )
        return
      }
      if (b.type === 'p') {
        pen.box(
          [0.99, 0.15, 0.99],
          COLORS.stone,
          { p: add(top, [0, -0.075, 0]) },
          'matte',
          0.02,
        )
        for (const [side, d] of Object.entries(DIRS)) {
          if (sides.has(side)) continue
          pen.box(
            [d[0] ? 0.1 : 1, 0.12, d[2] ? 0.1 : 1],
            COLORS.kerb,
            { p: add(add(top, d, 0.45), [0, 0.05, 0]) },
            'matte',
            0.03,
          )
        }
        return
      }
      this.buildWater(b, i, pen, pieceOf(b.part), sides)
    })
    if (isNew) {
      if (this.land) dispose(this.land.object)
      land.plants()
      const { boxes } = place(level, states[0])
      this.land = {
        level,
        object: earth.build(this.materials, shadeCorners(boxes)),
      }
    }
    pieceOf().add(this.land!.object)
    for (const [id, pen] of pens) pieceOf(id).add(pen.build(this.materials))
    this.buildGates(pieceOf)
    this.buildSunflower(pieceOf)
    this.buildFerns(pieceOf)
    this.buildGoal()
    this.buildButterfly(pieceOf)

    this.frame(states)
    this.look = level.look
    this.wonTime = this.bloom = 0
    this.wink.reset()
    this.tracks.reset()
    soul.uBrush.value.set(0, 0, 0, 0)
    // Bees leave slowly only when the garden of the title breaks.
    if (!level.gap) this.intro = INTRO
    if (this.intro >= INTRO) this.life = 0
    this.lastView = null
    this.lean = this.nod = Infinity
    this.facing.set(1, 0, 0)
    this.resize()
    // Every part begins at its place.
    this.placePieces(10)
    this.placeWink(0)

    // Only what the drawing must start at the right moment.
    const missed = effect(() => {
      if (!game.misses()) return
      this.wink.no()
      this.events.no?.()
    }, 'stage.miss')
    this.unsubscribe = () => {
      missed.unsubscribe()
    }
  }

  /** A gutter in the block. It is too narrow for feet. */
  private buildWater(
    b: Block,
    tile: number,
    pen: Pen,
    home: THREE.Group,
    sides: Set<string>,
  ) {
    const top = add(b.at, [0, 0.5, 0])
    const wet = new Pen()
    pen.box(
      [0.99, 0.1, 0.99],
      '#b98d6a',
      { p: add(top, [0, -0.1, 0]) },
      'matte',
      0.02,
    )
    const arms = Object.entries(DIRS).filter(([side]) => sides.has(side))
    const isRound = b.type === 'o'
    for (const [, d] of arms) {
      const across: Vec = [d[2], 0, d[0]]
      const size = (w: number, h: number, l: number): Vec =>
        d[0] ? [l, h, w] : [w, h, l]
      const at = add(top, d, 0.3)
      for (const s of [-1, 1])
        pen.box(
          size(0.12, 0.16, 0.42),
          COLORS.gutter,
          { p: add(at, across, s * 0.29) },
          'matte',
          0.03,
        )
      wet.box(
        size(0.48, 0.06, 0.52),
        COLORS.water,
        { p: add(add(top, d, 0.25), [0, -0.02, 0]) },
        'water',
        0.005,
        1,
      )
    }
    for (const [, d] of Object.entries(DIRS).filter(([s]) => !sides.has(s))) {
      if (isRound || b.type === 'c') continue
      pen.box(
        [d[0] ? 0.12 : 0.7, 0.16, d[2] ? 0.12 : 0.7],
        COLORS.gutter,
        { p: add(top, d, 0.29) },
        'matte',
        0.03,
      )
    }
    if (isRound) {
      pen.ring(0.46, 0.08, COLORS.gutter, { p: add(top, [0, 0.03, 0]) })
      wet.rod(
        0.44,
        0.44,
        0.06,
        COLORS.water,
        { p: add(top, [0, -0.01, 0]) },
        'water',
        24,
      )
    }
    const mesh = wet.build(this.materials)
    mesh.visible = false
    home.add(mesh)
    this.wets.push({ tile, mesh, fill: 0, wait: 0 })
    if (b.spring) {
      const cloud = new Pen()
      for (const [x, y, z, r] of [
        [0, 0.06, 0, 0.34],
        [-0.32, -0.03, 0.04, 0.24],
        [0.33, -0.02, -0.03, 0.25],
        [0.08, -0.04, 0.22, 0.23],
        [-0.1, -0.04, -0.2, 0.23],
      ])
        cloud.ball(r, '#ffffff', {
          p: add(top, [x, 1.75 + y, z]),
          s: [1, 0.85, 1],
        })
      home.add(cloud.build(this.materials))
      const rain = new THREE.Group()
      for (let i = 0; i < 12; i++) {
        const drop = new Pen()
        drop.rod(0.018, 0.018, 0.22, '#4fb9e8', {}, 'glow', 5)
        const mesh = drop.build(this.materials)
        mesh.position.set(
          top[0] + Math.sin(i * 5.1) * 0.24,
          top[1],
          top[2] + Math.cos(i * 3.7) * 0.2,
        )
        mesh.userData.y = top[1]
        rain.add(mesh)
      }
      home.add(rain)
      this.rain.push(rain)
    }
    if (b.type !== 'c') return
    // A flower that holds water like a cup.
    pen.rod(0.09, 0.09, 0.3, '#5fae4c', { p: add(top, [0, 0.05, 0]) })
    const petals = Array.from({ length: 7 }, (_, i) => {
      const petal = new Pen()
      petal.petal(0.56, 0.26, -0.5, (k) => mix('#a56bd6', '#e9c9ff', k), {
        p: [0, 0, 0.12],
        r: [0.5, 0, 0],
      })
      const group = petal.build(this.materials)
      const turn = new THREE.Group()
      turn.add(group)
      turn.position.set(...add(top, [0, 0.12, 0]))
      turn.rotation.y = (i / 7) * Math.PI * 2
      home.add(turn)
      return group
    })
    const inside = new Pen()
    inside.ball(0.3, COLORS.water, { s: [1, 0.75, 1] }, 'water', 20)
    const water = inside.build(this.materials)
    water.position.set(...add(top, [0, 0.42, 0]))
    home.add(water)
    this.cups.push({ tile, petals, water, full: 0 })
  }

  private buildGates(pieceOf: (id?: string) => THREE.Group) {
    this.gates = this.game!.level.ends.map((e): Gate => {
      const d = DIRS[e.out]
      const across: Vec = [d[2], 0, d[0]]
      const edge = add(add(e.at, [0, 0.5, 0]), d, 0.5)
      const glow = new THREE.MeshBasicMaterial({ color: COLORS.gate })
      const object = new THREE.Group()
      object.position.set(...edge)
      if (e.bud) {
        const pen = new Pen()
        pen.ball(
          0.2,
          (k) => mix('#3f9a4a', '#c4ee7a', k),
          { p: [0, 0.14, 0], s: [1, 1.2, 1] },
          'gloss',
        )
        for (let i = 0; i < 5; i++)
          pen.inside({ r: [0, i * 1.257, 0] }, () =>
            pen.petal(0.4, 0.17, -0.7, (k) => mix('#4fa04a', '#c8f07a', k), {
              r: [0.75, 0, 0],
              p: [0, 0, 0.08],
            }),
          )
        object.add(pen.build(this.materials))
      } else if (e.way === 'stone') {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(
            d[0] ? 0.1 : 0.78,
            1,
            d[2] ? 0.1 : 0.78,
          ).translate(-d[0] * 0.06, 0.5, -d[2] * 0.06),
          glow,
        )
        object.add(bar)
      } else {
        glow.color.set(COLORS.waterGate)
        const ball = new THREE.SphereGeometry(0.13, 16, 12)
        for (const s of [-1, 1]) {
          const mesh = new THREE.Mesh(ball, glow)
          mesh.position.set(...add(scale(across, s * 0.33), d, -0.1))
          mesh.position.y = 0.06
          object.add(mesh)
        }
      }
      pieceOf(e.part).add(object)
      const gate: Gate = {
        id: e.id,
        way: e.way,
        bud: !!e.bud,
        object,
        glow,
        open: 0,
      }
      if (e.way === 'water' && !e.bud) {
        const high = 2.4
        const shape = new THREE.PlaneGeometry(0.44, high, 1, 8).translate(
          0,
          -high / 2,
          0,
        )
        const colors = new Float32Array(shape.attributes.position.count * 4)
        const c = new THREE.Color(COLORS.water)
        for (let i = 0; i < colors.length / 4; i++) {
          const k = 1 + shape.attributes.position.getY(i) / high
          colors.set([c.r, c.g, c.b, k], i * 4)
        }
        shape.setAttribute('color', new THREE.BufferAttribute(colors, 4))
        gate.fall = new THREE.Mesh(
          shape,
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        )
        gate.fall.position.set(...add([0, 0, 0], d, 0.05))
        gate.fall.rotation.y = d[0] ? Math.PI / 2 : 0
        gate.fall.visible = false
        object.add(gate.fall)
      }
      return gate
    })
  }

  private buildSunflower(pieceOf: (id?: string) => THREE.Group) {
    this.sunHead = null
    const { level } = this.game!
    for (const [id, part] of Object.entries(level.parts)) {
      if (part.kind !== 'sun') continue
      const pen = new Pen()
      const [x, y, z] = part.pivot
      pen.tube(
        [
          [x, y + 0.4, z],
          [x + 0.12, y - 0.7, z],
          [x - 0.06, y - 2.2, z + 0.08],
        ],
        0.1,
        '#5fae4c',
      )
      pieceOf(id).add(pen.build(this.materials))
      const head = new Pen()
      head.tube(
        [
          [0, 0, 0],
          [0.1, 0.4, 0],
          [0, 0.95, 0],
        ],
        0.055,
        '#4c9a45',
      )
      // It looks along +z, a little up.
      head.inside({ p: [0, 1.05, 0], q: aim([0, 0.45, 1]) }, () => {
        for (let i = 0; i < 14; i++)
          head.inside({ r: [0, (i / 14) * Math.PI * 2, 0] }, () =>
            head.petal(0.34, 0.16, -0.3, (k) => mix('#ffb02e', '#ffe35a', k), {
              r: [Math.PI / 2 - 0.1, 0, 0],
              p: [0, 0, 0.24],
            }),
          )
        head.ball(0.31, '#7a4a2a', { s: [1, 0.3, 1] })
        for (const s of [-1, 1])
          head.ball(
            0.045,
            '#fff6e0',
            { p: [s * 0.1, 0.09, -0.05], s: [1, 0.5, 1.3] },
            'glow',
            10,
          )
        head.tube(
          [
            [-0.1, 0.085, 0.08],
            [0, 0.09, 0.13],
            [0.1, 0.085, 0.08],
          ],
          0.018,
          '#fff6e0',
          'glow',
        )
      })
      // A branch holds the head. It swings around the stalk, so the flower
      // can look at the player from the left or from the right of Wink.
      const branch = new Pen()
      branch.tube(
        [
          [0, -0.35, 0],
          [0.6, -0.15, -0.05],
          [1.02, 0.35, 0],
        ],
        0.075,
        '#4c9a45',
      )
      const arm = branch.build(this.materials)
      arm.position.set(x, y, z)
      const group = head.build(this.materials)
      group.position.set(1.02, 0.3, 0)
      group.scale.setScalar(1.4)
      arm.add(group)
      pieceOf(id).add(arm)
      this.sunArm = arm
      this.sunHead = group
    }
  }

  private buildFerns(pieceOf: (id?: string) => THREE.Group) {
    const { level } = this.game!
    this.ferns = Object.entries(level.parts).flatMap(([id, part]) => {
      if (part.kind !== 'fern') return []
      const root = level.blocks.find((b) => b.feeds === id)!.at
      const leaf = level.blocks.find((b) => b.part === id)!.at
      const way = add(leaf, root, -1)
      const object = new THREE.Group()
      object.position.set(
        root[0] + way[0] * 0.5,
        root[1] + 0.5,
        root[2] + way[2] * 0.5,
      )
      object.rotation.y = Math.atan2(way[0], way[2])
      const pen = new Pen()
      pen.box(
        [0.98, 0.1, 1],
        (k) => mix('#4a9d48', '#8fd65a', k),
        { p: [0, -0.05, 0.5] },
        'matte',
        0.04,
      )
      pen.box([0.07, 0.03, 0.96], '#c8f07a', { p: [0, 0.005, 0.5] })
      for (const s of [-1, 1])
        for (const z of [0.2, 0.45, 0.7])
          pen.box([0.42, 0.02, 0.04], '#c8f07a', {
            p: [s * 0.22, 0.003, z],
            r: [0, s * 0.5, 0],
          })
      object.add(pen.build(this.materials))
      const roll = new Pen()
      roll.tube(
        Array.from({ length: 22 }, (_, i) => {
          const a = i * 0.42
          const r = 0.3 - i * 0.0118
          return [0, 0.36 - Math.cos(a) * r, 0.2 + Math.sin(a) * r]
        }),
        0.085,
        (k) => mix('#3f8f48', '#a5e060', k),
        'matte',
        60,
      )
      const curl = roll.build(this.materials)
      curl.position.copy(object.position)
      curl.rotation.y = object.rotation.y
      const home = pieceOf(undefined)
      home.add(object, curl)
      return { id, object, curl, grown: 0 }
    })
  }

  private buildButterfly(pieceOf: (id?: string) => THREE.Group) {
    const { level } = this.game!
    this.flight = 0
    this.butterfly.root.visible = false
    const [petal] = level.blocks.filter(
      (b) => b.part && level.parts[b.part].kind === 'petal',
    )
    if (petal) {
      this.pathFlower = new PathFlower(petal.at, this.materials)
      this.world.add(this.pathFlower.root)
    }
    if (level.pond) {
      this.pond = new Pond(level.pond, this.materials)
      this.world.add(this.pond.root, this.pond.plants)
    }
    for (const h of level.halves ?? []) {
      const pen = new Pen()
      wing(pen)
      halfBody(pen)
      const object = pen.build(this.materials)
      object.position.set(...h.at)
      const n = DIRS[h.face]
      object.rotation.y = Math.atan2(n[0], n[2])
      // A mirrored half hangs upside down, so its image stands.
      object.scale.set(h.side, h.mirror ? -1 : 1, 1)
      const home = pieceOf(h.part)
      home.add(object)
      this.halves.push({ object, base: object.rotation.y })
      const stalk = new Pen()
      const foot = level.blocks.filter(
        (b) =>
          b.part === h.part &&
          Math.hypot(b.at[0] - h.at[0], b.at[2] - h.at[2]) < 1,
      )
      const low = foot.length ? foot[0].at[1] + 0.45 : h.at[1] - 1.5
      stalk.tube(
        [
          [h.at[0], low, h.at[2] - 0.06],
          [h.at[0] - 0.1 * h.side, (low + h.at[1]) / 2, h.at[2] - 0.08],
          [h.at[0], h.at[1] + (h.mirror ? 0.4 : -0.4), h.at[2] - 0.06],
        ],
        0.045,
        '#5fae4c',
      )
      home.add(stalk.build(this.materials))
    }
  }

  private buildGoal() {
    const { level } = this.game!
    const [lx, , lz] = add(level.pot, level.goal, -1)
    const mega = level.id === 'mega'
    const lean = mega ? 0.58 : 0.3
    this.flower = new Bloom(this.materials, [lx * lean, lz * lean], mega)
    // A little away from Wink, so no petal touches the can.
    const away = scale(add(level.pot, level.goal, -1), 0.14)
    this.flower.root.position.set(...add(add(level.pot, away), [0, 0.5, 0]))
    this.world.add(this.flower.root)
    const homes = level.blocks.flatMap((b) => (b.type === 'g' ? [b.at] : []))
    this.critters.load(homes.length ? homes : [level.pot])
    for (const spot of this.spots) Object.assign(spot, { r: 0, to: 0 })
  }

  /** A stem along the line of the look. */
  private growStem(id: string): Stem {
    this.events.stem?.()
    const { level, state } = this.game!
    const { ends } = place(level, state())
    const [a, b] = [id, state().stems[id]].map((e) =>
      ends.find((x) => x.id === e)!,
    )
    const pipe = new WaterStem(a.edge, b.edge, this.materials)
    this.world.add(pipe.root)
    return { id, pipe, grown: 0 }
  }

  /** The space of the garden, also with moved parts. */
  private frame(states: ReturnType<typeof solve>['states']) {
    const { level } = this.game!
    const cells = new Map<string, Vec>()
    for (const state of states)
      for (const { min } of place(level, state).boxes)
        cells.set(min.join(), add(min, [0.5, 0.5, 0.5]))
    this.cells = [...cells.values()]
    if (level.pond) {
      const { min, max, level: y } = level.pond
      for (const x of [min[0], max[0]])
        for (const z of [min[1], max[1]]) this.cells.push([x, y - 1, z])
    }
    const range = (i: number) => {
      const list = this.cells.map((c) => c[i])
      return [Math.min(...list), Math.max(...list)] as const
    }
    const [x, y, z] = [range(0), range(1), range(2)]
    this.middle.set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2)
    const size = Math.hypot(x[1] - x[0], y[1] - y[0], z[1] - z[0]) / 2 + 2
    const { camera } = this.sun.shadow
    Object.assign(camera, {
      left: -size,
      right: size,
      top: size,
      bottom: -size,
      near: 1,
      far: 80,
    })
    camera.updateProjectionMatrix()
  }

  /** The garden fills the screen from every side. */
  private fit(look: Look) {
    const [right, up] = axesOf(look)
    const { middle } = this
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const c of this.cells) {
      const p = add(c, [middle.x, middle.y, middle.z], -1)
      const [x, y] = [dot(p, right), dot(p, up)]
      // The flower is wider than its block.
      const wide = same(c, this.game!.level.pot) ? 1.25 : 0.75
      x0 = Math.min(x0, x - wide)
      x1 = Math.max(x1, x + wide)
      y0 = Math.min(y0, y - 1.2)
      // Wink or a flower can stand on it.
      y1 = Math.max(y1, y + 0.6 + 1.7 * up[1])
    }
    // On the title there is room for the name.
    const name = this.isTitle ? 1 : 1 - Math.min(1, this.intro / INTRO)
    const zoom = Math.min(
      76,
      (this.width - 24) / (x1 - x0),
      (this.height - 210 - name * 130) / (y1 - y0),
    )
    const center = (y0 + y1) / 2 + (name * this.height * 0.07) / zoom
    const shift = add(scale(right, (x0 + x1) / 2), up, center)
    return { zoom, shift }
  }

  /** How far each grown stem ends from its gate. It must be nothing. */
  stemErrors() {
    const { level, state } = this.game!
    const { ends } = place(level, state())
    return this.stems.map(({ id, pipe, grown }) => {
      if (grown < 1) return 0
      const edge = ends.find((e) => e.id === state().stems[id])!.edge
      return pipe.tip.getWorldPosition(new THREE.Vector3()).distanceTo(v3(edge))
    })
  }

  private clear() {
    this.unsubscribe()
    this.land?.object.removeFromParent()
    dispose(this.world)
    this.world.clear()
    this.pieces = []
    this.gates = []
    this.stems = []
    this.wets = []
    this.cups = []
    this.ferns = []
    this.rain = []
    this.fountains = []
    this.halves = []
    this.pathFlower = null
    this.pond?.dispose()
    this.pond = null
    this.press = null
  }

  readonly flowerTargets = new Map<number, HTMLButtonElement>()
  turning: Turning | null = null

  showRound(round: Round | null) {
    this.turning?.dispose()
    this.turning = round ? new Turning(round, this.materials) : null
    this.turning?.resize(this.renderer, this.width, this.height)
    this.press = null
  }

  showFinale(show: boolean) {
    this.canvas.style.opacity = show && !this.inFinale ? '0' : '1'
    this.inFinale = show
    if (!show) return
    this.press = null
    this.ending ??= new Finale(this.materials)
    this.ending.resize(this.width, this.height)
    this.ending.reset()
    this.ending.update(0, this.reducedMotion.matches || isCalm)
  }

  playPetal(i: number) {
    this.ending?.play(i)
  }

  get sunrise() {
    return this.game?.level.id === 'mega' &&
      this.game.won() &&
      this.game.isLive()
      ? this.wonTime
      : 0
  }

  resize() {
    this.width = this.canvas.clientWidth || 1
    this.height = this.canvas.clientHeight || 1
    this.renderer.setSize(this.width, this.height, false)
    this.ending?.resize(this.width, this.height)
    this.turning?.resize(this.renderer, this.width, this.height)
    this.sky.paint(
      this.renderer,
      this.width,
      this.height,
      this.game?.level.id ?? '',
    )
    this.aim(this.look)
  }

  aim(look: Look) {
    const { zoom, shift } = this.fit(look)
    this.zoom = zoom
    const { camera, sun } = this
    const middle = this.target.copy(this.middle).add(v3(shift))
    camera.left = -this.width / 2 / zoom
    camera.right = this.width / 2 / zoom
    camera.top = this.height / 2 / zoom
    camera.bottom = -this.height / 2 / zoom
    camera.position.copy(middle).addScaledVector(v3(directionOf(look)), 40)
    camera.lookAt(middle)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    // The light comes over the shoulder of the player.
    sun.target.position.copy(this.middle)
    sun.position
      .copy(this.middle)
      .addScaledVector(v3(directionOf({ yaw: look.yaw - 48, pitch: 52 })), 40)
    sun.target.updateMatrixWorld()
  }

  // --------------------------------------------------------------------- input

  private local(event: PointerEvent) {
    const box = this.canvas.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }
  private readonly down = wrap((event: PointerEvent) => {
    if (!this.game || this.press || this.inFinale) return
    this.canvas.setPointerCapture?.(event.pointerId)
    const at = this.local(event)
    const grab = this.pick(at.x, at.y)
    this.press = { id: event.pointerId, ...at, far: false, grab, pull: null }
    this.game.held.setTrue()
  })
  /** The finger on a handle moves the part. Everywhere else it turns the garden. */
  private readonly move = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    const { x, y } = this.local(event)
    const [dx, dy] = [x - press.x, y - press.y]
    // A small slide is still a tap.
    if (!press.far && Math.hypot(dx, dy) < 9) return
    if (!press.far && press.grab) {
      const { piece } = press.grab
      const isLift = game.level.parts[piece.id!].kind === 'lift'
      // A bamboo goes up and down. A swipe to the side means the garden.
      if (isLift && Math.abs(dx) > Math.abs(dy)) press.grab = null
      else if (game.won() || game.step() || game.busy()) press.grab = null
      else if (isTied(game.level, game.state(), piece.id!)) {
        game.miss()
        press.grab = null
      }
    }
    press.far = true
    if (this.intro < INTRO || this.isTitle) return
    if (press.grab) {
      const { piece, point } = press.grab
      if (!press.pull) {
        game.loose.setTrue()
        const high = point.y - this.pivotOf(piece).y
        const angle = this.angleAt(piece, press.x, press.y, high)
        press.pull = { piece, from: piece.live, high, angle }
      }
      this.pullTo(press.pull, x, y, dx, dy)
    } else {
      game.turn((-dx / this.width) * SWIPE_YAW, (dy / this.width) * SWIPE_PITCH)
      const { view, warmth } = game.seen()
      this.events.near?.(view === null ? warmth : 0)
    }
    press.x = x
    press.y = y
  })
  private readonly up = wrap((event: PointerEvent) => {
    const { press, game } = this
    if (!game || press?.id !== event.pointerId) return
    this.press = null
    game.held.setFalse()
    if (press.pull) {
      const { piece } = press.pull
      game.movePart(piece.id!, Math.round(piece.live))
    } else if (press.far) game.release()
    else this.tap(press.x, press.y)
  })
  private readonly cancel = wrap((event: PointerEvent) => {
    if (this.press?.id !== event.pointerId) return
    this.press = null
    this.game?.held.setFalse()
  })

  private rayTo(x: number, y: number) {
    this.raycaster.setFromCamera(
      new THREE.Vector2((x / this.width) * 2 - 1, 1 - (y / this.height) * 2),
      this.camera,
    )
    return this.raycaster.ray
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
      this.rayTo(x + dx, y + dy)
      const [hit] = this.raycaster.intersectObjects(objects, true)
      if (!hit) continue
      const piece = this.pieces.find((p) => {
        for (let o: THREE.Object3D | null = hit.object; o; o = o.parent)
          if (o === p.object) return true
        return false
      })!
      const kind = piece.id && this.game!.level.parts[piece.id].kind
      if (kind === 'lift' || kind === 'boat') return { piece, point: hit.point }
      // Right on something else: this finger does not mean the part.
      if (i === 0) return null
    }
    return null
  }
  private pivotOf({ id, live }: Piece) {
    const { level } = this.game!
    const part = level.parts[id!]
    if (part.kind === 'boat') return v3(part.pivot)
    const [b] = level.blocks.filter((b) => b.part === id)
    const pace = part.kind === 'lift' ? part.pace : 1
    return v3(b.at).addScaledVector(Y, live * pace)
  }
  /** Angle of the finger around the axis, in the plane that it touched. */
  private angleAt(piece: Piece, x: number, y: number, high: number) {
    const pivot = this.pivotOf(piece)
    const ray = this.rayTo(x, y)
    const k = (pivot.y + high - ray.origin.y) / ray.direction.y
    const p = ray.origin.clone().addScaledVector(ray.direction, k).sub(pivot)
    return Math.atan2(p.x, p.z)
  }
  /** Pixels between two states of a bamboo. */
  private notch(pace: number) {
    return pace * this.zoom * Math.cos((this.look.pitch * Math.PI) / 180)
  }
  private pullTo(pull: Pull, x: number, y: number, dx: number, dy: number) {
    const { piece, high } = pull
    const part = this.game!.level.parts[piece.id!]
    if (part.kind === 'lift') {
      pull.from -= dy / this.notch(part.pace)
      // At its ends it gives way only a little.
      const end = Math.max(0, Math.min(part.max, pull.from))
      piece.live = end + Math.max(-0.1, Math.min(0.1, pull.from - end)) * 0.4
      return
    }
    const angle = this.angleAt(piece, x, y, high)
    let by = turnBy((pull.angle * 180) / Math.PI, (angle * 180) / Math.PI) / 90
    pull.angle = angle
    // Close to the pivot an angle says nothing. A swipe does.
    const [px, py] = this.toScreen(this.pivotOf(piece).addScaledVector(Y, high))
    if (Math.hypot(x - px, y - py) < this.zoom * 0.5)
      by = (dx / this.zoom) * 0.6
    pull.from += by
    piece.live = pull.from
  }
  /** The way of a finger that moves a part to a value. */
  private handlePath(id: string, value: number) {
    const piece = this.pieces.find((p) => p.id === id)!
    const part = this.game!.level.parts[id]
    if (part.kind === 'lift') {
      // A place of the bamboo that no island covers.
      const places = [-1, -0.7, -1.5, -2, -2.6, -3.2, 0].map((high) =>
        this.toScreen(this.pivotOf(piece).addScaledVector(Y, high)),
      )
      const found = places.find(([x, y]) => this.pick(x, y)?.piece === piece)
      if (!found) return null
      const [x, y] = found
      const way = this.notch(part.pace) * (value - piece.live)
      return (k: number): [number, number] => [x, y - way * k]
    }
    const by = turnBy(piece.live * 90, value * 90)
    const front = this.look.yaw - by / 2
    const at = (k: number) => {
      const a = ((front + by * k) * Math.PI) / 180
      return this.toScreen(
        this.pivotOf(piece).add(
          new THREE.Vector3(Math.sin(a), 0.42, Math.cos(a)),
        ),
      )
    }
    return this.pick(...at(0))?.piece === piece ? at : null
  }

  private toScreen(p: THREE.Vector3): [number, number] {
    const v = p.clone().project(this.camera)
    return [((v.x + 1) / 2) * this.width, ((1 - v.y) / 2) * this.height]
  }
  /** The middle of a floor, where it is drawn now. */
  private floorOf(tile: number) {
    const b = this.game!.level.blocks[tile]
    const piece = this.pieces.find((p) => p.id === b.part)
    const p = v3(add(b.at, [0, 0.5, 0]))
    return piece ? p.applyMatrix4(piece.object.matrixWorld) : p
  }
  spotOnScreen(tile: number) {
    return this.toScreen(this.floorOf(tile))
  }
  /** The way of a finger that turns the garden, as far as a thumb can go. */
  swipePath(yaw: number, pitch: number): [[number, number], [number, number]] {
    const { width, height } = this
    let dx = (-yaw / SWIPE_YAW) * width
    let dy = (pitch / SWIPE_PITCH) * width
    const short = Math.min(1, (width * 0.6) / (Math.hypot(dx, dy) || 1))
    dx *= short
    dy *= short
    const inside = (v: number, size: number) =>
      Math.max(size * 0.08, Math.min(size * 0.92, v))
    // It begins where no part is, because there a finger would pull the part.
    let at: [number, number] = [width / 2 - dx / 2, height * 0.76 - dy / 2]
    search: for (const y of [0.76, 0.84, 0.66, 0.9, 0.55, 0.4, 0.25])
      for (const x of [0, 0.14, -0.14, 0.26, -0.26]) {
        const place: [number, number] = [
          inside(width * (0.5 + x) - dx / 2, width),
          inside(height * y - dy / 2, height),
        ]
        if (this.pick(...place)) continue
        at = place
        break search
      }
    return [at, [at[0] + dx, at[1] + dy]]
  }
  /** Where a finger goes for a move, from 0 to 1. */
  pathOf(move: Move): (k: number) => [number, number] {
    if (move.kind === 'walk') {
      const { goal, level } = this.game!
      if (move.to !== goal) return () => this.spotOnScreen(move.to)
      return () => this.toScreen(v3(add(level.pot, [0, 1.6, 0])))
    }
    if (move.kind === 'part') {
      const way = this.handlePath(move.id, move.value)
      if (way) return way
      // Something is in front of the handle: look from another side first.
    }
    const now = this.game!.look()
    let [yaw, pitch] = [60, 0]
    if (move.kind === 'turn') {
      const to = this.game!.views().find((v) => same(v.direction, move.to))
      const look = to?.look ?? lookTo(move.to)
      yaw = turnBy(now.yaw, look.yaw)
      pitch = look.pitch - now.pitch
    }
    const [from, to] = this.swipePath(yaw, pitch)
    return (k) => [
      from[0] + (to[0] - from[0]) * k,
      from[1] + (to[1] - from[1]) * k,
    ]
  }

  private tap(x: number, y: number) {
    const game = this.game!
    const { level } = game
    if (this.intro < INTRO) return
    if (game.won()) {
      if (this.pond?.splash(this.rayTo(x, y))) this.events.ripple?.()
      return
    }
    let best: { tile: number; far: number } | null = null
    const consider = (tile: number, [sx, sy]: [number, number]) => {
      const reachable = game.routeTo(tile) ? 0 : 12
      const far = Math.hypot(sx - x, (sy - y) * 1.3) + reachable
      if (far < (best?.far ?? 46)) best = { tile, far }
    }
    const { tiles } = place(level, game.state())
    for (const { id, way } of tiles.values()) {
      if (way === 'stone') consider(id, this.spotOnScreen(id))
    }
    // The whole flower is a place to tap, from the pot to the petals.
    for (const high of [0.7, 1.3, 1.9, 2.4])
      consider(game.goal, this.toScreen(v3(add(level.pot, [0, high, 0]))))
    const aimed = best as { tile: number; far: number } | null
    if (this.sunHead) {
      const face = this.sunHead.getWorldPosition(new THREE.Vector3())
      const [fx, fy] = this.toScreen(face.addScaledVector(Y, 1.6))
      if (Math.hypot(fx - x, fy - y) < Math.min(38, aimed?.far ?? 99)) {
        this.nod = 0
        return
      }
    }
    if (!aimed) {
      if (this.pond?.splash(this.rayTo(x, y))) this.events.ripple?.()
      return
    }
    const good = !!game.routeTo(aimed.tile)
    this.marker.position.copy(this.floorOf(aimed.tile)).y += 0.05
    this.marker.material.color.set(good ? '#ffffff' : '#ff8f8a')
    this.markerLife = 1
    if (good) void game.walk(aimed.tile)
    else void this.goNear(aimed.tile)
  }

  /** Goes as far as it can, so the player sees where the way ends. */
  private async goNear(tile: number) {
    const game = this.game!
    const [tx, ty] = this.spotOnScreen(tile)
    const far = (id: number) => {
      const [x, y] = this.spotOnScreen(id)
      return Math.hypot(x - tx, y - ty)
    }
    let end = game.step()?.to ?? game.state().at
    game.level.blocks.forEach((b, id) => {
      if (b.type === 'p' && game.routeTo(id) && far(id) < far(end) - 1) end = id
    })
    if (end !== game.state().at) await wrap(game.walk(end))
    if (game === this.game && !game.walking()) game.miss()
  }

  // --------------------------------------------------------------------- frame

  update(dt: number) {
    if (this.turning)
      return this.turning.update(dt, this.sun.castShadow, this.flowerTargets)
    if (this.inFinale) {
      const ending = this.ending!
      ending.update(
        dt,
        this.reducedMotion.matches || isCalm,
        this.events.phrase,
      )
      if (this.canvas.style.opacity !== '1')
        this.canvas.style.opacity = String(ending.reveal)
      return
    }
    const { game } = this
    if (!game) return
    this.time += dt
    this.placePieces(dt)
    const won = game.won()
    this.wonTime = won ? this.wonTime + dt : 0
    if (!game.held()) {
      if (!won) game.settle(dt)
    }
    const { look: wanted, view, close, warmth } = game.seen()
    const [turn, lift] = [
      turnBy(this.look.yaw, wanted.yaw),
      wanted.pitch - this.look.pitch,
    ]
    // Under a finger the picture follows at once. Into a view it glides.
    const k = Math.min(1, dt * 22)
    const isThere = Math.hypot(turn, lift) < 0.04
    // Without a finger the camera is never faster than this, also after Wink
    // held the picture.
    const most = game.held() ? Infinity : dt * 420
    const slow = Math.min(1, most / (Math.hypot(turn, lift) * k || 1))
    this.look = isThere
      ? { ...wanted }
      : {
          yaw: this.look.yaw + turn * k * slow,
          pitch: this.look.pitch + lift * k * slow,
        }
    this.lean = game.held() ? Infinity : this.lean + dt
    const aside = Math.sin(Math.min(1, this.lean / LEAN) * Math.PI) ** 2
    const before = this.introLook(dt)
    if (before) this.look = before
    this.aim({ ...this.look, yaw: this.look.yaw + 34 * aside })
    if (!before) game.rest(isThere && view !== null)

    const state = game.state()
    if (state.view !== this.lastView) {
      if (state.view) {
        this.events.join?.()
        this.wink.blink()
        this.wink.joy(0.34)
        if (peek(game.hint)?.kind === 'turn') game.hint.set(null)
        // A stem or a butterfly stays joined, and then its view is gone.
      } else if (game.views().some((v) => same(v.direction, this.lastView!)))
        this.events.open?.()
      this.lastView = state.view
    }
    this.placeGates(dt, close, warmth)
    this.placeWater(dt)
    this.placeWink(dt)
    // The flower opens when the water arrives.
    if (won && passes(this.wonTime, dt, BLOOM_AT)) this.events.bloom?.()
    const wave =
      game.level.id === 'mega' && !this.isTitle
        ? this.wonTime - BLOOM_AT
        : undefined
    if (this.isTitle) this.bloom = 1
    else if (wave !== undefined) this.bloom = unfold(wave, 0.12, 1.08)
    else {
      const wet = won && this.wonTime > BLOOM_AT
      this.bloom += (Number(wet) - this.bloom) * Math.min(1, dt * 3.2)
    }
    const over = Math.sin(this.bloom * Math.PI) * 0.12
    const yaw = (this.look.yaw * Math.PI) / 180
    this.call += (Number(game.isOpen()) - this.call) * Math.min(1, dt * 4)
    this.flower?.pose(this.bloom + over, this.time, yaw, this.call, wave)
    this.placeLight(dt)
    this.placeLife(dt)
    this.pond?.ripples.update(
      this.renderer,
      dt,
      !isCalm && !this.reducedMotion.matches && this.quality.step < 3,
    )
    this.markerLife = Math.max(0, this.markerLife - dt * 1.7)
    this.marker.visible = this.markerLife > 0
    this.marker.scale.setScalar(1.3 - 0.6 * this.markerLife)
    this.marker.material.opacity = this.markerLife
  }

  /** From Wink to the flower, again and again, until Wink goes. */
  private placeLight(dt: number) {
    const game = this.game!
    const state = game.state()
    const isOpen = game.isOpen() && game.goal !== state.at
    if (!isOpen) this.lightState = null
    else if (this.lightState !== state) {
      this.lightState = state
      this.lightTime = 0
      let at = state.at
      this.lightWay = [this.floorOf(at).toArray()]
      for (const { to, link } of game.routeTo(game.goal, at) ?? []) {
        const [a, b] =
          link.a === at ? [link.from, link.to] : [link.to, link.from]
        // Over a gap the light jumps. In the picture it does not.
        this.lightWay.push(a, b, this.floorOf(to).toArray())
        at = to
      }
    }
    this.lightTime += dt
    // Two points for each half of a tile: along the floor, or over a gap.
    const steps: { from: Vec; to: Vec }[] = []
    for (let i = 0; i + 1 < this.lightWay.length; i++)
      if (i % 3 !== 1)
        steps.push({ from: this.lightWay[i], to: this.lightWay[i + 1] })
    const run = this.lightTime * 7
    const pause = steps.length + 12
    this.lights.forEach((light, i) => {
      const k = (run % pause) - i * 0.42
      light.visible = isOpen && k >= 0 && k < steps.length
      if (!light.visible) return
      const { from, to } = steps[Math.floor(k)]
      light.position.copy(v3(from)).lerp(v3(to), k % 1)
      light.position.y += 0.2
    })
  }

  private grow(index: number, at: THREE.Vector3, to: number, speed: number) {
    const spot = this.spots[index]
    if (spot.to === to && spot.at.distanceTo(at) < 0.01) return
    Object.assign(spot, { to, speed, r: 0.01 })
    spot.at.copy(at)
  }

  /** Green goes where the water goes. */
  private placeLife(dt: number) {
    const game = this.game!
    const { level } = game
    const state = game.state()
    if (!this.isTitle && this.intro >= INTRO) {
      // A drop falls with every step.
      const at = this.wink.root.position
      const isWet = this.spots
        .slice(1, 8)
        .some((s) => s.to && s.at.distanceTo(at) < 0.85)
      if (!isWet) this.grow(1 + (this.trail++ % 7), at, 1.45, 2)
      // The nearer the view, the more both ends wake up.
      const { close, warmth } = game.seen()
      const near = close === null ? undefined : game.views()[close]?.joints[0]
      if (near && near.kind !== 'wings') {
        const { ends } = place(level, state)
        const r = state.view ? 2.9 : 0.95 + warmth * 1.8
        for (const [index, id] of [
          [0, near.a],
          [8, near.b],
        ] as const) {
          const spot = this.spots[index]
          const { edge } = ends.find((e) => e.id === id)!
          const isHere = spot.at.distanceTo(v3(edge)) < 0.01
          // What was joined stays green.
          if (isHere && spot.to >= 2.9) continue
          spot.at.set(...edge)
          spot.r = isHere ? spot.r : 0
          Object.assign(spot, { to: warmth > 0.05 ? r : 0, speed: 3.6 })
        }
      }
      if (game.won() && this.wonTime > BLOOM_AT)
        this.grow(9, v3(add(level.pot, [0, 0.5, 0])), 16, 3.6)
    }
    for (const [i, spot] of this.spots.entries()) {
      const step = dt * spot.speed
      spot.r += Math.max(-step, Math.min(step, spot.to - spot.r))
      soul.uSpots.value[i].set(spot.at.x, spot.at.y, spot.at.z, spot.r)
    }
    const k = Math.min(1, this.intro / INTRO)
    soul.uLife.value = this.isTitle ? 1 : 1 - Math.min(1, k * 1.5)
    if (this.isTitle) this.life = 1
    else if (level.id === 'mega') {
      // The sky brightens as the outer petals finish opening.
      this.life = unfold(this.wonTime - BLOOM_AT, 0.78, 1.45)
    } else {
      const awake = game.won() && this.wonTime > 1
      this.life += (Number(awake) - this.life) * Math.min(1, dt * 1.6)
    }
    this.sky.update(this.camera, this.look.yaw, this.time, this.life, this.sun)
    this.critters.update(this.time, this.life)
    // The wind is the speed of the finger.
    const turned = turnBy(this.lastYaw, this.look.yaw) / dt / 260
    const speed = Math.max(-1, Math.min(1, turned))
    this.lastYaw = this.look.yaw
    const [right] = axesOf(this.look)
    const k2 = Math.min(1, dt * 6)
    this.wind.x += (right[0] * speed * 0.5 - this.wind.x) * k2
    this.wind.y += (right[2] * speed * 0.5 - this.wind.y) * k2
    soul.uWind.value.set(this.wind.x, 0, this.wind.y)
    soul.uTime.value = this.time
  }

  /** The look from where the broken garden is whole. */
  private wholeLook(): Look {
    const { gap, look } = this.game!.level
    return gap ? lookOf(scale(gap, 1 / Math.hypot(...gap))) : look
  }
  /** Before the game: the garden is whole, and then it turns and is not. */
  private introLook(dt: number): Look | null {
    if (this.isTitle) {
      this.intro = 0
      return this.wholeLook()
    }
    if (this.intro >= INTRO) return null
    const step = dt * (this.press ? 4 : 1)
    this.intro += step
    if (passes(this.intro, step, INTRO * 0.12)) this.events.breaks?.()
    const k = Math.max(0, Math.min(1, this.intro / INTRO) - 0.12) / 0.88
    const ease = k * k * (3 - 2 * k)
    const [from, to] = [this.wholeLook(), this.game!.level.look]
    return {
      yaw: from.yaw + turnBy(from.yaw, to.yaw) * ease,
      pitch: from.pitch + (to.pitch - from.pitch) * ease,
    }
  }

  private strain = 0
  /** To the side where the head covers neither Wink nor a gate. */
  private swingSunflower(dt: number) {
    const arm = this.sunArm!
    const hub = arm.parent!.localToWorld(arm.position.clone())
    const [right] = axesOf(this.look)
    const places = [this.wink.root.position.clone().addScaledVector(Y, 0.8)]
    for (const { object } of this.gates)
      places.push(object.getWorldPosition(new THREE.Vector3()))
    places.push(v3(add(this.game!.level.pot, [0, 1.2, 0])))
    const cost = (side: number) => {
      const [x, y] = this.toScreen(
        hub
          .clone()
          .addScaledVector(v3(right), side * 1.02)
          .addScaledVector(Y, 1.8),
      )
      return places.reduce((sum, p, i) => {
        const [u, v] = this.toScreen(p)
        const near = 1 - Math.hypot(u - x, v - y) / (this.zoom * 1.7)
        return sum + Math.max(0, near) * (i ? 1 : 3)
      }, 0)
    }
    const other = this.sunSide > 0.5 ? 1 : -1
    // It changes only for a good reason, so it does not swing all the time.
    if (cost(other) + 0.25 < cost(-other)) this.sunTo = other > 0 ? 0 : 1
    this.sunSide += (this.sunTo - this.sunSide) * Math.min(1, dt * 6)
    const turn = this.sunSide * Math.PI
    arm.rotation.y = turn
    return turn
  }
  private sunTo = 0

  /** The water has arrived, also on the screen. */
  private isPoolFull() {
    const { blocks } = this.game!.level
    return this.wets.some((w) => blocks[w.tile].type === 'o' && w.fill > 0.6)
  }

  private placePieces(dt: number) {
    const game = this.game!
    const { level } = game
    const state = game.state()
    let [loose, busy] = [false, false]
    for (const piece of this.pieces) {
      const part = piece.id ? level.parts[piece.id] : undefined
      if (!part) continue
      const to =
        part.kind === 'sun'
          ? piece.live + turnBy(piece.live * 90, state.q * 90) / 90
          : part.kind === 'lily'
            ? Number(state.wet && this.isPoolFull()) * part.rise
            : part.kind === 'boat'
              ? piece.live +
                turnBy(piece.live * 90, state.parts[piece.id!] * 90) / 90
              : (state.parts[piece.id!] ?? 0)
      const isHeld = this.press?.pull?.piece === piece
      const gap = isHeld ? 0 : to - piece.live
      // A spring without a bounce: a soft start and a soft end.
      if (isHeld) piece.speed = 0
      else if (Math.abs(gap) < 0.002 && Math.abs(piece.speed) < 0.05) {
        piece.live = to
        piece.speed = 0
      } else {
        const now = [piece.live, piece.speed] as const
        ;[piece.live, piece.speed] = spring(now, to, SPRING, dt)
      }
      const moving = isHeld || piece.live !== to
      this.placeNotch(piece, part.kind, to)
      if (part.kind === 'lily')
        busy ||= moving || (state.wet && piece.live < part.rise)
      else loose ||= moving
      const { object } = piece
      if (part.kind === 'sun' || part.kind === 'boat') {
        const pivot = v3(part.pivot)
        object.rotation.y = (piece.live * Math.PI) / 2
        object.position
          .copy(pivot)
          .sub(pivot.clone().applyAxisAngle(Y, object.rotation.y))
      } else
        object.position.y = piece.live * (part.kind === 'lift' ? part.pace : 1)
      object.updateMatrixWorld()
    }
    for (const id of Object.keys(state.stems)) {
      if (!this.stems.some((s) => s.id === id))
        this.stems.push(this.growStem(id))
    }
    for (const stem of this.stems) {
      if (stem.grown < 1) {
        stem.grown = Math.min(1, stem.grown + dt / 0.9)
        if (stem.grown > 0.5 && this.lean > LEAN) this.lean = 0
      }
      busy ||= stem.grown < 1 || this.lean < LEAN
      const k = stem.grown * (2 - stem.grown)
      const wide = Math.min(1, k * 2)
      stem.pipe.root.scale.set(wide, Math.max(0.001, k), wide)
    }
    for (const fern of this.ferns) {
      const to = Number(!!state.grown[fern.id])
      if (to && fern.grown < 1) fern.grown = Math.min(1, fern.grown + dt / 1.1)
      busy ||= to !== fern.grown
      // It waits for the water, and then it rolls out.
      const k = Math.max(0, (fern.grown - 0.45) / 0.55)
      if (k > 0 && !fern.object.visible) this.events.fern?.()
      fern.object.visible = k > 0
      fern.object.scale.set(1, 1, Math.max(0.01, k * (2 - k)))
      fern.curl.visible = k < 1
      fern.curl.scale.setScalar(Math.max(0.01, 1 - k))
      fern.curl.rotation.x = Math.sin(this.time * 2) * 0.04
    }
    busy = this.placeButterfly(dt) || busy
    if (game.loose() !== loose) game.loose.set(loose)
    if (game.busy() !== busy) game.busy.set(busy)
    if (this.sunHead && this.sunArm) {
      const turn = this.swingSunflower(dt)
      const rides = level.blocks[state.at].part && !game.step()
      const off = turnBy(state.q * 90, this.look.yaw)
      // It wants to turn, but Wink is too heavy.
      const strain = rides ? Math.max(-1, Math.min(1, off / 60)) : 0
      this.strain += (strain * 0.7 - this.strain) * Math.min(1, dt * 8)
      this.sunHead.rotation.y = this.strain - turn
      this.sunHead.rotation.z = strain
        ? Math.sin(this.time * 26) * 0.025 * Math.abs(strain)
        : Math.sin(this.time * 1.7) * 0.03
      // Touched, it looks left and right and nods.
      this.nod = Math.min(1.2, this.nod + dt)
      const k = Math.max(0, 1 - this.nod / 1.2)
      this.sunHead.rotation.y += Math.sin(this.nod * 11) * 0.12 * k
      this.sunHead.rotation.x = Math.abs(Math.sin(this.nod * 8)) * 0.35 * k
      this.sunHead.scale.y +=
        ((rides ? 1.25 : 1.4) - this.sunHead.scale.y) * Math.min(1, dt * 9)
    }
  }

  /** The sunflower turns alone, so it sounds when it starts, not at the end. */
  private placeNotch(piece: Piece, kind: string, to: number) {
    const at = kind === 'sun' ? to : piece.live
    const notch = Math.round(at)
    if (kind === 'lily' || notch === piece.notch || Math.abs(at - notch) > 0.03)
      return
    if (piece.notch !== undefined) this.events.notch?.(kind, notch)
    piece.notch = notch
  }

  /** The halves meet, the animal wakes up and opens the flower in the path. */
  private placeButterfly(dt: number) {
    const game = this.game!
    const { level } = game
    const { root } = this.butterfly
    if (!level.halves || !this.pathFlower) return false
    const { fly } = game.state()
    const { close, warmth } = game.seen()
    const near =
      close !== null &&
      game.views()[close]?.joints.some((joint) => joint.kind === 'wings')
    this.halves.forEach(({ object, base }, i) => {
      object.visible = !fly
      // A half trembles when the look comes near.
      const k = near ? warmth ** 3 : 0
      object.rotation.y = base + Math.sin(this.time * 24 + i) * 0.07 * k
    })
    if (!fly) {
      this.pathFlower.pose(0, this.time)
      return false
    }
    if (this.flight === 0 && this.pond && level.pond) {
      const i = level.halves.findIndex((half) => half.mirror)
      if (i !== -1) {
        const image = this.halves[i].object.getWorldPosition(
          new THREE.Vector3(),
        )
        image.y = 2 * level.pond.level - image.y
        if (this.pond.splash(new THREE.Ray(image, v3(directionOf(this.look)))))
          this.events.ripple?.()
      }
    }
    this.flight += dt
    const t = this.flight
    if (passes(t, dt, 0.5)) this.events.butterfly?.()
    if (passes(t, dt, 2.4)) this.events.petals?.()
    root.visible = true
    const real =
      level.halves.find((h) => !h.mirror && h.part) ?? level.halves[0]
    const from = v3(real.at)
    const home = this.pieces.find((p) => p.id === real.part)
    if (home) from.applyMatrix4(home.object.matrixWorld)
    const to = this.pathFlower.root.position.clone().addScaledVector(Y, 1.7)
    const k = Math.min(1, Math.max(0, (t - 0.9) / 1.7))
    const ease = k * k * (3 - 2 * k)
    root.position.lerpVectors(from, to, ease)
    root.position.y += Math.sin(ease * Math.PI) * 1.4 + Math.sin(t * 3) * 0.06
    root.scale.setScalar(1 - 0.5 * ease)
    root.rotation.set(-0.5 * ease, ((this.look.yaw * Math.PI) / 180) * ease, 0)
    const flap = Math.min(1, Math.max(0, (t - 0.5) / 0.2))
    this.butterfly.pose(flap * (0.55 + Math.sin(t * 15) * 0.6))
    const open = Math.min(1, Math.max(0, (t - 2.4) / 0.8))
    this.pathFlower.pose(open * open * (3 - 2 * open), t)
    return open < 1
  }

  private placeGates(dt: number, close: number | null, warmth: number) {
    const game = this.game!
    const state = game.state()
    const beat = 0.5 + 0.5 * Math.sin(this.time * 5)
    const joined = new Set(game.links().flatMap((l) => l.gates ?? []))
    const near = close === null ? undefined : game.views()[close]
    const wet = waterOf(game.level, state)
    for (const gate of this.gates) {
      const { id, object, glow } = gate
      const isNear = !!near?.joints.some((j) => j.a === id || j.b === id)
      const open = joined.has(id) || this.isTitle || this.intro < INTRO * 0.5
      gate.open += (Number(open) - gate.open) * Math.min(1, dt * 12)
      if (gate.bud) {
        object.visible = !state.stems[id]
        const k = isNear ? warmth ** 2 : 0
        const here = isNear && !!state.view
        object.scale.setScalar(1 + k * 0.12 + (here ? 0.16 * beat : 0))
        object.rotation.z = Math.sin(this.time * 22) * 0.09 * k
        continue
      }
      if (gate.way === 'stone') {
        object.scale.y = 0.24 - 0.235 * gate.open
        object.visible = gate.open < 0.97
      } else
        for (const ball of object.children)
          if (ball !== gate.fall) ball.scale.setScalar(1 - 0.45 * gate.open)
      const heat = open
        ? 1
        : isNear
          ? warmth ** 2 * 0.75 * (0.75 + 0.25 * beat)
          : 0
      glow.color
        .set(gate.way === 'stone' ? COLORS.gate : COLORS.waterGate)
        .lerp(HOT, heat)
      if (gate.fall) {
        const { tile } = place(game.level, state).ends.find((e) => e.id === id)!
        const runs =
          !open &&
          wet.has(tile) &&
          (this.wets.find((w) => w.tile === tile)?.fill ?? 0) > 0.9
        gate.fall.visible = runs
        gate.fall.scale.x = 0.94 + 0.06 * Math.sin(this.time * 9)
      }
    }
  }

  private placeWater(dt: number) {
    const game = this.game!
    const state = game.state()
    const wet = [...waterOf(game.level, state)]
    // A cup that is joined gives its water away.
    for (const fern of this.ferns) {
      if (state.grown[fern.id] && fern.grown < 0.9)
        wet.push(game.level.blocks.findIndex((b) => b.feeds === fern.id))
    }
    for (const w of this.wets) {
      const order = wet.indexOf(w.tile)
      w.wait = order < 0 ? 0 : w.wait + dt
      const on = order >= 0 && w.wait > order * 0.16
      w.fill += (Number(on) - w.fill) * Math.min(1, dt * (on ? 12 : 5))
      w.mesh.visible = w.fill > 0.02
      w.mesh.position.y = -0.09 * (1 - w.fill)
    }
    this.events.water?.(this.wets.filter((w) => w.fill > 0.15).length)
    for (const cup of this.cups) {
      const full = Number(!!state.cups[cup.tile])
      cup.full += (full - cup.full) * Math.min(1, dt * 4)
      if (cup.full > 0.03 && !cup.water.visible) this.events.cup?.()
      cup.water.visible = cup.full > 0.03
      cup.water.scale.setScalar(
        Math.max(0.01, cup.full * (1 + 0.03 * Math.sin(this.time * 3))),
      )
      cup.petals.forEach(
        (p) => (p.rotation.x = 0.28 * cup.full - 0.22 * (1 - cup.full)),
      )
    }
    for (const { piece, object } of this.fountains) {
      const high = this.pieces.find((p) => p.id === piece)!.live
      if (high > 0.02 && !object.visible) this.events.fountain?.()
      object.visible = high > 0.02
      object.scale.set(1, high + 0.03, 1)
      object.rotation.y = this.time * 3
    }
    for (const rain of this.rain) {
      rain.children.forEach((drop, i) => {
        const t = (this.time * 1.5 + i * 0.37) % 1
        drop.position.y = drop.userData.y + 1.5 * (1 - t)
      })
    }
  }

  private isTurning = false
  /** Is the spout in the air, when Wink looks into this direction? */
  private isSpoutFree(at: THREE.Vector3, yaw: number) {
    const game = this.game!
    const { boxes } = place(game.level, game.state())
    const a = (yaw * Math.PI) / 180 + SPOUT
    return [0.6, 0.8, 1].every((far) => {
      const p = [
        at.x + Math.sin(a) * far,
        at.y + 0.72 + far * 0.45,
        at.z + Math.cos(a) * far,
      ]
      return !boxes.some(({ min, max }) =>
        p.every((v, i) => v > min[i] - 0.12 && v < max[i] + 0.12),
      )
    })
  }
  /** Beside the player, and the spout is not in a block. */
  private idleYaw(at: THREE.Vector3) {
    const { yaw } = this.look
    const sides = [-12, 12, -34, 34, -58, 58]
    const free = sides.find((side) => this.isSpoutFree(at, yaw + side))
    return yaw + (free ?? -12)
  }
  /** To the player. Close to a view, to the place where the way goes on. */
  private gazeOf(at: THREE.Vector3) {
    const { level, seen, state, step, views, won } = this.game!
    const { close, warmth } = seen()
    const player = v3(directionOf(this.look))
    if (won()) return player
    if (this.game!.isOpen()) return v3(add(level.pot, [0, 1.5, 0])).sub(at)
    const near = close !== null && warmth > 0.45 && views()[close].joints[0]
    if (near) {
      const end = place(level, state()).ends.find((e) => e.id === near.b)
      return end ? v3(end.edge).sub(at) : player
    }
    return step() || this.game!.isOpen()
      ? v3(add(level.pot, [0, 1.5, 0])).sub(at)
      : player
  }

  private placeWink(dt: number) {
    const game = this.game!
    const { level } = game
    const state = game.state()
    const step = game.step()
    const at = this.floorOf(step?.from ?? state.at)
    const brush = soul.uBrush.value
    let along = 0
    let speed = 0
    let isStepping = false
    if (step) {
      const { link, from, to, start, ms } = step
      const back = link.b === from
      const out = v3(back ? link.to : link.from)
      const into = v3(back ? link.from : link.to)
      const end = this.floorOf(to)
      const k = Math.max(0, Math.min(1, (performance.now() - start) / ms))
      const ahead = new THREE.Vector3()
      speed = 1000 / ms
      if (link.kind === 'stem') {
        const parts = [
          at.distanceTo(out),
          out.distanceTo(into),
          into.distanceTo(end),
        ]
        const long = parts.reduce((a, b) => a + b)
        speed = (long * 1000) / ms
        let way = k * long
        const points = [at.clone(), out, into, end]
        let i = 0
        while (i < 2 && way > parts[i]) way -= parts[i++]
        ahead.subVectors(points[i + 1], points[i])
        at.lerpVectors(points[i], points[i + 1], Math.min(1, way / parts[i]))
      } else {
        along = k
        const gap = into.clone().sub(out)
        // Nothing changes on the screen, but Wink is in front of both floors.
        const closer = gap.dot(v3(directionOf(this.look))) > 0
        if (k < 0.5) {
          ahead.subVectors(out, at)
          at.lerp(out, k * 2)
          brush.set(at.x, at.y, at.z, brush.w)
          if (closer) at.add(gap)
        } else {
          ahead.subVectors(end, into)
          at.lerpVectors(into, end, k * 2 - 1)
          brush.set(at.x, at.y, at.z, brush.w)
          if (!closer) at.sub(gap)
        }
      }
      ahead.y = 0
      if (ahead.lengthSq() > 1e-6) this.facing.copy(ahead.normalize())
    } else if (game.won() && this.wonTime < 1.9) {
      const to = add(level.pot, level.goal, -1)
      // The spout is at the side of the eye.
      this.facing.copy(v3(to)).setY(0).normalize().applyAxisAngle(Y, -SPOUT)
    }
    if (game.won() && passes(this.wonTime, dt, 0.15)) {
      this.events.pour?.()
      this.wink.pour()
    }
    if (game.won() && passes(this.wonTime, dt, 1.7)) this.wink.joy()
    if (!step && (!game.won() || this.wonTime > 1.9)) {
      // Wink shows the face to the player, a little from the side.
      const now = (Math.atan2(this.facing.x, this.facing.z) * 180) / Math.PI
      const off = turnBy(this.look.yaw, now)
      const to = this.idleYaw(at)
      const isFar = Math.abs(off) > 34 && Math.abs(turnBy(now, to)) > 20
      if (isFar || !this.isSpoutFree(at, now)) this.isTurning = true
      if (this.isTurning) {
        const left = turnBy(now, to)
        this.isTurning = Math.abs(left) > 1
        const a = ((now + left * Math.min(1, dt * 7)) * Math.PI) / 180
        this.facing.set(Math.sin(a), 0, Math.cos(a))
        isStepping = Math.abs(left) > 12
      }
    }
    this.wink.lookTo(this.gazeOf(at), dt)
    const turn = new THREE.Quaternion().setFromAxisAngle(
      Y,
      Math.atan2(this.facing.x, this.facing.z),
    )
    // A quick turn, but never a jump.
    const { quaternion } = this.wink.root
    const left = quaternion.angleTo(turn)
    const by = Math.min(left * Math.min(1, dt * 13), 9 * dt)
    quaternion.rotateTowards(turn, dt === 0 ? left : by)
    this.wink.root.position.copy(at)
    const foot = this.wink.update(dt, speed, isStepping)
    if (!step || step.link.kind === 'stem') brush.set(at.x, at.y, at.z, brush.w)
    const moving =
      !!step && !isCalm && !this.reducedMotion.matches && this.quality.step < 4
    brush.w +=
      (Number(moving) - brush.w) * (1 - Math.exp(-dt * (moving ? 16 : 6)))
    if (brush.w < 0.001) brush.w = 0
    if (foot && step && moving && step.link.kind !== 'stem') {
      // The can is drawn at the nearer depth throughout a joint crossing.
      // Measure the sole from each real floor so the print stays on its island.
      const offset = foot.addScaledVector(this.facing, along)
      this.tracks.stamp(level, step.from, offset, quaternion)
      this.tracks.stamp(level, step.to, offset.sub(this.facing), quaternion)
    }
    this.tracks.update(dt, (tile) => this.floorOf(tile))
  }

  render() {
    if (this.turning)
      return this.renderer.render(this.turning.scene, this.turning.camera)
    if (this.inFinale) {
      const { scene, camera } = this.ending!
      this.renderer.render(scene, camera)
      return
    }
    this.pond?.reflect(
      this.renderer,
      this.scene,
      this.camera,
      this.target,
      this.time,
      this.sky.root,
    )
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    const { canvas } = this
    canvas.removeEventListener('pointerdown', this.down)
    canvas.removeEventListener('pointermove', this.move)
    canvas.removeEventListener('pointerup', this.up)
    canvas.removeEventListener('pointercancel', this.cancel)
    this.clear()
    this.ending?.dispose()
    this.turning?.dispose()
    this.tracks.dispose()
    this.sky.dispose()
    this.renderer.dispose()
  }
}

const dispose = (object: THREE.Object3D) =>
  object.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose()
  })
/** To the right and up on the screen. */
const axesOf = ({ yaw, pitch }: Look): [Vec, Vec] => {
  const [a, b] = [(yaw * Math.PI) / 180, (pitch * Math.PI) / 180]
  return [
    [Math.cos(a), 0, -Math.sin(a)],
    [-Math.sin(a) * Math.sin(b), Math.cos(b), -Math.cos(a) * Math.sin(b)],
  ]
}
/** Wink is as large as the path allows. */
const WINK = 1.3
/** How fast a part goes to its place. */
const SPRING = 11
const LEAN = 2.8
/** Seconds of the turn that breaks the garden. */
const INTRO = 3
/** Seconds from the last step until water reaches the pot. */
const BLOOM_AT = 1.15
const HOT = new THREE.Color('#fff3b8')
const lookTo = (d: Vec): Look => ({
  yaw: (Math.atan2(d[0], d[2]) * 180) / Math.PI,
  pitch: (Math.asin(d[1]) * 180) / Math.PI,
})

/** Sides where a floor goes on, in any pose. The others get a kerb. */
const openSides = (
  game: Garden,
  states: ReturnType<typeof solve>['states'],
) => {
  const { level } = game
  const open = new Map<number, Set<string>>()
  const note = (tile: number, way: Vec) => {
    for (const [side, d] of Object.entries(DIRS)) {
      if (dot(way, d) < 0.9) continue
      let sides = open.get(tile)
      if (!sides) open.set(tile, (sides = new Set()))
      sides.add(side)
    }
  }
  for (const state of states) {
    for (const { a, b, kind } of linksOf(level, state)) {
      if (kind !== 'real') continue
      const [x, y] = [a, b].map((i) => level.blocks[i])
      const way = add(y.at, x.at, -1)
      note(a, way)
      note(b, scale(way, -1))
    }
  }
  for (const e of level.ends) {
    level.blocks.forEach((b, i) => {
      if (same(b.at, e.at) && b.part === e.part) note(i, DIRS[e.out])
    })
  }
  // A root opens to its leaf.
  return open
}

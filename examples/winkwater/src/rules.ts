/**
 * The rules of the gardens, as pure functions. The game and the search use the
 * same ones, so a hint is always a legal move.
 *
 * Points are cubes: x to the right, y up, z to the viewer at yaw 0. The floor
 * of the cube `[x, y, z]` is at `y + 0.5`.
 */
export type Vec = readonly [number, number, number]
export type Side = '+x' | '-x' | '+z' | '-z'
/** What a way carries. A gate joins only with a gate of the same way. */
export type Way = 'stone' | 'water'

export interface Block {
  at: Vec
  /**
   * `p` path, `w` channel, `o` pool, `c` cup flower, `r` root of a fern. The
   * rest is only solid: `g` grass, `l` the bearer of something.
   */
  type: 'p' | 'w' | 'o' | 'c' | 'r' | 'g' | 'l'
  /** The part that carries it. Without one, it stands still. */
  part?: string
  /** Rain falls here. */
  spring?: boolean
  /** Of a cup: the gates where water comes in and goes out. */
  in?: string
  out?: string
  /** Only for the picture: this block is in the half that `gap` moved. */
  moved?: boolean
  /** Of a root: the part that grows. */
  feeds?: string
}

export type Part =
  | { kind: 'lift'; pace: number; max: number; start?: number }
  | { kind: 'boat'; pivot: Vec; start?: number }
  | { kind: 'sun'; pivot: Vec }
  /** A leaf on a pool. Water lifts it. */
  | { kind: 'lily'; rise: number }
  /** A closed flower in the path. The butterfly opens it. */
  | { kind: 'petal' }
  /** A leaf that comes out of a root and stays. */
  | { kind: 'fern' }

/** An open end of a way. Only ends can join; the other sides have a kerb. */
export interface End {
  id: string
  at: Vec
  out: Side
  way: Way
  part?: string
  /** A closed bud. It joins only after it grew. */
  bud?: boolean
  /** Where Wink waters the bud. */
  stand?: Vec
}

/** Half of a butterfly. `mirror` means that only its reflection counts. */
export interface Half {
  at: readonly [number, number, number]
  face: Side
  side: -1 | 1
  part?: string
  mirror?: boolean
}

export interface Plant {
  at: Vec
  kind: 'tree' | 'bush' | 'mushroom' | 'dandelion' | 'arch'
  size?: number
  /** Of an arch: the way to its other half. */
  side?: 1 | -1
}

export interface Level {
  id: string
  start: Vec
  goal: Vec
  /** Where the camera begins, in degrees. */
  look: Look
  blocks: Block[]
  ends: End[]
  parts: Record<string, Part>
  /** The block with the pot of the flower. It is one of `blocks`. */
  pot: Vec
  /** Only for the picture: what stands on the grass. */
  plants?: Plant[]
  /**
   * The garden is one island, cut in two. The second half is moved by this,
   * along the line of a view, so from there the whole island is one again.
   */
  gap?: Vec
  halves?: [Half, Half]
  pond?: {
    level: number
    min: readonly [number, number]
    max: readonly [number, number]
  }
}

export interface State {
  /** The block under Wink, by index. */
  at: number
  /** The direction to the viewer, when the picture rests in a view. */
  view: Vec | null
  /** Poses of the parts that a finger moves. */
  parts: Record<string, number>
  /** Grown stems, from the bud to the other gate. */
  stems: Record<string, string>
  /** Cups that hold water, by the index of their block. */
  cups: Record<string, true>
  /** Ferns that drank. */
  grown: Record<string, true>
  /** The butterfly lives. */
  fly: boolean
  /** The pool is full. */
  wet: boolean
  /** The side that the sunflower looks to: 0 is +z, 1 is +x. */
  q: number
}

export interface Look {
  /** Degrees around the garden, and degrees above the horizon. */
  yaw: number
  pitch: number
}

const RAD = Math.PI / 180
export const add = (a: Vec, b: Vec, k = 1): Vec => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]
export const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const same = (a: Vec, b: Vec) =>
  Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-3
export const DIRS: Record<Side, Vec> = {
  '+x': [1, 0, 0],
  '-x': [-1, 0, 0],
  '+z': [0, 0, 1],
  '-z': [0, 0, -1],
}
export const SIDES = Object.keys(DIRS) as Side[]

export const directionOf = ({ yaw, pitch }: Look): Vec => [
  Math.sin(yaw * RAD) * Math.cos(pitch * RAD),
  Math.sin(pitch * RAD),
  Math.cos(yaw * RAD) * Math.cos(pitch * RAD),
]
export const lookOf = (d: Vec): Look => ({
  yaw: Math.atan2(d[0], d[2]) / RAD,
  pitch: Math.asin(d[1] / Math.hypot(...d)) / RAD,
})
/** Shortest way around, in degrees. */
export const turnBy = (from: number, to: number) =>
  ((((to - from) % 360) + 540) % 360) - 180
export const angleBetween = (a: Vec, b: Vec) =>
  Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / RAD

/** How low and how high the camera can go. */
export const PITCH = [14, 60] as const
/** A joint of the sunflower is never close to the look where it turns. */
const SUN_WIDTH = 33

export const quarterOf = (yaw: number) => ((Math.round(yaw / 90) % 4) + 4) % 4
const partOf = (level: Level, kind: Part['kind']) =>
  Object.keys(level.parts).find((id) => level.parts[id].kind === kind)
/** The floor at a place. The leaf of a pool is on the same place as the pool. */
export const blockAt = (level: Level, at: Vec) => {
  const floor = level.blocks.findIndex((b) => b.type === 'p' && same(b.at, at))
  return floor < 0 ? level.blocks.findIndex((b) => same(b.at, at)) : floor
}

// ------------------------------------------------------------------- the pose

export interface Pose {
  point: (p: Vec) => Vec
  vec: (v: Vec) => Vec
  /** It is there. A fern that did not drink is not. */
  on: boolean
}

const spin = (q: number, [x, y, z]: Vec): Vec => {
  for (let i = 0; i < q; i++) [x, z] = [z, -x]
  return [x + 0, y, z + 0]
}

/** Where a part is now. */
export const poseOf = (level: Level, state: State, id?: string): Pose => {
  const part = id === undefined ? undefined : level.parts[id]
  const by = (v: Vec, on = true): Pose => ({
    point: (p) => add(p, v),
    vec: (x) => x,
    on,
  })
  const turn = (q: number, pivot: Vec): Pose => ({
    point: (p) => add(spin(q, add(p, pivot, -1)), pivot),
    vec: (v) => spin(q, v),
    on: true,
  })
  if (!part) return by([0, 0, 0])
  switch (part.kind) {
    case 'lift':
      return by([0, state.parts[id!] * part.pace, 0])
    case 'boat':
      return turn(state.parts[id!], part.pivot)
    case 'sun':
      return turn(state.q, part.pivot)
    case 'lily':
      return by([0, state.wet ? part.rise : 0, 0])
    case 'petal':
      return by([0, 0, 0], state.fly)
    case 'fern':
      return by([0, 0, 0], !!state.grown[id!])
  }
}

export interface Box {
  min: Vec
  max: Vec
}
export interface Tile {
  id: number
  way: Way
  /** The middle of the floor. */
  center: Vec
}
export interface PlacedEnd extends Omit<End, 'out'> {
  out: Vec
  center: Vec
  edge: Vec
  tile: number
}
export interface Place {
  tiles: Map<number, Tile>
  boxes: Box[]
  ends: PlacedEnd[]
}

/** All blocks and gates where they are now. */
export const place = (level: Level, state: State): Place => {
  const tiles = new Map<number, Tile>()
  const boxes: Box[] = []
  level.blocks.forEach((b, id) => {
    const { point, on } = poseOf(level, state, b.part)
    if (!on) return
    const at = point(b.at)
    boxes.push({
      min: add(at, [-0.5, -0.5, -0.5]),
      max: add(at, [0.5, 0.5, 0.5]),
    })
    if (b.type === 'g' || b.type === 'l') return
    const way = b.type === 'p' ? 'stone' : 'water'
    tiles.set(id, { id, way, center: add(at, [0, 0.5, 0]) })
  })
  const ends = level.ends.map((e): PlacedEnd => {
    const { point, vec } = poseOf(level, state, e.part)
    const out = vec(DIRS[e.out])
    const center = add(point(e.at), [0, 0.5, 0])
    const tile = level.blocks.findIndex(
      (b) => same(b.at, e.at) && b.part === e.part && b.type !== 'g',
    )
    return { ...e, out, center, edge: add(center, out, 0.5), tile }
  })
  return { tiles, boxes, ends }
}

// ----------------------------------------------------------------- the joints

/** Is anything in front of the point, seen along `d`? */
export const covered = (
  boxes: readonly Box[],
  p: Vec,
  d: Vec,
  far = Infinity,
) => {
  for (const { min, max } of boxes) {
    let enter = 0.01
    let leave = far
    for (let i = 0; i < 3 && enter < leave; i++) {
      if (Math.abs(d[i]) < 1e-9) {
        if (p[i] <= min[i] || p[i] >= max[i]) leave = -1
        continue
      }
      const a = (min[i] - p[i]) / d[i]
      const b = (max[i] - p[i]) / d[i]
      enter = Math.max(enter, Math.min(a, b))
      leave = Math.min(leave, Math.max(a, b))
    }
    if (leave - enter > 1e-3) return true
  }
  return false
}

const GRID = [-0.49, -0.33, -0.17, 0, 0.17, 0.33, 0.49]
/** How much of a floor is on the screen, from 0 to 1. */
export const shown = (boxes: readonly Box[], center: Vec, d: Vec) => {
  let count = 0
  for (const x of GRID) {
    for (const z of GRID) {
      if (!covered(boxes, add(center, [x, 0.01, z]), d)) count++
    }
  }
  return count / GRID.length ** 2
}

export type Verdict =
  | 'joined'
  /** The camera cannot go there. */
  | 'steep'
  /** A gate of the sunflower, and it has turned away. */
  | 'other side'
  /** A half of a butterfly shows its back, or is too thin. */
  | 'from behind'
  | 'covered'
  /** Something hides a part of it. Nobody can say if it is joined. */
  | 'half hidden'

export interface Joint {
  kind: Way | 'wings'
  /** Two gates, or nothing for wings. */
  a: string
  b: string
  direction: Vec
  /** The real distance. Long gaps need a better aim. */
  long: number
  look: Look
  verdict: Verdict
}

/** Two ends meet in exactly one direction: along the line between them. */
export const jointsOf = (level: Level, state: State): Joint[] => {
  const { boxes, ends } = place(level, state)
  const list: Joint[] = []
  const sun = partOf(level, 'sun')
  const riding = !!sun && level.blocks[state.at]?.part === sun
  const judge = (
    kind: Joint['kind'],
    [a, b]: [string, string],
    from: Vec,
    to: Vec,
    check: (d: Vec) => number,
  ) => {
    let gap = add(to, from, -1)
    const long = Math.hypot(...gap)
    if (long < 1e-3) return
    if (gap[1] < 0) gap = scale(gap, -1)
    const direction = scale(gap, 1 / long)
    const look = lookOf(direction)
    const verdict = (): Verdict => {
      if (look.pitch < PITCH[0] || look.pitch > PITCH[1]) return 'steep'
      if (
        sun &&
        !riding &&
        [a, b].some((id) => ends.find((e) => e.id === id)?.part === sun) &&
        Math.abs(turnBy(look.yaw, state.q * 90)) > SUN_WIDTH
      )
        return 'other side'
      const part = check(direction)
      if (part < 0) return 'from behind'
      return part > 0.99 ? 'joined' : part < 0.01 ? 'covered' : 'half hidden'
    }
    list.push({ kind, a, b, direction, long, look, verdict: verdict() })
  }
  ends.forEach((a, i) => {
    for (const b of ends.slice(i + 1)) {
      if (a.way !== b.way || !same(a.out, scale(b.out, -1))) continue
      if (a.part && a.part === b.part) continue
      judge(a.way, [a.id, b.id], a.edge, b.edge, (d) =>
        Math.min(shown(boxes, a.center, d), shown(boxes, b.center, d)),
      )
    }
  })
  if (level.halves && !state.fly) {
    const [l, r] = level.halves.map((h) => {
      const { point, vec } = poseOf(level, state, h.part)
      return { ...h, c: point(h.at), n: vec(DIRS[h.face]) }
    })
    const water = level.pond?.level ?? 0
    const image = (h: typeof l): Vec =>
      h.mirror ? [h.c[0], 2 * water - h.c[1], h.c[2]] : h.c
    if (same(l.n, r.n)) {
      judge('wings', ['', ''], image(l), image(r), (d) => {
        // A thin half looks like a whole butterfly.
        if (dot(l.n, d) < 0.25) return -1
        return Number([l, r].every((h) => seesHalf(level, boxes, h, d)))
      })
    }
  }
  return list
}

/** All of a half is on the screen, also through the water. */
const seesHalf = (
  level: Level,
  boxes: Box[],
  h: Half & { c: Vec; n: Vec },
  d: Vec,
) => {
  const across: Vec = [h.n[2] * h.side, 0, -h.n[0] * h.side]
  return [0.12, 0.45, 0.8].every((u) =>
    [-0.6, 0, 0.6].every((v) => {
      const p = add(add(add(h.c, across, u), h.n, 0.05), [0, v, 0])
      if (!h.mirror) return !covered(boxes, p, d)
      const { level: water, min, max } = level.pond!
      const down: Vec = [d[0], -d[1], d[2]]
      const far = (p[1] - water) / d[1]
      const s = add(p, down, far)
      return (
        s[0] > min[0] &&
        s[0] < max[0] &&
        s[2] > min[1] &&
        s[2] < max[1] &&
        !covered(boxes, p, down, far - 0.02) &&
        !covered(boxes, add(s, [0, 0.01, 0]), d)
      )
    }),
  )
}

export interface View {
  direction: Vec
  look: Look
  joints: Joint[]
  /** The longest gap. */
  reach: number
}

/** All useful directions of the camera for one pose. */
export const viewsOf = (level: Level, state: State): View[] => {
  const views: View[] = []
  const used = new Set(Object.entries(state.stems).flat())
  for (const joint of jointsOf(level, state)) {
    if (joint.verdict !== 'joined') continue
    if (used.has(joint.a) || used.has(joint.b)) continue
    const { direction, look, long } = joint
    const known = views.find((v) => sameView(v.direction, direction))
    if (known) {
      known.joints.push(joint)
      known.reach = Math.max(known.reach, long)
    } else views.push({ direction, look, joints: [joint], reach: long })
  }
  return views
}
export const sameView = (a: Vec | null, b: Vec | null) =>
  a === b || (!!a && !!b && dot(a, b) > 1 - 1e-7)

/** Views do not depend on the camera, so each pose needs one search. */
const cache = new WeakMap<Level, Map<string, View[]>>()
export const views = (level: Level, s: State): View[] => {
  let known = cache.get(level)
  if (!known) cache.set(level, (known = new Map()))
  const sun = partOf(level, 'sun')
  const riding = !!sun && level.blocks[s.at].part === sun
  const { parts, stems, grown, fly, wet, q } = s
  const key = JSON.stringify([parts, stems, grown, fly, wet, q, riding])
  let list = known.get(key)
  if (!list) known.set(key, (list = viewsOf(level, s)))
  return list
}
export const jointsNow = (level: Level, s: State): Joint[] =>
  (s.view &&
    views(level, s).find((v) => sameView(v.direction, s.view))?.joints) ||
  []

// ------------------------------------------------------------------- the ways

export interface Link {
  a: number
  b: number
  kind: 'real' | 'joint' | 'stem'
  /** Where the floor of `a` ends, and where the floor of `b` begins. */
  from: Vec
  to: Vec
  /** The gates, if it goes through gates. */
  gates?: [string, string]
}

/** Real contacts, grown stems, and what the picture joins now. */
export const linksOf = (level: Level, s: State): Link[] => {
  const { tiles, ends } = place(level, s)
  const links: Link[] = []
  const list = [...tiles.values()]
  list.forEach((a, i) => {
    for (const b of list.slice(i + 1)) {
      if (a.way !== b.way) continue
      // A cup takes water only through its gates.
      if ([a, b].some(({ id }) => level.blocks[id].type === 'c')) continue
      const step = add(b.center, a.center, -1)
      if (Math.abs(step[1]) > 1e-3 || Math.abs(Math.hypot(...step) - 1) > 1e-3)
        continue
      const middle = add(a.center, step, 0.5)
      links.push({ a: a.id, b: b.id, kind: 'real', from: middle, to: middle })
    }
  })
  const join = (kind: Link['kind'], x: string, y: string) => {
    const [a, b] = [x, y].map((id) => ends.find((e) => e.id === id)!)
    links.push({
      a: a.tile,
      b: b.tile,
      kind,
      from: a.edge,
      to: b.edge,
      gates: [x, y],
    })
  }
  for (const [bud, to] of Object.entries(s.stems)) join('stem', bud, to)
  for (const { kind, a, b } of jointsNow(level, s)) {
    if (kind === 'wings') continue
    // A bud is closed. Only water opens it.
    if ([a, b].some((id) => ends.find((e) => e.id === id)!.bud)) continue
    join('joint', a, b)
  }
  return links
}

/** Tiles that water reaches. A cup stops it. */
const reachOf = (level: Level, links: Link[], from: number[], out?: string) => {
  const reached = new Set(from)
  const cups = new Set<number>()
  const list = [...from]
  for (const at of list) {
    for (const { a, b, gates } of links) {
      if (a !== at && b !== at) continue
      const to = a === at ? b : a
      if (level.blocks[at].type === 'c' && !gates?.includes(out!)) continue
      if (level.blocks[to].type === 'c') {
        if (gates?.includes(level.blocks[to].in!)) cups.add(to)
        continue
      }
      if (reached.has(to) || level.blocks[to].type === 'p') continue
      reached.add(to)
      list.push(to)
    }
  }
  return { reached, cups }
}

/** Which tiles carry water now. */
export const waterOf = (level: Level, s: State) =>
  reachOf(
    level,
    linksOf(level, { ...s, wet: false }).filter(
      ({ a }) => level.blocks[a].type !== 'p',
    ),
    level.blocks.flatMap((b, i) => (b.spring ? [i] : [])),
  ).reached

/** What happens by itself: wings meet, water runs, a cup fills, a fern grows. */
export const settle = (level: Level, before: State): State => {
  const s = { ...before }
  if (jointsNow(level, s).some((j) => j.kind === 'wings')) s.fly = true
  if (!level.blocks.some((b) => b.spring)) return s
  // The leaf on the pool does not change how water runs.
  const links = linksOf(level, { ...s, wet: false }).filter(
    ({ a }) => level.blocks[a].type !== 'p',
  )
  const drink = (reached: Set<number>) => {
    let drank = false
    for (const i of reached) {
      const { feeds } = level.blocks[i]
      if (!feeds || s.grown[feeds]) continue
      s.grown = { ...s.grown, [feeds]: true }
      drank = true
    }
    return drank
  }
  const springs = level.blocks.flatMap((b, i) => (b.spring ? [i] : []))
  const { reached, cups } = reachOf(level, links, springs)
  drink(reached)
  s.wet = [...reached].some((i) => level.blocks[i].type === 'o')
  for (const cup of cups) s.cups = { ...s.cups, [cup]: true }
  for (const cup of Object.keys(s.cups)) {
    const { out } = level.blocks[+cup]
    if (!drink(reachOf(level, links, [+cup], out).reached)) continue
    const { [cup]: _, ...rest } = s.cups
    s.cups = rest
  }
  return s
}

// ------------------------------------------------------------------ the moves

export const startOf = (level: Level): State => {
  const parts: State['parts'] = {}
  for (const [id, part] of Object.entries(level.parts)) {
    if (part.kind === 'lift' || part.kind === 'boat')
      parts[id] = part.start ?? 0
  }
  return settle(level, {
    at: blockAt(level, level.start),
    view: null,
    parts,
    stems: {},
    cups: {},
    grown: {},
    fly: false,
    wet: false,
    q: quarterOf(level.look.yaw),
  })
}

/** The camera comes to rest in a view, or leaves it. */
export const see = (level: Level, s: State, view: Vec | null): State =>
  sameView(view, s.view) ? s : settle(level, { ...s, view })

/** An empty sunflower follows the look. */
export const faceTo = (level: Level, s: State, q: number): State => {
  const sun = partOf(level, 'sun')
  if (!sun || level.blocks[s.at].part === sun || q === s.q) return s
  return settle(level, { ...s, q, view: null })
}

/** Wink steps to a neighbour. The picture stays. */
export const step = (level: Level, s: State, to: number): State => {
  const next = { ...s, at: to }
  const sun = partOf(level, 'sun')
  if (sun && level.blocks[s.at].part === sun && level.blocks[to].part !== sun) {
    // It is free again. It turns only if the player went to another side.
    if (s.view) next.q = quarterOf(lookOf(s.view).yaw)
    if (next.q !== s.q) next.view = null
  }
  return settle(level, next)
}

/** A grown stem holds both ends. */
export const isTied = (level: Level, s: State, id: string) =>
  Object.entries(s.stems)
    .flat()
    .some((e) => level.ends.find((x) => x.id === e)!.part === id)

/** A part that a finger can move, moved. `null`: it cannot. */
export const pullPart = (
  level: Level,
  s: State,
  id: string,
  value: number,
): State | null => {
  const part = level.parts[id]
  if (isTied(level, s, id)) return null
  if (part.kind === 'boat') value = ((value % 4) + 4) % 4
  else if (part.kind !== 'lift' || value < 0 || value > part.max) return null
  if (value === s.parts[id]) return null
  return settle(level, {
    ...s,
    parts: { ...s.parts, [id]: value },
    view: null,
  })
}

/** The bud that Wink can water here, and the gate that it touches now. */
export const budAt = (level: Level, s: State) => {
  for (const { a, b } of jointsNow(level, s)) {
    const bud = level.ends.find((e) => e.bud && (e.id === a || e.id === b))
    if (bud) return { bud, to: bud.id === a ? b : a }
  }
  return null
}
export const pour = (level: Level, s: State): State | null => {
  const found = budAt(level, s)
  if (!found || !same(level.blocks[s.at].at, found.bud.stand!)) return null
  return settle(level, {
    ...s,
    stems: { ...s.stems, [found.bud.id]: found.to },
  })
}

export type Move =
  | { kind: 'turn'; to: Vec }
  /** Away from a view, so that something that it holds lets go. */
  | { kind: 'away' }
  | { kind: 'walk'; to: number }
  | { kind: 'part'; id: string; value: number }
  | { kind: 'pour'; bud: string }

export const movesOf = (level: Level, s: State) => {
  const out: { move: Move; next: State }[] = []
  const sun = partOf(level, 'sun')
  const free = sun && level.blocks[s.at].part !== sun
  for (const q of free ? [0, 1, 2, 3] : [s.q]) {
    // On the way to another view the camera is in none.
    const open = see(level, faceTo(level, s, q), null)
    if (s.view || q !== s.q) out.push({ move: { kind: 'away' }, next: open })
    for (const { direction } of views(level, open)) {
      if (sameView(direction, s.view)) continue
      out.push({
        move: { kind: 'turn', to: direction },
        next: see(level, open, direction),
      })
    }
  }
  for (const { a, b } of linksOf(level, s)) {
    if (a !== s.at && b !== s.at) continue
    const to = a === s.at ? b : a
    if (level.blocks[to].type !== 'p') continue
    out.push({ move: { kind: 'walk', to }, next: step(level, s, to) })
  }
  for (const id of Object.keys(s.parts)) {
    for (const by of [1, -1]) {
      const next = pullPart(level, s, id, s.parts[id] + by)
      if (next)
        out.push({ move: { kind: 'part', id, value: next.parts[id] }, next })
    }
  }
  const next = pour(level, s)
  if (next)
    out.push({ move: { kind: 'pour', bud: budAt(level, s)!.bud.id }, next })
  return out
}

const keyOf = (s: State) =>
  JSON.stringify({ ...s, view: s.view?.map((x) => x.toFixed(4)) ?? null })
export const goalOf = (level: Level) => blockAt(level, level.goal)

interface Node {
  state: State
  back: Node | null
  move: Move | null
  cost: number
  into: Node[]
}
export interface Solution {
  /** `null`: the flower cannot be reached. */
  moves: Move[] | null
  states: State[]
  /** Places from where nobody can win any more. */
  stuck: State[]
}

/** Searches everything that a player can do. `skip` takes moves away. */
export const solve = (
  level: Level,
  from = startOf(level),
  skip: (move: Move, next: State) => boolean = () => false,
): Solution => {
  const goal = goalOf(level)
  const nodes = new Map<string, Node>()
  const first: Node = { state: from, back: null, move: null, cost: 0, into: [] }
  nodes.set(keyOf(from), first)
  // Walking is free, so the way with the fewest turns and pulls comes first.
  let now = [first]
  const later: Node[] = []
  let win: Node | null = null
  const done = new Set<Node>()
  while (now.length || later.length) {
    if (!now.length) now = later.splice(0)
    const node = now.shift()!
    if (done.has(node)) continue
    done.add(node)
    if (node.state.at === goal) {
      win ??= node
      continue
    }
    for (const { move, next } of movesOf(level, node.state)) {
      if (skip(move, next)) continue
      const key = keyOf(next)
      const cost = node.cost + Number(move.kind !== 'walk')
      let to = nodes.get(key)
      if (!to || (cost < to.cost && !done.has(to))) {
        const into = to?.into ?? []
        if (to) Object.assign(to, { back: node, move, cost })
        else {
          to = { state: next, back: node, move, cost, into }
          nodes.set(key, to)
        }
        ;(move.kind === 'walk' ? now : later).push(to)
      }
      to.into.push(node)
    }
  }
  const alive = new Set([...nodes.values()].filter((n) => n.state.at === goal))
  for (const n of alive) for (const p of n.into) alive.add(p)
  const moves: Move[] = []
  for (let n = win; n?.move; n = n.back) moves.unshift(n.move)
  return {
    moves: win && moves,
    states: [...nodes.values()].map((n) => n.state),
    stuck: [...nodes.values()].filter((n) => !alive.has(n)).map((n) => n.state),
  }
}

// ------------------------------------------------------------------- the pull

/** Degrees around a view where the picture holds, and where it pulls. */
export const holdOf = ({ reach }: View) => ({
  hold: Math.min(8, Math.max(4, Math.asin(Math.min(1, 0.45 / reach)) / RAD)),
  pull: 7,
})

export interface Seen {
  look: Look
  /** The view that holds, by index. */
  view: number | null
  /** The closest view, and how close: 0 is far, 1 is there. */
  close: number | null
  warmth: number
}

/**
 * What the player sees when the finger asks for `raw`. Close to a view the
 * picture goes there by itself, like a wheel into its notch.
 */
export const pull = (raw: Look, list: View[]): Seen => {
  const d = directionOf(raw)
  let close: number | null = null
  let away = Infinity
  list.forEach((view, i) => {
    const angle = angleBetween(d, view.direction)
    if (angle < away) {
      away = angle
      close = i
    }
  })
  if (close === null) return { look: raw, view: null, close, warmth: 0 }
  const view = list[close]
  const { hold, pull } = holdOf(view)
  const warmth = Math.max(0, 1 - away / 45)
  // The yaw closest to the finger, so nothing jumps by 360 degrees.
  const yaw = raw.yaw + turnBy(raw.yaw, view.look.yaw)
  const there = { yaw, pitch: view.look.pitch }
  if (away <= hold) return { look: there, view: close, close, warmth: 1 }
  if (away >= hold + pull) return { look: raw, view: null, close, warmth }
  const k = (away - hold) / pull
  const free = k * k * (3 - 2 * k)
  return {
    look: {
      yaw: there.yaw + (raw.yaw - there.yaw) * free,
      pitch: there.pitch + (raw.pitch - there.pitch) * free,
    },
    view: null,
    close,
    warmth,
  }
}

/** Steps on the way into a view, in degrees to the side. */
export const APPROACH = [-40, -30, -20, -10, 0, 10, 20, 30, 40] as const

/** How much of both floors a player sees on the way into a view. */
export const approachOf = (
  boxes: readonly Box[],
  ends: readonly PlacedEnd[],
  { a, b, look }: Joint,
) =>
  APPROACH.map((by) => {
    const d = directionOf({ yaw: look.yaw + by, pitch: look.pitch })
    return Math.min(
      ...ends
        .filter((e) => e.id === a || e.id === b)
        .map((e) => shown(boxes, e.center, d)),
    )
  })

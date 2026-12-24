import { relations, type Relation } from './graph'
import {
  isArea,
  isPackage,
  layerFor,
  members,
  packages,
  pathTo,
} from './hierarchy'
import { areaKey, layerIds } from './layers'
import { width, height, points } from './map'

// Centers and extents relative to the parent. Neither screen dimensions nor
// selection participate in the geometry. The same export can recur indefinitely.
export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export interface Place extends Box {
  key: string
  parent?: Place
  aspect: number
  link?: Relation
  children?: WeakRef<Place[]>
}
export const world: Place = {
  key: '',
  aspect: width / height,
  x: 0.5,
  y: 0.5,
  w: 1,
  h: 1,
}
const roots: Place[] = layerIds.map((id) => {
  const [x, y] = points[id],
    w = id === 'core' ? 192 : 180,
    h = id === 'core' ? 158 : 120
  return {
    key: areaKey(id),
    parent: world,
    aspect: w / h,
    x: x / width,
    y: y / height,
    w: w / width,
    h: h / height,
  }
})

// Keep a ring stable while any of its labels, the selection, or the camera
// refers to it. The root must not retain every recursive route ever visited.
const rings = new WeakMap<Place, Place[]>()
export function children(parent: Place): Place[] {
  if (parent === world) return roots
  const cached = parent.children?.deref()
  if (cached) return cached
  const key = parent.key
  const links = isArea(key) || isPackage(key) ? [] : relations(key)
  const keys = isArea(key)
    ? packages.get(layerFor(key))!
    : (members.get(key) ?? links.map((l) => l.key))
  const count = keys.length
  const aspect = 1.72
  const slots = orbit(count)
  if (parent.link && parent.parent) {
    const back = keys.indexOf(parent.parent.key)
    if (back !== -1) placeReturn(slots, back, parent)
  }
  const peers = keys.map((key, i) => {
    const [dx, dy, w] = slots[i]!
    return {
      parent,
      key,
      link: links[i],
      aspect,
      x: 0.5 + dx,
      y: 0.5 + dy,
      w,
      h: (w * parent.aspect) / aspect,
    }
  })
  for (const peer of peers) rings.set(peer, peers)
  parent.children = new WeakRef(peers)
  return peers
}

// The box belongs to the camera, not to the label. Reserve a clear center
// on every branch and distribute peers along the perimeter. The corner
// anchors keep even the densest rings clear of their neighbours.
type Slot = [dx: number, dy: number, width: number]
const smallOrbitRadius = (size: number) => (1 - size) * 0.483

// A → B → A should continue away from the first A. Only this occurrence
// owns these slots, so the shared graph and the order of its links stay fixed.
function placeReturn(slots: Slot[], back: number, via: Place) {
  const dx = (via.x - 0.5) / via.w
  const dy = (via.y - 0.5) / via.h
  if (slots.length <= 2) {
    // One point or an antipodal pair can follow the incoming ray exactly.
    const size = slots[back]![2]
    const scale = smallOrbitRadius(size) / Math.max(Math.abs(dx), Math.abs(dy))
    slots[back] = [dx * scale, dy * scale, size]
    if (slots.length === 2) slots[1 - back] = [-dx * scale, -dy * scale, size]
    return
  }
  // Pick the closest direction in screen space, accounting for the wide canvas.
  const aspect = via.aspect
  let best = -Infinity
  let far = back
  for (const [i, [x, y]] of slots.entries()) {
    const alignment =
      (dx * x * aspect ** 2 + dy * y) / Math.hypot(x * aspect, y)
    if (alignment > best) {
      best = alignment
      far = i
    }
  }
  const displaced = slots[far]!
  slots[far] = slots[back]!
  slots[back] = displaced
}

function orbit(n: number): Slot[] {
  if (!n) return []
  if (n < 8) {
    const size = [0, 0.415, 0.35, 0.336, 0.335, 0.305, 0.284, 0.26][n]!
    const start = [
      0,
      -0.73,
      -0.28,
      -Math.PI / 2,
      -0.77,
      -Math.PI / 2,
      0,
      -Math.PI / 2,
    ][n]!
    const radius = smallOrbitRadius(size)
    return Array.from({ length: n }, (_, i) => {
      const angle = start + (2 * Math.PI * i) / n
      const x = Math.cos(angle),
        y = Math.sin(angle)
      const k = radius / Math.pow(x ** 4 + y ** 4, 0.25)
      return [x * k, y * k, size]
    })
  }
  const sides = [0, 2, 1, 3].map((p) => Math.floor((n + p) / 4))
  const size = Math.min(0.25, 0.82 / (Math.max(...sides) + 0.85))
  const radius = (1 - size) * 0.49
  const slots: Slot[] = []
  for (let side = 0; side < 4; side++) {
    for (let j = 0; j < sides[side]!; j++) {
      const a = (2 * j) / sides[side]! - 1
      const offset = radius * a * 0.86
      const reach = radius * (1 - 0.14 * a * a)
      const sign = side < 2 ? 1 : -1
      slots.push(
        side % 2
          ? [reach * sign, offset * sign, size]
          : [offset * sign, -reach * sign, size],
      )
    }
  }
  return slots
}
export function canonical(key: string) {
  return pathTo(key).reduce(
    (parent, key) => children(parent).find((c) => c.key === key)!,
    world,
  )
}
export function inside(box: Box, place: Place): Box {
  return {
    x: box.x + (place.x - 0.5) * box.w,
    y: box.y + (place.y - 0.5) * box.h,
    w: box.w * place.w,
    h: box.h * place.h,
  }
}
export function outside(box: Box, place: Place): Box {
  const w = box.w / place.w,
    h = box.h / place.h
  return {
    x: box.x - (place.x - 0.5) * w,
    y: box.y - (place.y - 0.5) * h,
    w,
    h,
  }
}
export function ancestors(place: Place) {
  const path: Place[] = []
  while (place.parent) {
    path.push(place)
    place = place.parent
  }
  return path.reverse()
}

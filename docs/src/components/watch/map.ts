import type { NodeId } from './catalog'

export const colors = {
  Application: '#94acff',
  Analytics: '#4fe2c1',
  Capture: '#59c5ff',
  Tracing: '#ffc675',
  Delivery: '#ff93ae',
  Core: '#bd9aff',
}

export type Group = keyof typeof colors

import { layerOf, type Layer } from './layers'
import { edges } from './graph'
import { extensions } from './relations'
import { catalog } from './catalog'
export const width = 1180
export const height = 700
export const ids = Object.keys(catalog) as NodeId[]
export const groups: Record<NodeId, Group> = {
  core: 'Core',
  state: 'Application',
  persist: 'Application',
  ui: 'Application',
  forms: 'Application',
  async: 'Application',
  router: 'Application',
  analytics: 'Analytics',
  events: 'Analytics',
  lite: 'Analytics',
  browser: 'Capture',
  auto: 'Capture',
  engine: 'Capture',
  consent: 'Capture',
  network: 'Capture',
  diagnostics: 'Capture',
  context: 'Tracing',
  kernel: 'Tracing',
  sinks: 'Delivery',
  delivery: 'Delivery',
  gateway: 'Delivery',
  admin: 'Delivery',
}
export const points: Record<Layer, [number, number]> = {
  core: [549, 340],
  state: [302, 228],
  async: [302, 462],
  ui: [123, 92],
  forms: [119, 343],
  router: [423, 77],
  admin: [145, 610],
  kernel: [525, 608],
  analytics: [739, 100],
  browser: [810, 305],
  diagnostics: [1050, 243],
  consent: [1042, 66],
  network: [1045, 462],
  delivery: [863, 607],
}
// Project the same API edges used by deep zoom. Keep all pairs in the SVG
// so hovering can reveal long links without moving any of the anchors.
type Pair = {
  from: Layer
  to: Layer
  links: typeof edges
  secondary: boolean
  distance: number
}
const pairs = new Map<string, Pair>()
for (const edge of edges) {
  const a = layerOf(extensions[edge.source]!.group),
    b = layerOf(extensions[edge.target]!.group)
  if (a === b) continue
  const from = a < b ? a : b,
    to = a < b ? b : a
  const id = from + '/' + to
  let pair = pairs.get(id)
  if (!pair) {
    const distance = Math.hypot(
      points[from][0] - points[to][0],
      points[from][1] - points[to][1],
    )
    pair = { from, to, links: [], distance, secondary: distance > 345 }
    pairs.set(id, pair)
  }
  pair.links.push(edge)
}
export const connections = Array.from(pairs.values())
// Keep isolated areas reachable in the default view using their shortest edge.
for (const layer of Object.keys(points) as Layer[]) {
  const adjacent = connections.filter(
    (pair) => pair.from === layer || pair.to === layer,
  )
  if (adjacent.length && !adjacent.some((pair) => !pair.secondary)) {
    const closest = adjacent.sort((a, b) => a.distance - b.distance)[0]!
    closest.secondary = false
  }
}
export const profiles: Record<string, NodeId[]> = {
  All: ids,
  App: ['core', 'state', 'forms', 'ui', 'persist', 'async', 'router'],
  Lite: ['core', 'lite', 'events', 'gateway'],
  Manual: ['core', 'kernel', 'sinks', 'context', 'async'],
  Browser: [
    'core',
    'browser',
    'engine',
    'analytics',
    'events',
    'consent',
    'diagnostics',
    'network',
    'delivery',
  ],
  Debug: [
    'core',
    'async',
    'state',
    'router',
    'auto',
    'engine',
    'diagnostics',
    'network',
    'context',
    'delivery',
    'admin',
  ],
}

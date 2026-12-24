import type { NodeId } from './catalog'

// A feature can live in several packages. The same package appears under
// multiple features, with only the exports relevant to that branch.
export const layers = {
  core: ['core'],
  state: ['state', 'persist'],
  async: ['async'],
  forms: ['forms'],
  ui: ['ui'],
  router: ['router'],
  analytics: ['analytics', 'lite', 'events'],
  browser: ['browser', 'auto', 'engine'],
  diagnostics: ['diagnostics'],
  network: ['network'],
  kernel: ['kernel', 'context'],
  delivery: ['delivery', 'sinks', 'gateway'],
  admin: ['admin'],
  consent: ['consent'],
} as const satisfies Record<string, readonly NodeId[]>
export type Layer = keyof typeof layers
export const layerIds = Object.keys(layers) as Layer[]
export const layerOf = (id: NodeId) =>
  layerIds.find((layer) => (layers[layer] as readonly NodeId[]).includes(id))!
export const labels: Record<Layer, string> = {
  core: 'Reatom Core',
  state: 'State & storage',
  async: 'Async',
  forms: 'Forms',
  ui: 'UI bindings',
  router: 'Routing',
  analytics: 'Analytics',
  browser: 'Capture',
  diagnostics: 'Monitoring',
  network: 'Network',
  kernel: 'Tracing',
  delivery: 'Delivery',
  admin: 'Debugging',
  consent: 'Privacy',
}
export const packageKey = (layer: Layer, pkg: string) =>
  'pkg:' + layer + ':' + pkg
export const areaKey = (layer: Layer) => 'area:' + layer
export const owner = (pkg: string) =>
  pkg === 'internal' ? '@reatom/opentelemetry' : pkg

// A partial area and its packages have their own measured imports.
export const selectionKey = (key: string, groups: readonly NodeId[]) => {
  const full = layers[key.split(':')[1] as Layer]
  return groups.length === full.length ? key : key + '|' + groups.join(',')
}

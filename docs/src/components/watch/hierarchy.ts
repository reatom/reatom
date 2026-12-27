import { catalog, type NodeId } from './catalog'
import {
  areaKey,
  type Layer,
  layerIds,
  layerOf,
  layers,
  owner,
  packageKey,
  selectionKey,
} from './layers'
import { extensions } from './relations'
import { samples } from './sizes'

export const members = new Map<string, string[]>()
export const packages = new Map<Layer, string[]>()
export const packageOf = (key: string) =>
  packageKey(layerOf(extensions[key]!.group), owner(samples[key]!.pkg!))
export const packageName = (key: string) => key.split(':')[2]!
export const isPackage = (key: string) => key.startsWith('pkg:')
export const isArea = (key: string) => key.startsWith('area:')
export const layerFor = (key: string): Layer =>
  isArea(key) || isPackage(key)
    ? (key.split(':')[1] as Layer)
    : layerOf(extensions[key]?.group ?? (key.slice(7) as NodeId))
for (const layer of layerIds) {
  const keys = Object.keys(extensions).filter(
    (key) => layerOf(extensions[key]!.group) === layer,
  )
  members.set(areaKey(layer), keys)
  const set = [...new Set(keys.map(packageOf))]
  packages.set(layer, set)
  for (const pkg of set)
    members.set(
      pkg,
      keys.filter((key) => packageOf(key) === pkg),
    )
}
export function pathTo(key: string) {
  const layer = layerFor(key)
  const path = [areaKey(layer)]
  if (isArea(key)) return path
  if (key.startsWith('module:')) {
    const id = key.slice(7)
    const matching = packages
      .get(layer)!
      .filter((pkg) =>
        members.get(pkg)!.some((key) => extensions[key]!.group === id),
      )
    if (matching.length === 1) path.push(matching[0]!)
  } else if (isPackage(key)) path.push(key)
  else path.push(packageOf(key), key)
  return path
}
export const areasFor = (ids: readonly NodeId[]) => [
  ...new Set(ids.map(layerOf)),
]
// Filtering is a projection. Keep the unfiltered siblings for positions,
// then use the same subset for the diagram, labels, inspector and measurements.
export function projectBundle(included: ReadonlySet<NodeId>) {
  const visible = new Set<string>([...included].map((id) => 'module:' + id))
  const lists = new Map<string, string[]>()
  const measurements = new Map<string, string>()
  for (const layer of layerIds) {
    const active = layers[layer].filter((id) => included.has(id))
    if (!active.length) continue
    const area = areaKey(layer)
    const pkgs: string[] = []
    for (const pkg of packages.get(layer)!) {
      const methods = members
        .get(pkg)!
        .filter((key) => included.has(extensions[key]!.group))
      if (!methods.length) continue
      lists.set(pkg, methods)
      methods.forEach((key) => visible.add(key))
      visible.add(pkg)
      pkgs.push(pkg)
      measurements.set(pkg, selectionKey(pkg, active))
    }
    lists.set(area, pkgs)
    visible.add(area)
    measurements.set(area, selectionKey(area, active))
  }
  return {
    visible,
    list: (key: string) => lists.get(key) ?? [],
    sizeKey: (key: string) => measurements.get(key) ?? key,
    count: (key: string) =>
      members.get(key)!.filter((api) => visible.has(api)).length,
  }
}
export let bundle = projectBundle(
  new Set(layerIds.flatMap((id) => [...layers[id]])),
)
let signature = ''
export function setBundle(included: ReadonlySet<NodeId>) {
  const next = [...included].sort().join(',')
  if (signature === next) return
  signature = next
  bundle = projectBundle(included)
}

export function areaSummary(id: Layer) {
  const active = layers[id].filter((module) =>
    bundle.visible.has('module:' + module),
  )
  return active.length === layers[id].length || !active.length
    ? catalog[id].summary
    : active.map((module) => catalog[module].summary).join(' ')
}

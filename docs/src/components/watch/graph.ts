import { extensions } from './relations'

export const types = {
  requires: [
    'Requires',
    '#84b2ff',
    'A required capability or model. The caller can supply it.',
  ],
  hosts: [
    'Host',
    '#70d4ee',
    'Choose one of these hosts. Each provides the collector with consent and the current view.',
  ],
  includes: [
    'Includes',
    '#51e1bf',
    'Part of the default composition, such as a collector inside a preset.',
  ],
  options: [
    'Option',
    '#ffc675',
    'An optional argument or a feature enabled by configuration.',
  ],
  integrations: [
    'Integration',
    '#dc9eff',
    'Separate features that can work together. Neither is included by this link.',
  ],
} as const
export type Kind = keyof typeof types
export type Mode = 'links' | 'uses' | 'users'
const kinds = Object.keys(types) as Kind[]
type Edge = { source: string; target: string; kind: Kind }
export const edges: Edge[] = Object.entries(extensions).flatMap(
  ([source, entry]) =>
    kinds.flatMap((kind) =>
      (entry[kind] ?? []).map((target) => ({ source, target, kind })),
    ),
)

export type Relation = { kind: Kind; incoming: boolean; key: string }
// Store both traversal directions once, even when a cycle is expanded repeatedly.
const adjacency = new Map<string, Relation[]>()
for (const key of Object.keys(extensions)) adjacency.set(key, [])
for (const { source, target, kind } of edges) {
  adjacency.get(source)!.push({ key: target, kind, incoming: false })
  adjacency.get(target)!.push({ key: source, kind, incoming: true })
}
for (const list of adjacency.values())
  list.sort((a, b) => Number(b.incoming) - Number(a.incoming))
export function relations(key: string) {
  return adjacency.get(key) ?? []
}
export type LinkFilter = { mode: Mode; filters: Set<Kind> }
export function matches(link: Relation, filter: LinkFilter) {
  if (!filter.filters.has(link.kind)) return false
  if (filter.mode === 'links') return true
  return (
    link.kind !== 'integrations' && link.incoming === (filter.mode === 'users')
  )
}

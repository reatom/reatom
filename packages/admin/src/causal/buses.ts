import type { CausalEdge } from './graph'

export type CausalBusDirection = 'causes' | 'effects' | 'edge'

/** An exact, disjoint set of projected relationships with one shared endpoint. */
export interface CausalBusGroup {
  key: string
  anchor: string
  direction: CausalBusDirection
  edges: readonly CausalEdge[]
  start: number
  end: number
  hidden: boolean
  cyclic: boolean
  /** JSON([source of causes, source of effects]); never a model-name family. */
  sourceKey: string
  hiddenIds: readonly string[]
}
export interface CausalBusRoute extends CausalBusGroup {
  /** Null means the complete group is represented by explicit count portals. */
  lane: number | null
}
export interface CausalBusBranch {
  route: CausalBusRoute
  incoming: boolean
  outgoing: boolean
  /** Number of this route's exact projected relations incident to this event. */
  count: number
  hiddenCount: number
}
export interface CausalBusPortal {
  incoming: number
  outgoing: number
  /** Distinct omitted route groups incident to this event. */
  routes: number
}
interface IncidentGroup {
  index: number
  incoming: boolean
  outgoing: boolean
  count: number
  hiddenCount: number
}
export interface CausalBusProjection {
  ranks: ReadonlyMap<string, number>
  groups: readonly CausalBusGroup[]
  incoming: ReadonlyMap<string, readonly CausalEdge[]>
  outgoing: ReadonlyMap<string, readonly CausalEdge[]>
  edgeByKey: ReadonlyMap<string, CausalEdge>
  incidents: ReadonlyMap<string, readonly IncidentGroup[]>
  boundaries: ReadonlyMap<string, readonly string[]>
  relationCount: number
}
interface BusIntervalNode {
  route: CausalBusRoute
  max: number
  left: BusIntervalNode | null
  right: BusIntervalNode | null
}
interface OmittedIndex {
  starts: readonly number[]
  ends: readonly number[]
  startRelations: readonly number[]
  endRelations: readonly number[]
}
export interface CausalBusLayout {
  ranks: ReadonlyMap<string, number>
  routes: readonly CausalBusRoute[]
  laneCount: number
  trackBudget: number
  incoming: ReadonlyMap<string, readonly CausalEdge[]>
  outgoing: ReadonlyMap<string, readonly CausalEdge[]>
  edgeByKey: ReadonlyMap<string, CausalEdge>
  routesByEvent: ReadonlyMap<string, readonly CausalBusRoute[]>
  /** Geometry branches only. Access is O(incident route output), not degree. */
  branchesByEvent: ReadonlyMap<string, readonly CausalBusBranch[]>
  portals: ReadonlyMap<string, CausalBusPortal>
  boundaries: ReadonlyMap<string, readonly string[]>
  omittedRouteCount: number
  omittedRelationCount: number
  relationCount: number
  tree: BusIntervalNode | null
  omittedIndex: OmittedIndex
}
export interface CausalBusOptions {
  sources?: ReadonlyMap<string, string>
  boundaries?: ReadonlyMap<string, readonly string[]>
}

interface SourcePairEntry {
  sourceKey: string
  sigIds: [number, number, number, number]
}

interface BusProjectionState {
  identity: object
  pairCache: Map<string, Map<string, SourcePairEntry>>
  sigStrings: string[]
  sigSourceKeys: string[]
  effectsGroupByAnchorSig: Map<string, Map<number, number>>
  fullOwnership: Set<number>
  blockMaxEnd: number[]
  orderLen: number
}

interface ModifiedPreTailGroup {
  gIdx: number
  oldEnd: number
  newEnd: number
  addedEdges: readonly CausalEdge[]
}

interface BusProjectionDelta {
  previousIdentity: object
  oldGroupCount: number
  tailStart: number
  modifiedPreTail: readonly ModifiedPreTailGroup[]
}

interface BusLayoutState {
  projectionIdentity: object
  trackBudget: number
  tracks: CausalBusRoute[][]
  tailEnds: Float64Array
  checkpoints: Float64Array[]
  omitted: CausalBusRoute[]
  omittedByEnd: CausalBusRoute[]
}

const busProjectionStates = new WeakMap<
  CausalBusProjection,
  BusProjectionState
>()
const busProjectionDeltas = new WeakMap<
  CausalBusProjection,
  BusProjectionDelta
>()
const busLayoutStates = new WeakMap<CausalBusLayout, BusLayoutState>()

const EMPTY_STRINGS: readonly string[] = []
const EMPTY_EDGES: readonly CausalEdge[] = []
const BLOCK_SHIFT = 8
const BLOCK_SIZE = 1 << BLOCK_SHIFT
const TAIL_PATCH_WINDOW = 512

const append = <T>(index: Map<string, T[]>, key: string, value: T) => {
  const bucket = index.get(key)
  if (bucket) bucket.push(value)
  else index.set(key, [value])
}
const compareKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

const compareGroup = (a: CausalBusGroup, b: CausalBusGroup) =>
  a.start - b.start ||
  b.edges.length - a.edges.length ||
  a.end - b.end ||
  compareKey(a.key, b.key)

const compareByEnd = (a: CausalBusRoute, b: CausalBusRoute) =>
  a.end - b.end || compareKey(a.key, b.key)

const uniqueSortedHidden = (hidden: readonly string[]): readonly string[] => {
  if (hidden.length === 0) return EMPTY_STRINGS
  if (hidden.length === 1) return [hidden[0]!]
  const seen = new Set<string>()
  for (let i = 0; i < hidden.length; i++) seen.add(hidden[i]!)
  return [...seen].sort(compareKey)
}

const uniqueHiddenCount = (hidden: readonly string[]): number => {
  if (hidden.length <= 1) return hidden.length
  const seen = new Set<string>()
  for (let i = 0; i < hidden.length; i++) seen.add(hidden[i]!)
  return seen.size
}

const getOrCreatePairEntry = (
  pairCache: Map<string, Map<string, SourcePairEntry>>,
  sigStrings: string[],
  sigSourceKeys: string[],
  fromSource: string,
  toSource: string,
): SourcePairEntry => {
  let inner = pairCache.get(fromSource)
  if (!inner) pairCache.set(fromSource, (inner = new Map()))
  let entry = inner.get(toSource)
  if (!entry) {
    const sourceKey = JSON.stringify([fromSource, toSource])
    const base = sigStrings.length
    sigStrings.push(
      JSON.stringify([fromSource, toSource, false, false]),
      JSON.stringify([fromSource, toSource, false, true]),
      JSON.stringify([fromSource, toSource, true, false]),
      JSON.stringify([fromSource, toSource, true, true]),
    )
    sigSourceKeys.push(sourceKey, sourceKey, sourceKey, sourceKey)
    entry = {
      sourceKey,
      sigIds: [base, base + 1, base + 2, base + 3],
    }
    inner.set(toSource, entry)
  }
  return entry
}

const edgeSigIdOf = (
  edge: CausalEdge,
  sourcesMap: ReadonlyMap<string, string> | undefined,
  pairCache: Map<string, Map<string, SourcePairEntry>>,
  sigStrings: string[],
  sigSourceKeys: string[],
): number => {
  const fromSource = sourcesMap ? (sourcesMap.get(edge.from) ?? '') : ''
  const toSource = sourcesMap ? (sourcesMap.get(edge.to) ?? '') : ''
  const pair = getOrCreatePairEntry(
    pairCache,
    sigStrings,
    sigSourceKeys,
    fromSource,
    toSource,
  )
  const flags = (edge.hidden.length > 0 ? 2 : 0) | (edge.cyclic ? 1 : 0)
  return pair.sigIds[flags]!
}

const addGroupIncidents = (
  incidents: Map<string, IncidentGroup[]>,
  group: CausalBusGroup,
  gIdx: number,
  ranks: ReadonlyMap<string, number>,
  leafStamp: Int32Array | null,
) => {
  const members = group.edges
  if (group.direction === 'edge') {
    const edge = members[0]!
    const hiddenCount = group.hiddenIds.length
    append(incidents, edge.from, {
      index: gIdx,
      incoming: false,
      outgoing: true,
      count: 1,
      hiddenCount,
    })
    append(incidents, edge.to, {
      index: gIdx,
      incoming: true,
      outgoing: false,
      count: 1,
      hiddenCount,
    })
    return
  }
  const isCauses = group.direction === 'causes'
  append(incidents, group.anchor, {
    index: gIdx,
    incoming: isCauses,
    outgoing: !isCauses,
    count: members.length,
    hiddenCount: group.hiddenIds.length,
  })
  let duplicateLeaves: Map<string, Set<string>> | null = null
  let seenLocal: Set<string> | null = leafStamp ? null : new Set<string>()
  for (let i = 0; i < members.length; i++) {
    const edge = members[i]!
    const other = isCauses ? edge.from : edge.to
    let firstForLeaf: boolean
    if (leafStamp) {
      const otherRank = ranks.get(other)!
      firstForLeaf = leafStamp[otherRank] !== gIdx
      if (firstForLeaf) leafStamp[otherRank] = gIdx
    } else {
      firstForLeaf = !seenLocal!.has(other)
      if (firstForLeaf) seenLocal!.add(other)
    }
    if (firstForLeaf) {
      append(incidents, other, {
        index: gIdx,
        incoming: !isCauses,
        outgoing: isCauses,
        count: 1,
        hiddenCount: group.hidden ? uniqueHiddenCount(edge.hidden) : 0,
      })
    } else {
      const list = incidents.get(other)!
      const entry = list[list.length - 1]!
      entry.count++
      if (group.hidden) {
        if (!duplicateLeaves) duplicateLeaves = new Map()
        let set = duplicateLeaves.get(other)
        if (!set) {
          set = new Set<string>()
          for (let j = 0; j < i; j++) {
            const prev = members[j]!
            if ((isCauses ? prev.from : prev.to) === other)
              for (let h = 0; h < prev.hidden.length; h++)
                set.add(prev.hidden[h]!)
          }
          duplicateLeaves.set(other, set)
        }
        for (let h = 0; h < edge.hidden.length; h++) set.add(edge.hidden[h]!)
        entry.hiddenCount = set.size
      }
    }
  }
}

const registerEffectsGroup = (
  map: Map<string, Map<number, number>>,
  anchor: string,
  sigId: number,
  gIdx: number,
) => {
  let inner = map.get(anchor)
  if (!inner) map.set(anchor, (inner = new Map()))
  inner.set(sigId, gIdx)
}

const unregisterEffectsGroup = (
  map: Map<string, Map<number, number>>,
  anchor: string,
  sigId: number,
) => {
  const inner = map.get(anchor)
  if (!inner) return
  inner.delete(sigId)
  if (inner.size === 0) map.delete(anchor)
}

const recomputeBlockMaxEnd = (
  groups: readonly CausalBusGroup[],
  blockMaxEnd: number[],
  fromBlock: number,
) => {
  const blockCount = Math.ceil(groups.length / BLOCK_SIZE)
  blockMaxEnd.length = blockCount
  for (let b = fromBlock; b < blockCount; b++) {
    const start = b << BLOCK_SHIFT
    const end = Math.min(groups.length, start + BLOCK_SIZE)
    let maxEnd = -1
    for (let i = start; i < end; i++) {
      const e = groups[i]!.end
      if (e > maxEnd) maxEnd = e
    }
    blockMaxEnd[b] = maxEnd
  }
}

const groupEdgeSubset = (
  sortedEdges: readonly CausalEdge[],
  fromRanks: Int32Array,
  toRanks: Int32Array,
  edgeSigIds: Int32Array,
  sigStrings: readonly string[],
  sigSourceKeys: readonly string[],
): {
  groups: CausalBusGroup[]
  effectsSigByGroup: Map<CausalBusGroup, number>
  fullOwnedGroups: Set<CausalBusGroup>
} => {
  const edgeCount = sortedEdges.length
  const inByKey = new Map<string, { rank: number; indices: number[] }>()
  const outByKey = new Map<string, { rank: number; indices: number[] }>()
  for (let i = 0; i < edgeCount; i++) {
    const edge = sortedEdges[i]!
    let inBucket = inByKey.get(edge.to)
    if (!inBucket)
      inByKey.set(edge.to, (inBucket = { rank: toRanks[i]!, indices: [] }))
    inBucket.indices.push(i)
    let outBucket = outByKey.get(edge.from)
    if (!outBucket)
      outByKey.set(
        edge.from,
        (outBucket = { rank: fromRanks[i]!, indices: [] }),
      )
    outBucket.indices.push(i)
  }

  interface Candidate {
    anchor: string
    anchorRank: number
    direction: 'causes' | 'effects'
    sigId: number
    signature: string
    indices: number[]
  }
  const ranked: Candidate[] = []
  const collectCandidates = (
    byAnchor: Map<string, { rank: number; indices: number[] }>,
    direction: 'causes' | 'effects',
  ) => {
    for (const [anchor, { rank: anchorRank, indices }] of byAnchor) {
      if (indices.length <= 1) continue
      const sig0 = edgeSigIds[indices[0]!]!
      let uniform = true
      for (let i = 1; i < indices.length; i++) {
        if (edgeSigIds[indices[i]!] !== sig0) {
          uniform = false
          break
        }
      }
      if (uniform) {
        ranked.push({
          anchor,
          anchorRank,
          direction,
          sigId: sig0,
          signature: sigStrings[sig0]!,
          indices,
        })
      } else {
        const bySig = new Map<number, number[]>()
        for (let i = 0; i < indices.length; i++) {
          const idx = indices[i]!
          const s = edgeSigIds[idx]!
          const bucket = bySig.get(s)
          if (bucket) bucket.push(idx)
          else bySig.set(s, [idx])
        }
        for (const [sigId, bucket] of bySig) {
          if (bucket.length > 1)
            ranked.push({
              anchor,
              anchorRank,
              direction,
              sigId,
              signature: sigStrings[sigId]!,
              indices: bucket,
            })
        }
      }
    }
  }
  collectCandidates(inByKey, 'causes')
  collectCandidates(outByKey, 'effects')

  ranked.sort(
    (a, b) =>
      b.indices.length - a.indices.length ||
      a.anchorRank - b.anchorRank ||
      compareKey(a.anchor, b.anchor) ||
      compareKey(a.direction, b.direction) ||
      compareKey(a.signature, b.signature),
  )

  const assigned = new Uint8Array(edgeCount)
  const groups: CausalBusGroup[] = []
  const effectsSigByGroup = new Map<CausalBusGroup, number>()
  const fullOwnedGroups = new Set<CausalBusGroup>()

  for (let c = 0; c < ranked.length; c++) {
    const cand = ranked[c]!
    const indices = cand.indices
    const memberIdxs: number[] = []
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i]!
      if (!assigned[idx]) memberIdxs.push(idx)
    }
    if (memberIdxs.length <= 1) continue

    const members = new Array<CausalEdge>(memberIdxs.length)
    let start = cand.anchorRank
    let end = start
    const firstEdge = sortedEdges[memberIdxs[0]!]!
    const hasHidden = firstEdge.hidden.length > 0
    const hiddenSet = hasHidden ? new Set<string>() : null

    for (let i = 0; i < memberIdxs.length; i++) {
      const idx = memberIdxs[i]!
      assigned[idx] = 1
      const edge = sortedEdges[idx]!
      members[i] = edge
      const fr = fromRanks[idx]!
      const tr = toRanks[idx]!
      if (fr < start) start = fr
      if (tr < start) start = tr
      if (fr > end) end = fr
      if (tr > end) end = tr
      if (hiddenSet) {
        const edgeHidden = edge.hidden
        for (let h = 0; h < edgeHidden.length; h++)
          hiddenSet.add(edgeHidden[h]!)
      }
    }

    const group: CausalBusGroup = {
      key: `bus:${cand.anchor.length}:${cand.anchor}:${cand.direction}:${cand.signature}`,
      anchor: cand.anchor,
      direction: cand.direction,
      edges: members,
      start,
      end,
      hidden: hasHidden,
      cyclic: firstEdge.cyclic,
      sourceKey: sigSourceKeys[cand.sigId]!,
      hiddenIds: hiddenSet ? [...hiddenSet].sort(compareKey) : EMPTY_STRINGS,
    }
    groups.push(group)
    if (cand.direction === 'effects') {
      effectsSigByGroup.set(group, cand.sigId)
      if (memberIdxs.length === indices.length) fullOwnedGroups.add(group)
    }
  }

  for (let i = 0; i < edgeCount; i++) {
    if (assigned[i]) continue
    const edge = sortedEdges[i]!
    const fr = fromRanks[i]!
    const tr = toRanks[i]!
    const start = fr < tr ? fr : tr
    const end = fr > tr ? fr : tr
    groups.push({
      key: `edge:${edge.key}`,
      anchor: edge.from,
      direction: 'edge',
      edges: [edge],
      start,
      end,
      hidden: edge.hidden.length > 0,
      cyclic: edge.cyclic,
      sourceKey: sigSourceKeys[edgeSigIds[i]!]!,
      hiddenIds: uniqueSortedHidden(edge.hidden),
    })
  }

  groups.sort(compareGroup)
  return { groups, effectsSigByGroup, fullOwnedGroups }
}

/**
 * Partition before routing. Largest shared-endpoint candidates claim unassigned
 * relationships deterministically; overlap belongs to exactly one group. A
 * residual group is still an exact star, never an arbitrary representative set.
 * Edge/candidate sorting is O(E log E). Grouping and adjacency construction
 * visit each relationship and its hidden IDs; each group's unique hidden-ID
 * union is sorted separately. Dense hidden provenance retains its input cost.
 */
export function groupCausalBuses(
  order: readonly string[],
  edges: readonly CausalEdge[],
  options: CausalBusOptions = {},
): CausalBusProjection {
  const n = order.length
  const ranks = new Map<string, number>()
  for (let i = 0; i < n; i++) ranks.set(order[i]!, i)
  if (ranks.size !== n)
    throw new Error('Causal bus order contains duplicate events')

  const incoming = new Map<string, CausalEdge[]>(),
    outgoing = new Map<string, CausalEdge[]>(),
    edgeByKey = new Map<string, CausalEdge>()

  let alreadySorted = true
  for (let i = 1; i < edges.length; i++) {
    if (edges[i - 1]!.key > edges[i]!.key) {
      alreadySorted = false
      break
    }
  }
  const sortedEdges = alreadySorted
    ? edges
    : [...edges].sort((a, b) => compareKey(a.key, b.key))
  const edgeCount = sortedEdges.length

  const fromRanks = new Int32Array(edgeCount)
  const toRanks = new Int32Array(edgeCount)
  const edgeSigIds = new Int32Array(edgeCount)

  const sigStrings: string[] = []
  const sigSourceKeys: string[] = []
  const sourcesMap = options.sources
  const pairCache = new Map<string, Map<string, SourcePairEntry>>()
  const defaultPair = !sourcesMap
    ? getOrCreatePairEntry(pairCache, sigStrings, sigSourceKeys, '', '')
    : null

  const firstIncomingIdx = new Int32Array(n).fill(-1)
  const firstOutgoingIdx = new Int32Array(n).fill(-1)
  const multiIncoming = new Map<number, number[]>()
  const multiOutgoing = new Map<number, number[]>()

  for (let i = 0; i < edgeCount; i++) {
    const edge = sortedEdges[i]!
    const fromRank = ranks.get(edge.from)
    const toRank = ranks.get(edge.to)
    if (fromRank === undefined || toRank === undefined)
      throw new Error(`Causal bus endpoint is not visible: ${edge.key}`)
    if (edgeByKey.has(edge.key))
      throw new Error(`Duplicate projected relationship: ${edge.key}`)
    if (edge.from === edge.to)
      throw new Error(
        `Self relationship must remain a diagnostic boundary: ${edge.key}`,
      )
    edgeByKey.set(edge.key, edge)
    append(incoming, edge.to, edge)
    append(outgoing, edge.from, edge)
    fromRanks[i] = fromRank
    toRanks[i] = toRank

    const pair = defaultPair
      ? defaultPair
      : getOrCreatePairEntry(
          pairCache,
          sigStrings,
          sigSourceKeys,
          sourcesMap!.get(edge.from) ?? '',
          sourcesMap!.get(edge.to) ?? '',
        )
    const flags = (edge.hidden.length > 0 ? 2 : 0) | (edge.cyclic ? 1 : 0)
    edgeSigIds[i] = pair.sigIds[flags]!

    const prevIn = firstIncomingIdx[toRank]!
    if (prevIn === -1) firstIncomingIdx[toRank] = i
    else {
      let bucket = multiIncoming.get(toRank)
      if (!bucket) multiIncoming.set(toRank, (bucket = [prevIn]))
      bucket.push(i)
    }
    const prevOut = firstOutgoingIdx[fromRank]!
    if (prevOut === -1) firstOutgoingIdx[fromRank] = i
    else {
      let bucket = multiOutgoing.get(fromRank)
      if (!bucket) multiOutgoing.set(fromRank, (bucket = [prevOut]))
      bucket.push(i)
    }
  }

  interface Candidate {
    anchor: string
    anchorRank: number
    direction: 'causes' | 'effects'
    sigId: number
    signature: string
    indices: number[]
  }
  const ranked: Candidate[] = []
  const collectCandidates = (
    multi: Map<number, number[]>,
    direction: 'causes' | 'effects',
  ) => {
    for (const [anchorRank, indices] of multi) {
      const sig0 = edgeSigIds[indices[0]!]!
      let uniform = true
      for (let i = 1; i < indices.length; i++) {
        if (edgeSigIds[indices[i]!] !== sig0) {
          uniform = false
          break
        }
      }
      const anchor = order[anchorRank]!
      if (uniform) {
        ranked.push({
          anchor,
          anchorRank,
          direction,
          sigId: sig0,
          signature: sigStrings[sig0]!,
          indices,
        })
      } else {
        const bySig = new Map<number, number[]>()
        for (let i = 0; i < indices.length; i++) {
          const idx = indices[i]!
          const s = edgeSigIds[idx]!
          const bucket = bySig.get(s)
          if (bucket) bucket.push(idx)
          else bySig.set(s, [idx])
        }
        for (const [sigId, bucket] of bySig) {
          if (bucket.length > 1)
            ranked.push({
              anchor,
              anchorRank,
              direction,
              sigId,
              signature: sigStrings[sigId]!,
              indices: bucket,
            })
        }
      }
    }
  }
  collectCandidates(multiIncoming, 'causes')
  collectCandidates(multiOutgoing, 'effects')

  ranked.sort(
    (a, b) =>
      b.indices.length - a.indices.length ||
      a.anchorRank - b.anchorRank ||
      compareKey(a.anchor, b.anchor) ||
      compareKey(a.direction, b.direction) ||
      compareKey(a.signature, b.signature),
  )

  const assigned = new Uint8Array(edgeCount)
  const groups: CausalBusGroup[] = []
  const effectsSigByGroup = new Map<CausalBusGroup, number>()
  const fullOwnedGroups = new Set<CausalBusGroup>()

  for (let c = 0; c < ranked.length; c++) {
    const cand = ranked[c]!
    const indices = cand.indices
    const memberIdxs: number[] = []
    for (let i = 0; i < indices.length; i++) {
      const idx = indices[i]!
      if (!assigned[idx]) memberIdxs.push(idx)
    }
    if (memberIdxs.length <= 1) continue

    const members = new Array<CausalEdge>(memberIdxs.length)
    let start = cand.anchorRank
    let end = start
    const firstEdge = sortedEdges[memberIdxs[0]!]!
    const hasHidden = firstEdge.hidden.length > 0
    const hiddenSet = hasHidden ? new Set<string>() : null

    for (let i = 0; i < memberIdxs.length; i++) {
      const idx = memberIdxs[i]!
      assigned[idx] = 1
      const edge = sortedEdges[idx]!
      members[i] = edge
      const fr = fromRanks[idx]!
      const tr = toRanks[idx]!
      if (fr < start) start = fr
      if (tr < start) start = tr
      if (fr > end) end = fr
      if (tr > end) end = tr
      if (hiddenSet) {
        const edgeHidden = edge.hidden
        for (let h = 0; h < edgeHidden.length; h++)
          hiddenSet.add(edgeHidden[h]!)
      }
    }

    const group: CausalBusGroup = {
      key: `bus:${cand.anchor.length}:${cand.anchor}:${cand.direction}:${cand.signature}`,
      anchor: cand.anchor,
      direction: cand.direction,
      edges: members,
      start,
      end,
      hidden: hasHidden,
      cyclic: firstEdge.cyclic,
      sourceKey: sigSourceKeys[cand.sigId]!,
      hiddenIds: hiddenSet ? [...hiddenSet].sort(compareKey) : EMPTY_STRINGS,
    }
    groups.push(group)
    if (cand.direction === 'effects') {
      effectsSigByGroup.set(group, cand.sigId)
      if (memberIdxs.length === indices.length) fullOwnedGroups.add(group)
    }
  }

  for (let i = 0; i < edgeCount; i++) {
    if (assigned[i]) continue
    const edge = sortedEdges[i]!
    const fr = fromRanks[i]!
    const tr = toRanks[i]!
    const start = fr < tr ? fr : tr
    const end = fr > tr ? fr : tr
    groups.push({
      key: `edge:${edge.key}`,
      anchor: edge.from,
      direction: 'edge',
      edges: [edge],
      start,
      end,
      hidden: edge.hidden.length > 0,
      cyclic: edge.cyclic,
      sourceKey: sigSourceKeys[edgeSigIds[i]!]!,
      hiddenIds: uniqueSortedHidden(edge.hidden),
    })
  }

  groups.sort(compareGroup)

  const incidents = new Map<string, IncidentGroup[]>()
  const effectsGroupByAnchorSig = new Map<string, Map<number, number>>()
  const fullOwnership = new Set<number>()
  const leafStamp = new Int32Array(n).fill(-1)
  for (let g = 0; g < groups.length; g++) {
    const group = groups[g]!
    addGroupIncidents(incidents, group, g, ranks, leafStamp)
    if (group.direction === 'effects') {
      const sigId = effectsSigByGroup.get(group)!
      registerEffectsGroup(effectsGroupByAnchorSig, group.anchor, sigId, g)
      if (fullOwnedGroups.has(group)) fullOwnership.add(g)
    }
  }

  const blockMaxEnd: number[] = []
  recomputeBlockMaxEnd(groups, blockMaxEnd, 0)

  const projection: CausalBusProjection = {
    ranks,
    groups,
    incoming,
    outgoing,
    edgeByKey,
    incidents,
    boundaries: options.boundaries ?? new Map(),
    relationCount: edges.length,
  }
  busProjectionStates.set(projection, {
    identity: {},
    pairCache,
    sigStrings,
    sigSourceKeys,
    effectsGroupByAnchorSig,
    fullOwnership,
    blockMaxEnd,
    orderLen: n,
  })
  return projection
}

const mergeEdgesSorted = (
  existing: readonly CausalEdge[],
  added: readonly CausalEdge[],
  mutate: boolean,
): CausalEdge[] => {
  if (added.length === 0)
    return mutate ? (existing as CausalEdge[]) : existing.slice()
  const target = mutate ? (existing as CausalEdge[]) : existing.slice()
  if (target.length === 0 || target[target.length - 1]!.key < added[0]!.key) {
    for (let i = 0; i < added.length; i++) target.push(added[i]!)
    return target
  }
  for (let i = 0; i < added.length; i++) {
    const edge = added[i]!
    let lo = 0
    let hi = target.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (target[mid]!.key < edge.key) lo = mid + 1
      else hi = mid
    }
    target.splice(lo, 0, edge)
  }
  return target
}

const firstGroupWithStartAtLeast = (
  groups: readonly CausalBusGroup[],
  startRank: number,
  hiLimit = groups.length,
): number => {
  let lo = 0
  let hi = hiLimit
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (groups[mid]!.start < startRank) lo = mid + 1
    else hi = mid
  }
  return lo
}

const stripIncidentsFrom = (
  incidents: Map<string, IncidentGroup[]>,
  event: string,
  minIndex: number,
) => {
  const list = incidents.get(event)
  if (!list) return
  let write = 0
  for (let i = 0; i < list.length; i++) {
    const item = list[i]!
    if (item.index < minIndex) list[write++] = item
  }
  if (write === 0) incidents.delete(event)
  else list.length = write
}

/**
 * Incrementally extend a bus projection for tail appends or near-tail sink
 * insertions while preserving exact equivalence to `groupCausalBuses`. Returns
 * `null` without mutating `previous` when regrouping or wide shifts require a
 * full rebuild.
 */
export function appendCausalBusProjection(
  previous: CausalBusProjection,
  order: readonly string[],
  addedKeys: readonly string[],
  addedEdges: readonly CausalEdge[],
  options: CausalBusOptions = {},
  mutate = false,
  insertedFinalRanks?: readonly number[],
): CausalBusProjection | null {
  const prevState = busProjectionStates.get(previous)
  if (!prevState) return null
  const oldLen = prevState.orderLen
  const newLen = order.length
  if (newLen !== oldLen + addedKeys.length) return null

  const hasShift =
    insertedFinalRanks !== undefined &&
    insertedFinalRanks.length > 0 &&
    insertedFinalRanks[0]! < oldLen
  let minInsertedRank = oldLen
  if (hasShift) {
    if (insertedFinalRanks!.length !== addedKeys.length) return null
    for (let i = 1; i < insertedFinalRanks!.length; i++) {
      if (insertedFinalRanks![i]! <= insertedFinalRanks![i - 1]!) return null
    }
    minInsertedRank = insertedFinalRanks![0]!
    if (oldLen - minInsertedRank > TAIL_PATCH_WINDOW) return null
  }

  const addedKeySet = new Set<string>()
  const tailRankMap = new Map<string, number>()
  if (hasShift) {
    for (let i = 0; i < addedKeys.length; i++) {
      const key = addedKeys[i]!
      if (previous.ranks.has(key) || addedKeySet.has(key)) return null
      addedKeySet.add(key)
    }
    for (let i = minInsertedRank; i < newLen; i++) {
      tailRankMap.set(order[i]!, i)
    }
    for (let i = 0; i < addedKeys.length; i++) {
      if (!tailRankMap.has(addedKeys[i]!)) return null
    }
  } else {
    for (let i = 0; i < addedKeys.length; i++) {
      const key = addedKeys[i]!
      if (
        previous.ranks.has(key) ||
        addedKeySet.has(key) ||
        order[oldLen + i] !== key
      )
        return null
      addedKeySet.add(key)
      tailRankMap.set(key, oldLen + i)
    }
  }

  const rankOf = (key: string): number | undefined =>
    tailRankMap.get(key) ?? previous.ranks.get(key)

  const shiftOldRank = (oldRank: number): number => {
    if (!hasShift || oldRank < minInsertedRank) return oldRank
    let shift = 0
    for (let i = 0; i < insertedFinalRanks!.length; i++) {
      if (insertedFinalRanks![i]! <= oldRank + i) shift++
      else break
    }
    return oldRank + shift
  }

  const oldGroupCount = previous.groups.length
  const shiftStart = hasShift
    ? firstGroupWithStartAtLeast(previous.groups, minInsertedRank)
    : oldGroupCount
  if (oldGroupCount - shiftStart > TAIL_PATCH_WINDOW) return null

  const straddlerSet = new Set<number>()
  const straddlerIndices: number[] = []
  if (hasShift && shiftStart > 0) {
    const maxBlock = (shiftStart - 1) >> BLOCK_SHIFT
    for (let b = 0; b <= maxBlock; b++) {
      if (prevState.blockMaxEnd[b]! < minInsertedRank) continue
      const bStart = b << BLOCK_SHIFT
      const bEnd = Math.min(shiftStart, bStart + BLOCK_SIZE)
      for (let g = bStart; g < bEnd; g++) {
        if (previous.groups[g]!.end >= minInsertedRank) {
          straddlerSet.add(g)
          straddlerIndices.push(g)
          if (straddlerIndices.length > TAIL_PATCH_WINDOW) return null
        }
      }
    }
  }

  let alreadySorted = true
  for (let i = 1; i < addedEdges.length; i++) {
    if (addedEdges[i - 1]!.key > addedEdges[i]!.key) {
      alreadySorted = false
      break
    }
  }
  const sortedAddedEdges = alreadySorted
    ? addedEdges
    : [...addedEdges].sort((a, b) => compareKey(a.key, b.key))

  const sourcesMap = options.sources
  const { pairCache, sigStrings, sigSourceKeys } = prevState
  const seenEdgeKeys = new Set<string>()
  const addedEdgeSigs = new Int32Array(sortedAddedEdges.length)
  const newInCount = new Map<string, Map<number, number>>()
  const oldFromBuckets = new Map<string, Map<number, CausalEdge[]>>()
  const unclaimed: CausalEdge[] = []
  const unclaimedSigs: number[] = []

  for (let i = 0; i < sortedAddedEdges.length; i++) {
    const edge = sortedAddedEdges[i]!
    const fr = rankOf(edge.from)
    const tr = rankOf(edge.to)
    if (
      fr === undefined ||
      tr === undefined ||
      edge.from === edge.to ||
      previous.edgeByKey.has(edge.key) ||
      seenEdgeKeys.has(edge.key) ||
      !addedKeySet.has(edge.to)
    )
      return null
    seenEdgeKeys.add(edge.key)
    const sigId = edgeSigIdOf(
      edge,
      sourcesMap,
      pairCache,
      sigStrings,
      sigSourceKeys,
    )
    addedEdgeSigs[i] = sigId

    let toCounts = newInCount.get(edge.to)
    if (!toCounts) newInCount.set(edge.to, (toCounts = new Map()))
    toCounts.set(sigId, (toCounts.get(sigId) ?? 0) + 1)

    if (!addedKeySet.has(edge.from)) {
      let bySig = oldFromBuckets.get(edge.from)
      if (!bySig) oldFromBuckets.set(edge.from, (bySig = new Map()))
      let bucket = bySig.get(sigId)
      if (!bucket) bySig.set(sigId, (bucket = []))
      bucket.push(edge)
    } else {
      unclaimed.push(edge)
      unclaimedSigs.push(sigId)
    }
  }

  const extensions = new Map<number, CausalEdge[]>()
  for (const [u, bySig] of oldFromBuckets) {
    const uRank = rankOf(u)!
    const oldOut = previous.outgoing.get(u)
    const anchorGroups = prevState.effectsGroupByAnchorSig.get(u)
    for (const [sigId, bucket] of bySig) {
      const gIdx = anchorGroups?.get(sigId)
      if (gIdx !== undefined) {
        if (gIdx >= shiftStart || !prevState.fullOwnership.has(gIdx))
          return null
        const group = previous.groups[gIdx]!
        const nextSize = group.edges.length + bucket.length
        for (let i = 0; i < bucket.length; i++) {
          const edge = bucket[i]!
          const vIn = newInCount.get(edge.to)!.get(sigId)!
          if (nextSize < vIn) return null
          if (nextSize === vIn) {
            const vRank = rankOf(edge.to)!
            if (uRank >= vRank) return null
          }
        }
        extensions.set(gIdx, bucket)
      } else {
        if (oldOut && oldOut.length > 0) {
          if (oldOut.length > 16) return null
          for (let i = 0; i < oldOut.length; i++) {
            const oldSig = edgeSigIdOf(
              oldOut[i]!,
              sourcesMap,
              pairCache,
              sigStrings,
              sigSourceKeys,
            )
            if (oldSig === sigId) return null
          }
        }
        for (let i = 0; i < bucket.length; i++) {
          unclaimed.push(bucket[i]!)
          unclaimedSigs.push(sigId)
        }
      }
    }
  }

  let newGroups: CausalBusGroup[] = []
  let newEffectsSigByGroup = new Map<CausalBusGroup, number>()
  let newFullOwnedGroups = new Set<CausalBusGroup>()
  if (unclaimed.length > 0) {
    let unclaimedSorted = true
    for (let i = 1; i < unclaimed.length; i++) {
      if (unclaimed[i - 1]!.key > unclaimed[i]!.key) {
        unclaimedSorted = false
        break
      }
    }
    let uEdges: CausalEdge[]
    let uSigs: Int32Array
    if (unclaimedSorted) {
      uEdges = unclaimed
      uSigs = Int32Array.from(unclaimedSigs)
    } else {
      const orderIdx = Array.from({ length: unclaimed.length }, (_, i) => i)
      orderIdx.sort((a, b) => compareKey(unclaimed[a]!.key, unclaimed[b]!.key))
      uEdges = new Array<CausalEdge>(unclaimed.length)
      uSigs = new Int32Array(unclaimed.length)
      for (let i = 0; i < orderIdx.length; i++) {
        const src = orderIdx[i]!
        uEdges[i] = unclaimed[src]!
        uSigs[i] = unclaimedSigs[src]!
      }
    }
    const uFrom = new Int32Array(uEdges.length)
    const uTo = new Int32Array(uEdges.length)
    for (let i = 0; i < uEdges.length; i++) {
      uFrom[i] = rankOf(uEdges[i]!.from)!
      uTo[i] = rankOf(uEdges[i]!.to)!
    }
    const grouped = groupEdgeSubset(
      uEdges,
      uFrom,
      uTo,
      uSigs,
      sigStrings,
      sigSourceKeys,
    )
    newGroups = grouped.groups
    newEffectsSigByGroup = grouped.effectsSigByGroup
    newFullOwnedGroups = grouped.fullOwnedGroups
  }

  const preTailModifiedMap = new Map<
    number,
    {
      oldEnd: number
      newEnd: number
      newLen: number
      addedEdges: readonly CausalEdge[]
    }
  >()
  for (let i = 0; i < straddlerIndices.length; i++) {
    const gIdx = straddlerIndices[i]!
    const g = previous.groups[gIdx]!
    preTailModifiedMap.set(gIdx, {
      oldEnd: g.end,
      newEnd: shiftOldRank(g.end),
      newLen: g.edges.length,
      addedEdges: EMPTY_EDGES,
    })
  }
  for (const [gIdx, added] of extensions) {
    const g = previous.groups[gIdx]!
    const prevMod = preTailModifiedMap.get(gIdx)
    let newEnd = prevMod ? prevMod.newEnd : shiftOldRank(g.end)
    for (let i = 0; i < added.length; i++) {
      const tr = rankOf(added[i]!.to)!
      if (tr < g.start) return null
      if (tr > newEnd) newEnd = tr
    }
    preTailModifiedMap.set(gIdx, {
      oldEnd: g.end,
      newEnd,
      newLen: g.edges.length + added.length,
      addedEdges: added,
    })
  }

  const comparePreTailIdx = (aIdx: number, bIdx: number): number => {
    const ga = previous.groups[aIdx]!
    const gb = previous.groups[bIdx]!
    const ma = preTailModifiedMap.get(aIdx)
    const mb = preTailModifiedMap.get(bIdx)
    const lenA = ma ? ma.newLen : ga.edges.length
    const lenB = mb ? mb.newLen : gb.edges.length
    const endA = ma ? ma.newEnd : ga.end
    const endB = mb ? mb.newEnd : gb.end
    return (
      ga.start - gb.start ||
      lenB - lenA ||
      endA - endB ||
      compareKey(ga.key, gb.key)
    )
  }

  for (const gIdx of preTailModifiedMap.keys()) {
    if (gIdx > 0 && comparePreTailIdx(gIdx - 1, gIdx) >= 0) return null
    if (gIdx + 1 < shiftStart && comparePreTailIdx(gIdx, gIdx + 1) >= 0)
      return null
  }

  let tailStart = shiftStart
  if (newGroups.length > 0 && shiftStart > 0) {
    const firstNew = newGroups[0]!
    let lo = 0
    let hi = shiftStart
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      const gm = previous.groups[mid]!
      const mm = preTailModifiedMap.get(mid)
      const cmp =
        gm.start - firstNew.start ||
        firstNew.edges.length - (mm ? mm.newLen : gm.edges.length) ||
        (mm ? mm.newEnd : gm.end) - firstNew.end ||
        compareKey(gm.key, firstNew.key)
      if (cmp < 0) lo = mid + 1
      else hi = mid
    }
    if (lo < tailStart) tailStart = lo
  }
  if (oldGroupCount - tailStart > TAIL_PATCH_WINDOW) return null
  for (const gIdx of preTailModifiedMap.keys()) {
    if (gIdx >= tailStart) return null
  }

  // Validation complete — safe to commit.
  const ranks = mutate
    ? (previous.ranks as Map<string, number>)
    : new Map(previous.ranks)
  for (const [key, rank] of tailRankMap) ranks.set(key, rank)

  const incoming = mutate
    ? (previous.incoming as Map<string, CausalEdge[]>)
    : new Map(
        Array.from(previous.incoming, ([k, v]) => [k, v.slice()] as const),
      )
  const outgoing = mutate
    ? (previous.outgoing as Map<string, CausalEdge[]>)
    : new Map(
        Array.from(previous.outgoing, ([k, v]) => [k, v.slice()] as const),
      )
  const edgeByKey = mutate
    ? (previous.edgeByKey as Map<string, CausalEdge>)
    : new Map(previous.edgeByKey)
  for (let i = 0; i < sortedAddedEdges.length; i++) {
    const edge = sortedAddedEdges[i]!
    edgeByKey.set(edge.key, edge)
    append(incoming, edge.to, edge)
    append(outgoing, edge.from, edge)
  }

  const groups = mutate
    ? (previous.groups as CausalBusGroup[])
    : previous.groups.slice()
  const incidents = mutate
    ? (previous.incidents as Map<string, IncidentGroup[]>)
    : new Map(
        Array.from(
          previous.incidents,
          ([k, v]) => [k, v.map((item) => ({ ...item }))] as const,
        ),
      )
  const effectsGroupByAnchorSig = mutate
    ? prevState.effectsGroupByAnchorSig
    : new Map(
        Array.from(
          prevState.effectsGroupByAnchorSig,
          ([k, inner]) => [k, new Map(inner)] as const,
        ),
      )
  const fullOwnership = mutate
    ? prevState.fullOwnership
    : new Set(prevState.fullOwnership)
  const blockMaxEnd = mutate
    ? prevState.blockMaxEnd
    : prevState.blockMaxEnd.slice()

  // Strip incidents and effects metadata for rewound tail groups.
  const tailOldGroups: CausalBusGroup[] = []
  const tailOldEffectsMeta = new Map<
    CausalBusGroup,
    { sigId: number; fullOwned: boolean }
  >()
  for (let g = tailStart; g < oldGroupCount; g++) {
    const group = groups[g]!
    stripIncidentsFrom(incidents, group.anchor, tailStart)
    for (let i = 0; i < group.edges.length; i++) {
      const edge = group.edges[i]!
      stripIncidentsFrom(incidents, edge.from, tailStart)
      stripIncidentsFrom(incidents, edge.to, tailStart)
    }
    if (group.direction === 'effects') {
      const sigId = edgeSigIdOf(
        group.edges[0]!,
        sourcesMap,
        pairCache,
        sigStrings,
        sigSourceKeys,
      )
      unregisterEffectsGroup(effectsGroupByAnchorSig, group.anchor, sigId)
      const fullOwned = fullOwnership.delete(g)
      tailOldEffectsMeta.set(group, { sigId, fullOwned })
    }
    if (hasShift) {
      let start = Infinity
      let end = -1
      for (let i = 0; i < group.edges.length; i++) {
        const edge = group.edges[i]!
        const fr = ranks.get(edge.from)!
        const tr = ranks.get(edge.to)!
        if (fr < start) start = fr
        if (tr < start) start = tr
        if (fr > end) end = fr
        if (tr > end) end = tr
      }
      if (mutate) {
        group.start = start
        group.end = end
        tailOldGroups.push(group)
      } else {
        const cloned = { ...group, start, end }
        const meta = tailOldEffectsMeta.get(group)
        if (meta) {
          tailOldEffectsMeta.delete(group)
          tailOldEffectsMeta.set(cloned, meta)
        }
        tailOldGroups.push(cloned)
      }
    } else {
      tailOldGroups.push(group)
    }
  }
  groups.length = tailStart

  const modifiedPreTail: ModifiedPreTailGroup[] = []
  const modifiedIndices = [...preTailModifiedMap.keys()].sort((a, b) => a - b)
  for (let i = 0; i < modifiedIndices.length; i++) {
    const gIdx = modifiedIndices[i]!
    const mod = preTailModifiedMap.get(gIdx)!
    const prevGroup = groups[gIdx]!
    const nextEdges =
      mod.addedEdges.length > 0
        ? mergeEdgesSorted(prevGroup.edges, mod.addedEdges, mutate)
        : prevGroup.edges
    let nextHiddenIds = prevGroup.hiddenIds
    if (prevGroup.hidden && mod.addedEdges.length > 0) {
      const hiddenSet = new Set<string>(prevGroup.hiddenIds)
      for (let j = 0; j < mod.addedEdges.length; j++) {
        const edgeHidden = mod.addedEdges[j]!.hidden
        for (let h = 0; h < edgeHidden.length; h++)
          hiddenSet.add(edgeHidden[h]!)
      }
      nextHiddenIds = [...hiddenSet].sort(compareKey)
    }
    if (mutate) {
      prevGroup.edges = nextEdges
      prevGroup.end = mod.newEnd
      prevGroup.hiddenIds = nextHiddenIds
    } else {
      groups[gIdx] = {
        ...prevGroup,
        edges: nextEdges,
        end: mod.newEnd,
        hiddenIds: nextHiddenIds,
      }
    }
    const bIdx = gIdx >> BLOCK_SHIFT
    if (mod.newEnd > (blockMaxEnd[bIdx] ?? -1)) blockMaxEnd[bIdx] = mod.newEnd

    if (mod.addedEdges.length > 0) {
      const anchorList = incidents.get(prevGroup.anchor)!
      for (let j = 0; j < anchorList.length; j++) {
        const entry = anchorList[j]!
        if (entry.index === gIdx) {
          entry.count = nextEdges.length
          entry.hiddenCount = nextHiddenIds.length
          break
        }
      }
      for (let j = 0; j < mod.addedEdges.length; j++) {
        const edge = mod.addedEdges[j]!
        append(incidents, edge.to, {
          index: gIdx,
          incoming: true,
          outgoing: false,
          count: 1,
          hiddenCount: prevGroup.hidden ? uniqueHiddenCount(edge.hidden) : 0,
        })
      }
    }
    modifiedPreTail.push({
      gIdx,
      oldEnd: mod.oldEnd,
      newEnd: mod.newEnd,
      addedEdges: mod.addedEdges,
    })
  }

  // Merge sorted tailOldGroups and newGroups.
  let oi = 0
  let ni = 0
  while (oi < tailOldGroups.length && ni < newGroups.length) {
    if (compareGroup(tailOldGroups[oi]!, newGroups[ni]!) <= 0)
      groups.push(tailOldGroups[oi++]!)
    else groups.push(newGroups[ni++]!)
  }
  while (oi < tailOldGroups.length) groups.push(tailOldGroups[oi++]!)
  while (ni < newGroups.length) groups.push(newGroups[ni++]!)

  for (let g = tailStart; g < groups.length; g++) {
    const group = groups[g]!
    addGroupIncidents(incidents, group, g, ranks, null)
    if (group.direction === 'effects') {
      const oldMeta = tailOldEffectsMeta.get(group)
      if (oldMeta) {
        registerEffectsGroup(
          effectsGroupByAnchorSig,
          group.anchor,
          oldMeta.sigId,
          g,
        )
        if (oldMeta.fullOwned) fullOwnership.add(g)
      } else {
        const sigId = newEffectsSigByGroup.get(group)!
        registerEffectsGroup(effectsGroupByAnchorSig, group.anchor, sigId, g)
        if (newFullOwnedGroups.has(group)) fullOwnership.add(g)
      }
    }
  }

  recomputeBlockMaxEnd(groups, blockMaxEnd, tailStart >> BLOCK_SHIFT)

  const nextIdentity = {}
  const result: CausalBusProjection = {
    ranks,
    groups,
    incoming,
    outgoing,
    edgeByKey,
    incidents,
    boundaries: options.boundaries ?? previous.boundaries,
    relationCount: previous.relationCount + sortedAddedEdges.length,
  }
  busProjectionStates.set(result, {
    identity: nextIdentity,
    pairCache,
    sigStrings,
    sigSourceKeys,
    effectsGroupByAnchorSig,
    fullOwnership,
    blockMaxEnd,
    orderLen: newLen,
  })
  busProjectionDeltas.set(result, {
    previousIdentity: prevState.identity,
    oldGroupCount,
    tailStart,
    modifiedPreTail,
  })
  return result
}

const rebuildEventEntries = (
  event: string,
  entries: readonly IncidentGroup[] | undefined,
  routes: readonly CausalBusRoute[],
  routesByEvent: Map<string, readonly CausalBusRoute[]>,
  branchesByEvent: Map<string, readonly CausalBusBranch[]>,
  portals: Map<string, CausalBusPortal>,
) => {
  if (!entries || entries.length === 0) {
    routesByEvent.delete(event)
    branchesByEvent.delete(event)
    portals.delete(event)
    return
  }
  const eventRoutes = new Array<CausalBusRoute>(entries.length)
  let eventBranches: CausalBusBranch[] | null = null
  let portal: CausalBusPortal | null = null
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!
    const route = routes[entry.index]!
    eventRoutes[i] = route
    if (route.lane !== null) {
      if (!eventBranches) eventBranches = []
      eventBranches.push({
        route,
        incoming: entry.incoming,
        outgoing: entry.outgoing,
        count: entry.count,
        hiddenCount: entry.hiddenCount,
      })
    } else {
      if (!portal) portal = { incoming: 0, outgoing: 0, routes: 0 }
      if (entry.incoming) portal.incoming += entry.count
      if (entry.outgoing) portal.outgoing += entry.count
      portal.routes++
    }
  }
  routesByEvent.set(event, eventRoutes)
  if (eventBranches) branchesByEvent.set(event, eventBranches)
  else branchesByEvent.delete(event)
  if (portal) portals.set(event, portal)
  else portals.delete(event)
}

const buildOmittedIndex = (
  omitted: readonly CausalBusRoute[],
  byEnd: readonly CausalBusRoute[],
): OmittedIndex => {
  const omittedCount = omitted.length
  const starts = new Array<number>(omittedCount)
  const endValues = new Array<number>(omittedCount)
  const startRelations = new Array<number>(omittedCount + 1)
  const endRelations = new Array<number>(omittedCount + 1)
  startRelations[0] = 0
  endRelations[0] = 0
  let startSum = 0
  let endSum = 0
  for (let i = 0; i < omittedCount; i++) {
    const sRoute = omitted[i]!
    const eRoute = byEnd[i]!
    starts[i] = sRoute.start
    endValues[i] = eRoute.end
    startSum += sRoute.edges.length
    endSum += eRoute.edges.length
    startRelations[i + 1] = startSum
    endRelations[i + 1] = endSum
  }
  return {
    starts,
    ends: endValues,
    startRelations,
    endRelations,
  }
}

/**
 * Admit whole route groups to a fixed readable track budget, never per-edge
 * lanes. Selection and pixel widths are deliberately absent. Admission is O(R *
 * budget), incident indexes O(E), and the omitted-group prefix index O(R log
 * R). Every relation remains represented; a star has one trunk and W member
 * branches in a W-row window.
 */
export function layoutCausalBuses(
  projection: CausalBusProjection,
  trackBudget = 4,
): CausalBusLayout {
  if (!Number.isFinite(trackBudget) || trackBudget < 0)
    throw new Error(
      'Causal bus track budget must be a finite nonnegative number',
    )
  trackBudget = Math.floor(trackBudget)
  const ends = new Float64Array(trackBudget).fill(-Infinity)
  const groupList = projection.groups
  const routes = new Array<CausalBusRoute>(groupList.length)
  const tracks: CausalBusRoute[][] = Array.from(
    { length: trackBudget },
    () => [],
  )
  const checkpoints: Float64Array[] = []
  const omitted: CausalBusRoute[] = []
  let laneCount = 0,
    omittedRouteCount = 0,
    omittedRelationCount = 0
  for (let i = 0; i < groupList.length; i++) {
    if ((i & (BLOCK_SIZE - 1)) === 0) checkpoints.push(ends.slice())
    const group = groupList[i]!
    // Endpoints occupy their event row too. Reusing a touching route's track
    // would merge its incoming and outgoing taps into one apparent bus.
    let lane: number | null = null
    for (let l = 0; l < trackBudget; l++) {
      if (ends[l]! < group.start) {
        lane = l
        break
      }
    }
    const route: CausalBusRoute = { ...group, lane }
    routes[i] = route
    if (lane === null) {
      omittedRouteCount++
      omittedRelationCount += group.edges.length
      omitted.push(route)
    } else {
      ends[lane] = group.end
      if (lane + 1 > laneCount) laneCount = lane + 1
      tracks[lane]!.push(route)
    }
  }
  const routesByEvent = new Map<string, CausalBusRoute[]>(),
    branchesByEvent = new Map<string, CausalBusBranch[]>(),
    portals = new Map<string, CausalBusPortal>()
  for (const [event, entries] of projection.incidents) {
    rebuildEventEntries(
      event,
      entries,
      routes,
      routesByEvent,
      branchesByEvent,
      portals,
    )
  }
  const omittedByEnd = omitted.slice().sort(compareByEnd)
  const omittedIndex = buildOmittedIndex(omitted, omittedByEnd)
  const layout: CausalBusLayout = {
    ranks: projection.ranks,
    routes,
    laneCount,
    trackBudget,
    incoming: projection.incoming,
    outgoing: projection.outgoing,
    edgeByKey: projection.edgeByKey,
    routesByEvent,
    branchesByEvent,
    portals,
    boundaries: projection.boundaries,
    omittedRouteCount,
    omittedRelationCount,
    relationCount: projection.relationCount,
    tree: null,
    omittedIndex,
  }
  const projState = busProjectionStates.get(projection)
  if (projState) {
    busLayoutStates.set(layout, {
      projectionIdentity: projState.identity,
      trackBudget,
      tracks,
      tailEnds: ends,
      checkpoints,
      omitted,
      omittedByEnd,
    })
  }
  return layout
}

const insertSortedByEnd = (
  arr: CausalBusRoute[],
  route: CausalBusRoute,
): number => {
  if (arr.length === 0 || compareByEnd(arr[arr.length - 1]!, route) <= 0) {
    arr.push(route)
    return arr.length - 1
  }
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (compareByEnd(arr[mid]!, route) <= 0) lo = mid + 1
    else hi = mid
  }
  arr.splice(lo, 0, route)
  return lo
}

const findRouteByEnd = (
  arr: readonly CausalBusRoute[],
  end: number,
  key: string,
): number => {
  let lo = 0
  let hi = arr.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    const r = arr[mid]!
    const cmp = r.end - end || compareKey(r.key, key)
    if (cmp < 0) lo = mid + 1
    else hi = mid
  }
  return lo < arr.length && arr[lo]!.key === key ? lo : -1
}

/**
 * Incrementally advance a bus layout from an `appendCausalBusProjection` delta.
 * Returns `null` without mutating `previous` when the delta cannot be replayed
 * within the tail window.
 */
export function appendCausalBusLayout(
  previous: CausalBusLayout,
  projection: CausalBusProjection,
  trackBudget = 4,
  mutate = false,
): CausalBusLayout | null {
  if (!Number.isFinite(trackBudget) || trackBudget < 0) return null
  trackBudget = Math.floor(trackBudget)
  const prevLayoutState = busLayoutStates.get(previous)
  const projState = busProjectionStates.get(projection)
  const delta = busProjectionDeltas.get(projection)
  if (
    !prevLayoutState ||
    !projState ||
    !delta ||
    delta.previousIdentity !== prevLayoutState.projectionIdentity ||
    prevLayoutState.trackBudget !== trackBudget
  )
    return null

  const oldGroupCount = delta.oldGroupCount
  const groups = projection.groups
  let replayStart = delta.tailStart

  for (let i = 0; i < delta.modifiedPreTail.length; i++) {
    const mod = delta.modifiedPreTail[i]!
    const route = previous.routes[mod.gIdx]!
    if (route.lane !== null && mod.newEnd !== mod.oldEnd) {
      const firstAfter = firstGroupWithStartAtLeast(
        groups,
        mod.oldEnd + 1,
        delta.tailStart,
      )
      if (firstAfter < replayStart) replayStart = firstAfter
    }
  }
  if (oldGroupCount - replayStart > TAIL_PATCH_WINDOW) return null

  // Validation complete — safe to commit.
  const routes = mutate
    ? (previous.routes as CausalBusRoute[])
    : previous.routes.slice()
  const tracks = mutate
    ? prevLayoutState.tracks
    : prevLayoutState.tracks.map((track) => track.slice())
  const checkpoints = mutate
    ? prevLayoutState.checkpoints
    : prevLayoutState.checkpoints.map((cp) => cp.slice())
  const omitted = mutate
    ? prevLayoutState.omitted
    : prevLayoutState.omitted.slice()
  const omittedByEnd = mutate
    ? prevLayoutState.omittedByEnd
    : prevLayoutState.omittedByEnd.slice()
  const starts = mutate
    ? (previous.omittedIndex.starts as number[])
    : previous.omittedIndex.starts.slice()
  const endValues = mutate
    ? (previous.omittedIndex.ends as number[])
    : previous.omittedIndex.ends.slice()
  const startRelations = mutate
    ? (previous.omittedIndex.startRelations as number[])
    : previous.omittedIndex.startRelations.slice()
  const endRelations = mutate
    ? (previous.omittedIndex.endRelations as number[])
    : previous.omittedIndex.endRelations.slice()

  const routesByEvent: Map<string, readonly CausalBusRoute[]> = mutate
    ? (previous.routesByEvent as Map<string, readonly CausalBusRoute[]>)
    : new Map(previous.routesByEvent)
  const branchesByEvent: Map<string, readonly CausalBusBranch[]> = mutate
    ? (previous.branchesByEvent as Map<string, readonly CausalBusBranch[]>)
    : new Map(previous.branchesByEvent)
  const portals: Map<string, CausalBusPortal> = mutate
    ? (previous.portals as Map<string, CausalBusPortal>)
    : new Map(previous.portals)

  let omittedRouteCount = previous.omittedRouteCount
  let omittedRelationCount = previous.omittedRelationCount
  const dirtyEvents = new Set<string>()
  const addGroupEndpoints = (group: CausalBusGroup) => {
    dirtyEvents.add(group.anchor)
    for (let j = 0; j < group.edges.length; j++) {
      const edge = group.edges[j]!
      dirtyEvents.add(edge.from)
      dirtyEvents.add(edge.to)
    }
  }

  // Rewind tail routes [replayStart .. oldGroupCount - 1].
  const rewoundOmitted = new Set<CausalBusRoute>()
  let minStartDirty = omitted.length
  let minEndDirty = omittedByEnd.length
  for (let i = oldGroupCount - 1; i >= replayStart; i--) {
    const oldRoute = routes[i]!
    addGroupEndpoints(oldRoute)
    if (oldRoute.lane !== null) {
      tracks[oldRoute.lane]!.pop()
    } else {
      omittedRouteCount--
      omittedRelationCount -= oldRoute.edges.length
      omitted.pop()
      starts.pop()
      startRelations.pop()
      rewoundOmitted.add(oldRoute)
    }
  }
  routes.length = replayStart
  if (omitted.length < minStartDirty) minStartDirty = omitted.length
  if (rewoundOmitted.size > 0) {
    let write = 0
    for (let i = 0; i < omittedByEnd.length; i++) {
      const r = omittedByEnd[i]!
      if (rewoundOmitted.has(r)) {
        if (write < minEndDirty) minEndDirty = write
      } else {
        omittedByEnd[write++] = r
      }
    }
    omittedByEnd.length = write
  }
  checkpoints.length =
    replayStart === 0 ? 0 : ((replayStart - 1) >> BLOCK_SHIFT) + 1

  // Apply pre-tail modified groups (extended hubs and straddlers) that remain before replayStart.
  for (let i = 0; i < delta.modifiedPreTail.length; i++) {
    const mod: ModifiedPreTailGroup = delta.modifiedPreTail[i]!
    if (mod.gIdx >= replayStart) continue
    const nextGroup: CausalBusGroup = groups[mod.gIdx]!
    const oldRoute: CausalBusRoute = routes[mod.gIdx]!
    const lane = oldRoute.lane
    if (lane === null) {
      const oldEndIdx = findRouteByEnd(omittedByEnd, mod.oldEnd, oldRoute.key)
      if (oldEndIdx !== -1) {
        omittedByEnd.splice(oldEndIdx, 1)
        if (oldEndIdx < minEndDirty) minEndDirty = oldEndIdx
      }
    }
    let route: CausalBusRoute
    if (mutate) {
      oldRoute.edges = nextGroup.edges
      oldRoute.end = nextGroup.end
      oldRoute.hiddenIds = nextGroup.hiddenIds
      route = oldRoute
    } else {
      route = { ...nextGroup, lane }
      routes[mod.gIdx] = route
      if (lane !== null) {
        const track = tracks[lane]!
        let lo = 0
        let hi = track.length
        while (lo < hi) {
          const mid = (lo + hi) >> 1
          if (track[mid]!.start < route.start) lo = mid + 1
          else hi = mid
        }
        while (lo < track.length && track[lo]!.key !== route.key) lo++
        if (lo < track.length) track[lo] = route
      } else {
        const sIdx = omitted.indexOf(oldRoute)
        if (sIdx !== -1) omitted[sIdx] = route
      }
    }

    if (lane !== null) {
      const startCp = (mod.gIdx >> BLOCK_SHIFT) + 1
      for (let c = startCp; c < checkpoints.length; c++) {
        if (checkpoints[c]![lane] === mod.oldEnd)
          checkpoints[c]![lane] = mod.newEnd
      }
    } else {
      omittedRelationCount += mod.addedEdges.length
      if (mod.addedEdges.length > 0) {
        const sIdx = omitted.indexOf(route)
        if (sIdx !== -1 && sIdx < minStartDirty) minStartDirty = sIdx
      }
      const newEndIdx = insertSortedByEnd(omittedByEnd, route)
      if (newEndIdx < minEndDirty) minEndDirty = newEndIdx
    }

    if (!mutate) {
      addGroupEndpoints(route)
    } else if (mod.addedEdges.length > 0) {
      dirtyEvents.add(route.anchor)
      for (let j = 0; j < mod.addedEdges.length; j++) {
        dirtyEvents.add(mod.addedEdges[j]!.to)
      }
    }
  }

  // Restore `ends` right before `replayStart`.
  let ends: Float64Array
  if (replayStart === oldGroupCount) {
    ends = prevLayoutState.tailEnds.slice()
    for (let i = 0; i < delta.modifiedPreTail.length; i++) {
      const mod = delta.modifiedPreTail[i]!
      const route = routes[mod.gIdx]!
      if (route.lane !== null && ends[route.lane] === mod.oldEnd) {
        ends[route.lane] = mod.newEnd
      }
    }
  } else if (replayStart === 0) {
    ends = new Float64Array(trackBudget).fill(-Infinity)
  } else {
    const cpIdx = (replayStart - 1) >> BLOCK_SHIFT
    ends = checkpoints[cpIdx]!.slice()
    const cpStart = cpIdx << BLOCK_SHIFT
    for (let i = cpStart; i < replayStart; i++) {
      const r = routes[i]!
      if (r.lane !== null) ends[r.lane] = r.end
    }
  }

  // Replay [replayStart .. groups.length - 1].
  for (let i = replayStart; i < groups.length; i++) {
    if ((i & (BLOCK_SIZE - 1)) === 0) checkpoints.push(ends.slice())
    const group = groups[i]!
    let lane: number | null = null
    for (let l = 0; l < trackBudget; l++) {
      if (ends[l]! < group.start) {
        lane = l
        break
      }
    }
    const route: CausalBusRoute = { ...group, lane }
    routes.push(route)
    addGroupEndpoints(group)
    if (lane === null) {
      omittedRouteCount++
      omittedRelationCount += group.edges.length
      omitted.push(route)
      const insIdx = insertSortedByEnd(omittedByEnd, route)
      if (insIdx < minEndDirty) minEndDirty = insIdx
    } else {
      ends[lane] = group.end
      tracks[lane]!.push(route)
    }
  }

  let laneCount = 0
  for (let l = 0; l < trackBudget; l++) {
    if (tracks[l]!.length > 0) laneCount = l + 1
  }

  for (const event of dirtyEvents) {
    rebuildEventEntries(
      event,
      projection.incidents.get(event),
      routes,
      routesByEvent,
      branchesByEvent,
      portals,
    )
  }

  // Incrementally refresh omittedIndex arrays from the earliest dirty index.
  starts.length = omitted.length
  startRelations.length = omitted.length + 1
  startRelations[0] = 0
  let startSum = minStartDirty > 0 ? startRelations[minStartDirty]! : 0
  for (let i = minStartDirty; i < omitted.length; i++) {
    const r = omitted[i]!
    starts[i] = r.start
    startSum += r.edges.length
    startRelations[i + 1] = startSum
  }

  endValues.length = omittedByEnd.length
  endRelations.length = omittedByEnd.length + 1
  endRelations[0] = 0
  let endSum = minEndDirty > 0 ? endRelations[minEndDirty]! : 0
  for (let i = minEndDirty; i < omittedByEnd.length; i++) {
    const r = omittedByEnd[i]!
    endValues[i] = r.end
    endSum += r.edges.length
    endRelations[i + 1] = endSum
  }

  const layout: CausalBusLayout = {
    ranks: projection.ranks,
    routes,
    laneCount,
    trackBudget,
    incoming: projection.incoming,
    outgoing: projection.outgoing,
    edgeByKey: projection.edgeByKey,
    routesByEvent,
    branchesByEvent,
    portals,
    boundaries: projection.boundaries,
    omittedRouteCount,
    omittedRelationCount,
    relationCount: projection.relationCount,
    tree: null,
    omittedIndex: {
      starts,
      ends: endValues,
      startRelations,
      endRelations,
    },
  }
  busLayoutStates.set(layout, {
    projectionIdentity: projState.identity,
    trackBudget,
    tracks,
    tailEnds: ends,
    checkpoints,
    omitted,
    omittedByEnd,
  })
  return layout
}

/**
 * O(budget * log R + returned trunks), including a window with both ends
 * offscreen.
 */
export function crossingBuses(
  layout: CausalBusLayout,
  start: number,
  end = start,
): CausalBusRoute[] {
  const state = busLayoutStates.get(layout)
  if (state) {
    const result: CausalBusRoute[] = []
    const tracks = state.tracks
    for (let l = 0; l < tracks.length; l++) {
      const track = tracks[l]!
      if (track.length === 0) continue
      let lo = 0
      let hi = track.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (track[mid]!.end < start) lo = mid + 1
        else hi = mid
      }
      for (let i = lo; i < track.length; i++) {
        const route = track[i]!
        if (route.start > end) break
        result.push(route)
      }
    }
    return result
  }
  const result: CausalBusRoute[] = [],
    stack = [layout.tree]
  while (stack.length) {
    const node = stack.pop()
    if (!node || node.max < start) continue
    if (node.left) stack.push(node.left)
    if (node.route.start <= end && node.route.end >= start)
      result.push(node.route)
    if (node.route.start <= end && node.right) stack.push(node.right)
  }
  return result
}
const upperBound = (
  values: readonly number[],
  value: number,
  inclusive: boolean,
) => {
  let low = 0,
    high = values.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (values[middle]! < value || (inclusive && values[middle] === value))
      low = middle + 1
    else high = middle
  }
  return low
}
/** Exact counts for omitted passing groups; relations count whole group members. */
export function crossingBusSummary(layout: CausalBusLayout, rank: number) {
  const index = layout.omittedIndex,
    starts = upperBound(index.starts, rank, true),
    ends = upperBound(index.ends, rank, false)
  return {
    routes: starts - ends,
    relations: index.startRelations[starts]! - index.endRelations[ends]!,
  }
}

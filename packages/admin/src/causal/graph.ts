import type { AdminRecord } from '../otlp/ingest'

export interface CausalEvent {
  key: string
  record: AdminRecord
  ordinal: number
}
export interface CausalEdge {
  key: string
  from: string
  to: string
  hidden: readonly string[]
  cyclic: boolean
}
export interface CausalOrderInsertion {
  key: string
  after: string | null
}
export interface CausalGraph {
  events: ReadonlyMap<string, CausalEvent>
  parents: ReadonlyMap<string, readonly string[]>
  edges: readonly CausalEdge[]
  boundaries: ReadonlyMap<string, readonly string[]>
  order: readonly string[]
  cyclic: ReadonlySet<string>
  components: ReadonlyMap<string, number>
  identity: object
  tailOf?: object
  patchOf?: object
  appended?: readonly string[]
  appendedEdges?: readonly CausalEdge[]
  insertions?: readonly CausalOrderInsertion[]
}

type EventBucket = CausalEvent | CausalEvent[]
type Index2 = Map<string, Map<string, EventBucket>>
type Index3 = Map<string, Map<string, Map<string, EventBucket>>>
type Missing2 = Map<string, Set<string>>
type Missing3 = Map<string, Map<string, Set<string>>>

const EMPTY_STRINGS: readonly string[] = []
const NEEDS_JSON_ESCAPE = /["\\\x00-\x1f\uD800-\uDFFF]/
const edgeKey = (from: string, to: string) =>
  NEEDS_JSON_ESCAPE.test(from) || NEEDS_JSON_ESCAPE.test(to)
    ? JSON.stringify([from, to])
    : `["${from}","${to}"]`

const compareEvent = (left: CausalEvent, right: CausalEvent) =>
  left.record.start - right.record.start ||
  left.ordinal - right.ordinal ||
  left.key.localeCompare(right.key)

const put2 = (root: Index2, k1: string, k2: string, value: CausalEvent) => {
  let m1 = root.get(k1)
  if (!m1) {
    m1 = new Map()
    root.set(k1, m1)
    m1.set(k2, value)
    return
  }
  const existing = m1.get(k2)
  if (existing === undefined) m1.set(k2, value)
  else if (Array.isArray(existing)) existing.push(value)
  else m1.set(k2, [existing, value])
}

const put3 = (
  root: Index3,
  k1: string,
  k2: string,
  k3: string,
  value: CausalEvent,
) => {
  let m1 = root.get(k1)
  if (!m1) {
    m1 = new Map()
    root.set(k1, m1)
  }
  put2(m1, k2, k3, value)
}

const get2 = (root: Index2, k1: string, k2: string): EventBucket | undefined =>
  root.get(k1)?.get(k2)

const get3 = (
  root: Index3,
  k1: string,
  k2: string,
  k3: string,
): EventBucket | undefined => root.get(k1)?.get(k2)?.get(k3)

const has2 = (root: Index2, k1: string, k2: string): boolean =>
  root.get(k1)?.has(k2) ?? false

const has3 = (root: Index3, k1: string, k2: string, k3: string): boolean =>
  root.get(k1)?.get(k2)?.has(k3) ?? false

const addMissing2 = (root: Missing2, k1: string, k2: string) => {
  let set = root.get(k1)
  if (!set) root.set(k1, (set = new Set()))
  set.add(k2)
}

const addMissing3 = (root: Missing3, k1: string, k2: string, k3: string) => {
  let m1 = root.get(k1)
  if (!m1) root.set(k1, (m1 = new Map()))
  addMissing2(m1, k2, k3)
}

const hasMissing2 = (root: Missing2, k1: string, k2: string): boolean =>
  root.get(k1)?.has(k2) ?? false

const hasMissing3 = (
  root: Missing3,
  k1: string,
  k2: string,
  k3: string,
): boolean => root.get(k1)?.get(k2)?.has(k3) ?? false

const mergeBucket = (
  a: EventBucket | undefined,
  b: EventBucket | undefined,
): EventBucket | undefined => {
  if (a === undefined) return b
  if (b === undefined) return a
  if (Array.isArray(a)) {
    return Array.isArray(b) ? [...a, ...b] : [...a, b]
  }
  return Array.isArray(b) ? [a, ...b] : [a, b]
}

const mergeIndex2 = (target: Index2, extra: Index2) => {
  for (const [k1, m1] of extra) {
    let targetM1 = target.get(k1)
    if (!targetM1) {
      target.set(k1, m1)
      continue
    }
    for (const [k2, val] of m1) targetM1.set(k2, val)
  }
}

const mergeIndex3 = (target: Index3, extra: Index3) => {
  for (const [k1, m1] of extra) {
    let targetM1 = target.get(k1)
    if (!targetM1) {
      target.set(k1, m1)
      continue
    }
    mergeIndex2(targetM1, m1)
  }
}

const mergeMissing2 = (target: Missing2, extra: Missing2) => {
  for (const [k1, set] of extra) {
    let targetSet = target.get(k1)
    if (!targetSet) {
      target.set(k1, set)
      continue
    }
    for (const k2 of set) targetSet.add(k2)
  }
}

const mergeMissing3 = (target: Missing3, extra: Missing3) => {
  for (const [k1, m1] of extra) {
    let targetM1 = target.get(k1)
    if (!targetM1) {
      target.set(k1, m1)
      continue
    }
    mergeMissing2(targetM1, m1)
  }
}

export interface CausalAppendIndex {
  frames: Index3
  linkedFrames: Index2
  spans: Index2
  missingFrames: Missing3
  missingLinkedFrames: Missing2
  missingSpans: Missing2
  maxEvent: CausalEvent | undefined
  nextComponentId: number
  orderStarts: number[]
  orderMonotonic: boolean
  orderRanks: Map<string, number> | null
}

const builtIndexes = new WeakMap<CausalGraph, CausalAppendIndex>()

const hasLinkedCause = (record: AdminRecord, id: string) => {
  const links = record.links
  for (let i = 0; i < links.length; i++) {
    const link = links[i]!
    if (link.reason === 'computed.dependency' && link.frameId === id)
      return true
  }
  return false
}

const filterBucketBySpan = (
  bucket: EventBucket | undefined,
  spanId: string,
): EventBucket | undefined => {
  if (bucket === undefined) return undefined
  if (!Array.isArray(bucket))
    return bucket.record.spanId === spanId ? bucket : undefined
  let first: CausalEvent | undefined
  let matched: CausalEvent[] | null = null
  for (let i = 0; i < bucket.length; i++) {
    const candidate = bucket[i]!
    if (candidate.record.spanId === spanId) {
      if (first === undefined) first = candidate
      else if (matched === null) matched = [first, candidate]
      else matched.push(candidate)
    }
  }
  return matched ?? first
}

/** Complete-graph reference build. Times break ready-node ties, never causation. */
export function buildCausalGraph(input: readonly CausalEvent[]): CausalGraph {
  const events = new Map<string, CausalEvent>()
  for (let i = 0; i < input.length; i++) {
    const event = input[i]!
    events.set(event.key, event)
  }
  const uniqueInput =
    events.size === input.length ? input : [...events.values()]
  const n = uniqueInput.length

  const frames: Index3 = new Map()
  const linkedFrames: Index2 = new Map()
  const spans: Index2 = new Map()
  const keyToIdx = new Map<string, number>()
  const keys = new Array<string>(n)
  const starts = new Float64Array(n)
  const ordinals = new Float64Array(n)
  let maxEvent: CausalEvent | undefined
  let maxStart = -Infinity
  let inputSorted = true

  let lastSource = ''
  let lastTrace = ''
  let curSrcFrames: Map<string, Map<string, EventBucket>> | undefined
  let curFrameMap: Map<string, EventBucket> | undefined
  let curLinkedMap: Map<string, EventBucket> | undefined
  let curSpanMap: Map<string, EventBucket> | undefined
  let hasCursor = false

  for (let i = 0; i < n; i++) {
    const event = uniqueInput[i]!
    const record = event.record
    keys[i] = event.key
    starts[i] = record.start
    ordinals[i] = event.ordinal
    keyToIdx.set(event.key, i)
    if (i > 0) {
      const prevStart = starts[i - 1]!
      if (
        prevStart > record.start ||
        (prevStart === record.start &&
          (ordinals[i - 1]! > event.ordinal ||
            (ordinals[i - 1]! === event.ordinal &&
              keys[i - 1]!.localeCompare(event.key) >= 0)))
      ) {
        inputSorted = false
      }
    }
    if (
      !maxEvent ||
      record.start > maxStart ||
      (record.start === maxStart && compareEvent(event, maxEvent) > 0)
    ) {
      maxEvent = event
      maxStart = record.start
    }

    const sourceId = record.sourceId
    const traceId = record.traceId
    if (!hasCursor || traceId !== lastTrace || sourceId !== lastSource) {
      if (!hasCursor || sourceId !== lastSource) {
        lastSource = sourceId
        curSrcFrames = frames.get(sourceId)
        if (!curSrcFrames) frames.set(sourceId, (curSrcFrames = new Map()))
      }
      lastTrace = traceId
      curFrameMap = curSrcFrames!.get(traceId)
      if (!curFrameMap) curSrcFrames!.set(traceId, (curFrameMap = new Map()))
      curLinkedMap = linkedFrames.get(traceId)
      if (!curLinkedMap) linkedFrames.set(traceId, (curLinkedMap = new Map()))
      curSpanMap = spans.get(traceId)
      if (!curSpanMap) spans.set(traceId, (curSpanMap = new Map()))
      hasCursor = true
    }

    const frameId = record.frameId
    if (frameId !== undefined) {
      const prevF = curFrameMap!.get(frameId)
      if (prevF === undefined) curFrameMap!.set(frameId, event)
      else if (Array.isArray(prevF)) prevF.push(event)
      else curFrameMap!.set(frameId, [prevF, event])

      const prevL = curLinkedMap!.get(frameId)
      if (prevL === undefined) curLinkedMap!.set(frameId, event)
      else if (Array.isArray(prevL)) prevL.push(event)
      else curLinkedMap!.set(frameId, [prevL, event])
    }
    if (record.kind === 'span') {
      const spanId = record.spanId
      const prevS = curSpanMap!.get(spanId)
      if (prevS === undefined) curSpanMap!.set(spanId, event)
      else if (Array.isArray(prevS)) prevS.push(event)
      else curSpanMap!.set(spanId, [prevS, event])
    }
  }

  const parents = new Map<string, readonly string[]>()
  const boundaries = new Map<string, readonly string[]>()
  const missingFrames: Missing3 = new Map()
  const missingLinkedFrames: Missing2 = new Map()
  const missingSpans: Missing2 = new Map()
  const firstParent = new Int32Array(n).fill(-1)
  let extraParents: (number[] | null)[] | null = null
  let allForward = true
  let totalEdges = 0

  hasCursor = false
  for (let i = 0; i < n; i++) {
    const event = uniqueInput[i]!
    const record = event.record
    const causeIds = record.causeIds
    const links = record.links
    const causeLen = causeIds.length
    const linkLen = links.length

    if (causeLen === 0 && linkLen === 0) {
      parents.set(event.key, EMPTY_STRINGS)
      boundaries.set(event.key, EMPTY_STRINGS)
      continue
    }

    const sourceId = record.sourceId
    const traceId = record.traceId
    if (!hasCursor || traceId !== lastTrace || sourceId !== lastSource) {
      lastSource = sourceId
      lastTrace = traceId
      curFrameMap = frames.get(sourceId)?.get(traceId)
      hasCursor = true
    }

    // Fast path for the dominant single-cause, no-link span/log case.
    if (causeLen === 1 && linkLen === 0) {
      const causeId = causeIds[0]!
      const bucket = curFrameMap?.get(causeId)
      if (bucket === undefined) {
        addMissing3(missingFrames, sourceId, traceId, causeId)
        parents.set(event.key, EMPTY_STRINGS)
        boundaries.set(event.key, [`Unavailable cause ${causeId}`])
      } else if (Array.isArray(bucket)) {
        parents.set(event.key, EMPTY_STRINGS)
        boundaries.set(event.key, [`Ambiguous cause ${causeId}`])
      } else if (bucket.key === event.key) {
        parents.set(event.key, EMPTY_STRINGS)
        boundaries.set(event.key, ['Self-link'])
      } else {
        const pIdx = keyToIdx.get(bucket.key)!
        firstParent[i] = pIdx
        if (pIdx >= i) allForward = false
        totalEdges++
        parents.set(event.key, [bucket.key])
        boundaries.set(event.key, EMPTY_STRINGS)
      }
      continue
    }

    const useSet = causeLen + linkLen > 8
    const foundSet = useSet ? new Set<number>() : null
    const foundIdxList: number[] = []
    const foundKeyList: string[] = []
    const missingSet = useSet ? new Set<string>() : null
    const missingList: string[] = []

    const hasLinks = linkLen > 0
    for (let j = 0; j < causeLen; j++) {
      const id = causeIds[j]!
      if (hasLinks && hasLinkedCause(record, id)) continue
      const bucket = curFrameMap?.get(id)
      if (bucket === undefined) {
        const detail = `Unavailable cause ${id}`
        if (missingSet) {
          if (!missingSet.has(detail)) {
            missingSet.add(detail)
            missingList.push(detail)
          }
        } else if (!missingList.includes(detail)) {
          missingList.push(detail)
        }
        addMissing3(missingFrames, sourceId, traceId, id)
      } else if (Array.isArray(bucket)) {
        const detail = `Ambiguous cause ${id}`
        if (missingSet) {
          if (!missingSet.has(detail)) {
            missingSet.add(detail)
            missingList.push(detail)
          }
        } else if (!missingList.includes(detail)) {
          missingList.push(detail)
        }
      } else if (bucket.key === event.key) {
        if (missingSet) {
          if (!missingSet.has('Self-link')) {
            missingSet.add('Self-link')
            missingList.push('Self-link')
          }
        } else if (!missingList.includes('Self-link')) {
          missingList.push('Self-link')
        }
      } else {
        const pIdx = keyToIdx.get(bucket.key)!
        if (foundSet) {
          if (!foundSet.has(pIdx)) {
            foundSet.add(pIdx)
            foundIdxList.push(pIdx)
            foundKeyList.push(bucket.key)
            if (pIdx >= i) allForward = false
          }
        } else if (!foundIdxList.includes(pIdx)) {
          foundIdxList.push(pIdx)
          foundKeyList.push(bucket.key)
          if (pIdx >= i) allForward = false
        }
      }
    }

    for (let j = 0; j < linkLen; j++) {
      const link = links[j]!
      if (link.reason !== 'computed.dependency') continue
      let bucket: EventBucket | undefined
      let description: string
      let isLinkedFrame = false
      if (link.frameId) {
        isLinkedFrame = true
        description = `dependency ${link.frameId}`
        bucket = get2(linkedFrames, link.traceId, link.frameId)
        if (bucket !== undefined && link.spanId)
          bucket = filterBucketBySpan(bucket, link.spanId)
      } else {
        description = `dependency ${link.spanId}`
        bucket = get2(spans, link.traceId, link.spanId)
      }

      if (bucket === undefined) {
        const detail = `Unavailable ${description}`
        if (missingSet) {
          if (!missingSet.has(detail)) {
            missingSet.add(detail)
            missingList.push(detail)
          }
        } else if (!missingList.includes(detail)) {
          missingList.push(detail)
        }
        if (isLinkedFrame)
          addMissing2(missingLinkedFrames, link.traceId, link.frameId!)
        else addMissing2(missingSpans, link.traceId, link.spanId)
      } else if (Array.isArray(bucket)) {
        const detail = `Ambiguous ${description}`
        if (missingSet) {
          if (!missingSet.has(detail)) {
            missingSet.add(detail)
            missingList.push(detail)
          }
        } else if (!missingList.includes(detail)) {
          missingList.push(detail)
        }
      } else if (bucket.key === event.key) {
        if (missingSet) {
          if (!missingSet.has('Self-link')) {
            missingSet.add('Self-link')
            missingList.push('Self-link')
          }
        } else if (!missingList.includes('Self-link')) {
          missingList.push('Self-link')
        }
      } else {
        const pIdx = keyToIdx.get(bucket.key)!
        if (foundSet) {
          if (!foundSet.has(pIdx)) {
            foundSet.add(pIdx)
            foundIdxList.push(pIdx)
            foundKeyList.push(bucket.key)
            if (pIdx >= i) allForward = false
          }
        } else if (!foundIdxList.includes(pIdx)) {
          foundIdxList.push(pIdx)
          foundKeyList.push(bucket.key)
          if (pIdx >= i) allForward = false
        }
      }
    }

    const foundLen = foundIdxList.length
    if (foundLen === 1) {
      firstParent[i] = foundIdxList[0]!
      parents.set(event.key, foundKeyList)
      totalEdges++
    } else if (foundLen > 1) {
      firstParent[i] = foundIdxList[0]!
      if (!extraParents) extraParents = new Array(n).fill(null)
      extraParents[i] = foundIdxList
      parents.set(event.key, foundKeyList)
      totalEdges += foundLen
    } else {
      parents.set(event.key, EMPTY_STRINGS)
    }
    boundaries.set(
      event.key,
      missingList.length > 0 ? missingList : EMPTY_STRINGS,
    )
  }

  const component = new Map<string, number>()
  const cyclic = new Set<string>()
  let order: string[]
  let orderStarts: number[]
  let orderMonotonic = true
  let nextComponentId = n
  let compArray: Int32Array | null = null
  let groupSizes: Int32Array | null = null

  if (allForward && inputSorted) {
    // Every edge strictly increases index and input is strictly ordered by
    // (start, ordinal, key): no cycle is possible and Kahn's heap pops 0..n-1.
    order = keys.slice()
    orderStarts = new Array<number>(n)
    for (let i = 0; i < n; i++) {
      component.set(keys[i]!, i)
      orderStarts[i] = starts[i]!
    }
  } else {
    const compareIdx = (a: number, b: number) =>
      starts[a]! - starts[b]! ||
      ordinals[a]! - ordinals[b]! ||
      keys[a]!.localeCompare(keys[b]!)

    const childHead = new Int32Array(n).fill(-1)
    const childTo = new Int32Array(totalEdges)
    const childNext = new Int32Array(totalEdges)
    let edgeCursor = 0
    for (let i = 0; i < n; i++) {
      const fp = firstParent[i]!
      if (fp === -1) continue
      const ps = extraParents ? extraParents[i] : null
      if (!ps) {
        childTo[edgeCursor] = i
        childNext[edgeCursor] = childHead[fp]!
        childHead[fp] = edgeCursor++
      } else {
        for (let j = 0; j < ps.length; j++) {
          const p = ps[j]!
          childTo[edgeCursor] = i
          childNext[edgeCursor] = childHead[p]!
          childHead[p] = edgeCursor++
        }
      }
    }

    let groups: number[][] | null = null
    if (!allForward) {
      // Iterative Kosaraju avoids overflowing the JS stack on long captures.
      const visited = new Uint8Array(n)
      const finish = new Int32Array(n)
      let finishLen = 0
      const stack: number[] = []
      for (let start = 0; start < n; start++) {
        if (visited[start]) continue
        stack.push(start)
        while (stack.length) {
          const raw = stack.pop()!
          if (raw < 0) {
            finish[finishLen++] = ~raw
            continue
          }
          if (visited[raw]) continue
          visited[raw] = 1
          stack.push(~raw)
          for (let e = childHead[raw]!; e !== -1; e = childNext[e]!) {
            const child = childTo[e]!
            if (!visited[child]) stack.push(child)
          }
        }
      }

      const comp = new Int32Array(n).fill(-1)
      const sccGroups: number[][] = []
      for (let i = finishLen - 1; i >= 0; i--) {
        const root = finish[i]!
        if (comp[root] !== -1) continue
        const groupId = sccGroups.length
        const group: number[] = []
        stack.push(root)
        while (stack.length) {
          const node = stack.pop()!
          if (comp[node] !== -1) continue
          comp[node] = groupId
          group.push(node)
          const fp = firstParent[node]!
          if (fp !== -1) {
            const ps = extraParents ? extraParents[node] : null
            if (!ps) {
              if (comp[fp] === -1) stack.push(fp)
            } else {
              for (let j = 0; j < ps.length; j++) {
                const parent = ps[j]!
                if (comp[parent] === -1) stack.push(parent)
              }
            }
          }
        }
        if (group.length > 1) group.sort(compareIdx)
        sccGroups.push(group)
      }
      if (sccGroups.length < n) {
        groups = sccGroups
        compArray = comp
        nextComponentId = sccGroups.length
        groupSizes = new Int32Array(sccGroups.length)
        for (let g = 0; g < sccGroups.length; g++)
          groupSizes[g] = sccGroups[g]!.length
      }
    }

    if (!groups) {
      const indegree = new Int32Array(n)
      for (let i = 0; i < n; i++) {
        const fp = firstParent[i]!
        if (fp !== -1) {
          const ps = extraParents ? extraParents[i] : null
          indegree[i] = ps ? ps.length : 1
        }
      }
      const heap = new Int32Array(n)
      let heapSize = 0
      const lessNode = (a: number, b: number) => {
        const ds = starts[a]! - starts[b]!
        if (ds !== 0) return ds < 0
        const do_ = ordinals[a]! - ordinals[b]!
        if (do_ !== 0) return do_ < 0
        return keys[a]!.localeCompare(keys[b]!) < 0
      }
      const pushNode = (value: number) => {
        let i = heapSize++
        heap[i] = value
        while (i > 0) {
          const p = (i - 1) >> 1
          const pv = heap[p]!
          if (!lessNode(value, pv)) break
          heap[i] = pv
          i = p
        }
        heap[i] = value
      }
      const popNode = () => {
        const first = heap[0]!
        const tail = heap[--heapSize]!
        if (heapSize > 0) {
          let i = 0
          while (true) {
            let child = i * 2 + 1
            if (child >= heapSize) break
            if (
              child + 1 < heapSize &&
              lessNode(heap[child + 1]!, heap[child]!)
            )
              child++
            const cv = heap[child]!
            if (!lessNode(cv, tail)) break
            heap[i] = cv
            i = child
          }
          heap[i] = tail
        }
        return first
      }
      for (let i = 0; i < n; i++) {
        component.set(keys[i]!, i)
        if (indegree[i] === 0) pushNode(i)
      }
      order = new Array<string>(n)
      orderStarts = new Array<number>(n)
      let out = 0
      while (heapSize > 0) {
        const id = popNode()
        const st = starts[id]!
        if (out > 0 && st < orderStarts[out - 1]!) orderMonotonic = false
        order[out] = keys[id]!
        orderStarts[out] = st
        out++
        for (let e = childHead[id]!; e !== -1; e = childNext[e]!) {
          const child = childTo[e]!
          if (--indegree[child]! === 0) pushNode(child)
        }
      }
    } else {
      const gCount = groups.length
      const rep = new Int32Array(gCount)
      for (let g = 0; g < gCount; g++) rep[g] = groups[g]![0]!
      const indegree = new Int32Array(gCount)
      const nextGroups: (number[] | null)[] = new Array(gCount).fill(null)
      const seenGroup = new Int32Array(gCount).fill(-1)

      for (let g = 0; g < gCount; g++) {
        const members: number[] = groups[g]!
        for (let m = 0; m < members.length; m++) {
          const node: number = members[m]!
          component.set(keys[node]!, g)
          for (let e: number = childHead[node]!; e !== -1; e = childNext[e]!) {
            const toGroup = compArray![childTo[e]!]!
            if (toGroup !== g && seenGroup[toGroup] !== g) {
              seenGroup[toGroup] = g
              let list = nextGroups[g]
              if (!list) nextGroups[g] = list = []
              list.push(toGroup)
              indegree[toGroup]!++
            }
          }
        }
      }

      const heap = new Int32Array(gCount)
      let heapSize = 0
      const lessGroup = (a: number, b: number) => {
        const ra = rep[a]!,
          rb = rep[b]!
        const ds = starts[ra]! - starts[rb]!
        if (ds !== 0) return ds < 0
        const do_ = ordinals[ra]! - ordinals[rb]!
        if (do_ !== 0) return do_ < 0
        return keys[ra]!.localeCompare(keys[rb]!) < 0
      }
      const pushGroup = (value: number) => {
        let i = heapSize++
        heap[i] = value
        while (i > 0) {
          const p = (i - 1) >> 1
          const pv = heap[p]!
          if (!lessGroup(value, pv)) break
          heap[i] = pv
          i = p
        }
        heap[i] = value
      }
      const popGroup = () => {
        const first = heap[0]!
        const tail = heap[--heapSize]!
        if (heapSize > 0) {
          let i = 0
          while (true) {
            let child = i * 2 + 1
            if (child >= heapSize) break
            if (
              child + 1 < heapSize &&
              lessGroup(heap[child + 1]!, heap[child]!)
            )
              child++
            const cv = heap[child]!
            if (!lessGroup(cv, tail)) break
            heap[i] = cv
            i = child
          }
          heap[i] = tail
        }
        return first
      }
      for (let g = 0; g < gCount; g++) if (indegree[g] === 0) pushGroup(g)
      order = new Array<string>(n)
      orderStarts = new Array<number>(n)
      let out = 0
      while (heapSize > 0) {
        const g = popGroup()
        const group = groups[g]!
        const isCyclicGroup = group.length > 1
        for (let m = 0; m < group.length; m++) {
          const idx = group[m]!
          const key = keys[idx]!
          const st = starts[idx]!
          if (out > 0 && st < orderStarts[out - 1]!) orderMonotonic = false
          order[out] = key
          orderStarts[out] = st
          out++
          if (isCyclicGroup) cyclic.add(key)
        }
        const nextList = nextGroups[g]
        if (nextList) {
          for (let j = 0; j < nextList.length; j++) {
            const child = nextList[j]!
            if (--indegree[child]! === 0) pushGroup(child)
          }
        }
      }
    }
  }

  const edges = new Array<CausalEdge>(totalEdges)
  let edgeOut = 0
  for (let i = 0; i < n; i++) {
    const fp = firstParent[i]!
    if (fp === -1) continue
    const to = keys[i]!
    const toComp = compArray ? compArray[i]! : -1
    const toCyclic = groupSizes !== null && groupSizes[toComp]! > 1
    const ps = extraParents ? extraParents[i] : null
    if (!ps) {
      const from = keys[fp]!
      edges[edgeOut++] = {
        key: edgeKey(from, to),
        from,
        to,
        hidden: EMPTY_STRINGS,
        cyclic: toCyclic && compArray![fp] === toComp,
      }
    } else {
      for (let j = 0; j < ps.length; j++) {
        const fromIdx = ps[j]!
        const from = keys[fromIdx]!
        edges[edgeOut++] = {
          key: edgeKey(from, to),
          from,
          to,
          hidden: EMPTY_STRINGS,
          cyclic: toCyclic && compArray![fromIdx] === toComp,
        }
      }
    }
  }

  const result: CausalGraph = {
    events,
    parents,
    edges,
    boundaries,
    order,
    cyclic,
    components: component,
    identity: {},
  }
  builtIndexes.set(result, {
    frames,
    linkedFrames,
    spans,
    missingFrames,
    missingLinkedFrames,
    missingSpans,
    maxEvent,
    nextComponentId,
    orderStarts,
    orderMonotonic,
    orderRanks: null,
  })
  return result
}

/**
 * Project nearest visible causal predecessors for a target subset, with exact
 * unique hidden IDs.
 */
export function projectCausalEdgesForTargets(
  graph: CausalGraph,
  targets: Iterable<string>,
  visible: ReadonlySet<string>,
  inScope: ReadonlySet<string>,
  edges: CausalEdge[] = [],
  boundaries: Map<string, readonly string[]> = new Map(),
): { edges: CausalEdge[]; boundaries: Map<string, readonly string[]> } {
  const hasCycles = graph.cyclic.size > 0
  for (const target of targets) {
    const rawParents = graph.parents.get(target)
    const rawBoundaries = graph.boundaries.get(target)
    if (!rawParents || rawParents.length === 0) {
      boundaries.set(
        target,
        rawBoundaries && rawBoundaries.length > 0
          ? rawBoundaries
          : EMPTY_STRINGS,
      )
      continue
    }

    let allDirectVisible = true
    for (let i = 0; i < rawParents.length; i++) {
      const parent = rawParents[i]!
      if (parent === target || !visible.has(parent)) {
        allDirectVisible = false
        break
      }
    }
    if (allDirectVisible) {
      const targetComp = hasCycles ? graph.components.get(target) : undefined
      for (let i = 0; i < rawParents.length; i++) {
        const from = rawParents[i]!
        edges.push({
          key: edgeKey(from, target),
          from,
          to: target,
          hidden: EMPTY_STRINGS,
          cyclic:
            hasCycles &&
            graph.cyclic.has(from) &&
            graph.components.get(from) === targetComp,
        })
      }
      boundaries.set(
        target,
        rawBoundaries && rawBoundaries.length > 0
          ? rawBoundaries
          : EMPTY_STRINGS,
      )
      continue
    }

    const missing = new Set<string>(rawBoundaries ?? EMPTY_STRINGS)
    const sources = new Set<string>(),
      direct = new Set<string>()
    const targetSource = graph.events.get(target)!.record.sourceId
    const visited = new Set<string>(),
      hidden = new Set<string>(),
      children = new Map<string, Set<string>>()
    const stackKey: string[] = []
    const stackChild: string[] = []
    for (let i = 0; i < rawParents.length; i++) {
      stackKey.push(rawParents[i]!)
      stackChild.push(target)
    }
    while (stackKey.length) {
      const key = stackKey.pop()!
      const child = stackChild.pop()!
      if (key === target) {
        missing.add('Cyclic cause')
        continue
      }
      if (visible.has(key)) {
        sources.add(key)
        if (child === target) direct.add(key)
        else {
          let bucket = children.get(key)
          if (!bucket) children.set(key, (bucket = new Set<string>()))
          bucket.add(child)
        }
        continue
      }
      const event = graph.events.get(key)
      if (
        !event ||
        !inScope.has(key) ||
        event.record.sourceId !== targetSource
      ) {
        missing.add('Cause outside source/scope')
        continue
      }
      if (child !== target) {
        let bucket = children.get(key)
        if (!bucket) children.set(key, (bucket = new Set<string>()))
        bucket.add(child)
      }
      if (visited.has(key)) continue
      visited.add(key)
      hidden.add(key)
      if (hasCycles && graph.cyclic.has(key)) missing.add('Cyclic hidden cause')
      const keyBoundaries = graph.boundaries.get(key)
      if (keyBoundaries) {
        for (let i = 0; i < keyBoundaries.length; i++)
          missing.add(keyBoundaries[i]!)
      }
      const keyParents = graph.parents.get(key)
      if (keyParents) {
        for (let i = 0; i < keyParents.length; i++) {
          stackKey.push(keyParents[i]!)
          stackChild.push(key)
        }
      }
    }
    // Materialize hidden IDs once per projected visible predecessor. A long
    // hidden chain uses linear storage, rather than copying its prefix at
    // every traversal step. Branch unions count each hidden event once.
    const descendants = (source: string, includeSource = false) => {
      const found = new Set<string>()
      const pending: string[] = includeSource ? [source] : []
      if (!includeSource) {
        const directKids = children.get(source)
        if (directKids) for (const kid of directKids) pending.push(kid)
      }
      while (pending.length) {
        const key = pending.pop()!
        if (found.has(key)) continue
        found.add(key)
        const kids = children.get(key)
        if (kids) for (const child of kids) pending.push(child)
      }
      return [...found].sort()
    }
    for (const key of hidden)
      if (!graph.parents.get(key)?.length) {
        const count = descendants(key, true).length
        missing.add(`${count} hidden cause${count === 1 ? '' : 's'}`)
      }
    const targetComp = hasCycles ? graph.components.get(target) : undefined
    for (const from of sources)
      edges.push({
        key: edgeKey(from, target),
        from,
        to: target,
        hidden: direct.has(from) ? EMPTY_STRINGS : descendants(from),
        cyclic:
          hasCycles &&
          graph.cyclic.has(from) &&
          graph.components.get(from) === targetComp,
      })
    boundaries.set(target, missing.size > 0 ? [...missing] : EMPTY_STRINGS)
  }
  return { edges, boundaries }
}

/**
 * Project all nearest visible causal predecessors, with exact unique hidden
 * IDs.
 */
export function projectCausalEdges(
  graph: CausalGraph,
  visible: ReadonlySet<string>,
  inScope: ReadonlySet<string>,
): { edges: CausalEdge[]; boundaries: Map<string, readonly string[]> } {
  return projectCausalEdgesForTargets(graph, visible, visible, inScope)
}

export interface RailInterval extends CausalEdge {
  lane: number
  start: number
  end: number
}
interface IntervalNode {
  edge: RailInterval
  max: number
  height: number
  left: IntervalNode | null
  right: IntervalNode | null
}
export interface CausalLanes {
  intervals: readonly RailInterval[]
  tree: IntervalNode | null
  laneCount: number
  ranks: ReadonlyMap<string, number>
  occupancy: readonly (LaneNode | null)[]
}
const intervalTree = (
  edges: RailInterval[],
  start = 0,
  end = edges.length,
): IntervalNode | null => {
  if (start >= end) return null
  const middle = (start + end) >> 1,
    left = intervalTree(edges, start, middle),
    right = intervalTree(edges, middle + 1, end),
    edge = edges[middle]!
  return {
    edge,
    left,
    right,
    max: Math.max(edge.end, left?.max ?? -1, right?.max ?? -1),
    height: 1 + Math.max(left?.height ?? 0, right?.height ?? 0),
  }
}
interface LaneNode {
  edge: RailInterval
  left: LaneNode | null
  right: LaneNode | null
  height: number
}
const height = (node: LaneNode | null) => node?.height ?? 0
const refresh = (node: LaneNode) => {
  node.height = 1 + Math.max(height(node.left), height(node.right))
  return node
}
const rotateLeft = (node: LaneNode) => {
  const root = { ...node.right! }
  node.right = root.left
  root.left = refresh(node)
  return refresh(root)
}
const rotateRight = (node: LaneNode) => {
  const root = { ...node.left! }
  node.left = root.right
  root.right = refresh(node)
  return refresh(root)
}
function insertLane(node: LaneNode | null, edge: RailInterval): LaneNode {
  if (!node) return { edge, left: null, right: null, height: 1 }
  node = { ...node }
  if (edge.start < node.edge.start) node.left = insertLane(node.left, edge)
  else node.right = insertLane(node.right, edge)
  refresh(node)
  if (height(node.left) - height(node.right) > 1) {
    if (edge.start >= node.left!.edge.start) node.left = rotateLeft(node.left!)
    return rotateRight(node)
  }
  if (height(node.right) - height(node.left) > 1) {
    if (edge.start < node.right!.edge.start)
      node.right = rotateRight(node.right!)
    return rotateLeft(node)
  }
  return node
}
function laneOverlaps(
  node: LaneNode | null,
  start: number,
  end: number,
): boolean {
  while (node) {
    if (start < node.edge.end && end > node.edge.start) return true
    node = end <= node.edge.start ? node.left : node.right
  }
  return false
}
/** Preserve valid edge lanes; reallocate only conflicts after a reorder/filter. */
export function layoutCausalLanes(
  order: readonly string[],
  edges: readonly CausalEdge[],
  previous?: CausalLanes,
): CausalLanes {
  const ranks = new Map<string, number>()
  for (let i = 0; i < order.length; i++) ranks.set(order[i]!, i)
  const old = new Map<string, number>()
  if (previous) {
    const prevIntervals = previous.intervals
    for (let i = 0; i < prevIntervals.length; i++) {
      const edge = prevIntervals[i]!
      old.set(edge.key, edge.lane)
    }
  }
  const occupied: Array<LaneNode | null> = [],
    intervals: RailInterval[] = []
  for (const edge of [...edges].sort(
    (a, b) =>
      (old.has(b.key) ? 1 : 0) - (old.has(a.key) ? 1 : 0) ||
      a.key.localeCompare(b.key),
  )) {
    const a = ranks.get(edge.from),
      b = ranks.get(edge.to)
    if (a === undefined || b === undefined || a === b) continue
    const start = Math.min(a, b),
      end = Math.max(a, b)
    let lane = old.get(edge.key) ?? 0
    if (laneOverlaps(occupied[lane] ?? null, start, end)) {
      lane = 0
      while (laneOverlaps(occupied[lane] ?? null, start, end)) lane++
    }
    const interval = { ...edge, start, end, lane }
    occupied[lane] = insertLane(occupied[lane] ?? null, interval)
    intervals.push(interval)
  }
  const sorted = [...intervals].sort(
    (a, b) => a.start - b.start || a.end - b.end || a.key.localeCompare(b.key),
  )
  return {
    intervals,
    tree: intervalTree(sorted),
    laneCount: Math.max(1, occupied.length),
    ranks,
    occupancy: occupied,
  }
}
/**
 * O(log E + returned geometry) interval query, including two offscreen
 * endpoints.
 */
export function crossingRails(
  lanes: CausalLanes,
  start: number,
  end = start,
): RailInterval[] {
  const result: RailInterval[] = [],
    stack = [lanes.tree]
  while (stack.length) {
    const node = stack.pop()
    if (!node || node.max < start) continue
    if (node.left) stack.push(node.left)
    if (node.edge.start <= end && node.edge.end >= start) result.push(node.edge)
    if (node.edge.start <= end && node.right) stack.push(node.right)
  }
  return result
}

/** Identity indexes retained between chunks; used only to certify safe appends. */
export function causalAppendIndex(graph: CausalGraph): CausalAppendIndex {
  const cached = builtIndexes.get(graph)
  if (cached) {
    builtIndexes.delete(graph)
    return cached
  }
  const frames: Index3 = new Map()
  const linkedFrames: Index2 = new Map()
  const spans: Index2 = new Map()
  let maxEvent: CausalEvent | undefined
  for (const event of graph.events.values()) {
    const r = event.record
    if (!maxEvent || compareEvent(event, maxEvent) > 0) maxEvent = event
    if (r.frameId !== undefined) {
      put3(frames, r.sourceId, r.traceId, r.frameId, event)
      put2(linkedFrames, r.traceId, r.frameId, event)
    }
    if (r.kind === 'span') put2(spans, r.traceId, r.spanId, event)
  }
  const missingFrames: Missing3 = new Map()
  const missingLinkedFrames: Missing2 = new Map()
  const missingSpans: Missing2 = new Map()
  for (const [key, items] of graph.boundaries) {
    if (items.length === 0) continue
    const event = graph.events.get(key)
    if (!event) continue
    const r = event.record
    const hasLinks = r.links.length > 0
    for (let j = 0; j < r.causeIds.length; j++) {
      const id = r.causeIds[j]!
      if (hasLinks && hasLinkedCause(r, id)) continue
      if (!has3(frames, r.sourceId, r.traceId, id))
        addMissing3(missingFrames, r.sourceId, r.traceId, id)
    }
    for (let j = 0; j < r.links.length; j++) {
      const link = r.links[j]!
      if (link.reason !== 'computed.dependency') continue
      if (link.frameId) {
        let bucket = get2(linkedFrames, link.traceId, link.frameId)
        if (bucket !== undefined && link.spanId)
          bucket = filterBucketBySpan(bucket, link.spanId)
        if (bucket === undefined)
          addMissing2(missingLinkedFrames, link.traceId, link.frameId)
      } else {
        if (!has2(spans, link.traceId, link.spanId))
          addMissing2(missingSpans, link.traceId, link.spanId)
      }
    }
  }
  let nextComponentId = 0
  for (const id of graph.components.values())
    if (id >= nextComponentId) nextComponentId = id + 1
  const orderStarts = new Array<number>(graph.order.length)
  let orderMonotonic = true
  for (let i = 0; i < graph.order.length; i++) {
    const st = graph.events.get(graph.order[i]!)!.record.start
    if (i > 0 && st < orderStarts[i - 1]!) orderMonotonic = false
    orderStarts[i] = st
  }
  return {
    frames,
    linkedFrames,
    spans,
    missingFrames,
    missingLinkedFrames,
    missingSpans,
    maxEvent,
    nextComponentId,
    orderStarts,
    orderMonotonic,
    orderRanks: null,
  }
}

const resolveBatchEvent = (
  event: CausalEvent,
  index: CausalAppendIndex,
  extraFrames: Index3,
  extraLinked: Index2,
  extraSpans: Index2,
  extraMissingFrames: Missing3,
  extraMissingLinked: Missing2,
  extraMissingSpans: Missing2,
): { parents: readonly string[]; boundaries: readonly string[] } => {
  const r = event.record
  const causeIds = r.causeIds
  const links = r.links
  if (causeIds.length === 0 && links.length === 0) {
    return { parents: EMPTY_STRINGS, boundaries: EMPTY_STRINGS }
  }

  const useSet = causeIds.length + links.length > 8
  const foundSet = useSet ? new Set<string>() : null
  const foundList: string[] = []
  const missingSet = useSet ? new Set<string>() : null
  const missingList: string[] = []

  const addMissing = (detail: string) => {
    if (missingSet) {
      if (!missingSet.has(detail)) {
        missingSet.add(detail)
        missingList.push(detail)
      }
    } else if (!missingList.includes(detail)) {
      missingList.push(detail)
    }
  }

  const take = (
    bucket: EventBucket | undefined,
    description: string,
  ): boolean => {
    if (bucket === undefined) {
      addMissing(`Unavailable ${description}`)
      return true
    }
    if (Array.isArray(bucket)) {
      addMissing(`Ambiguous ${description}`)
      return false
    }
    if (bucket.key === event.key) addMissing('Self-link')
    else if (foundSet) {
      if (!foundSet.has(bucket.key)) {
        foundSet.add(bucket.key)
        foundList.push(bucket.key)
      }
    } else if (!foundList.includes(bucket.key)) {
      foundList.push(bucket.key)
    }
    return false
  }

  const hasLinks = links.length > 0
  for (let j = 0; j < causeIds.length; j++) {
    const id = causeIds[j]!
    if (hasLinks && hasLinkedCause(r, id)) continue
    const bucket = mergeBucket(
      get3(index.frames, r.sourceId, r.traceId, id),
      get3(extraFrames, r.sourceId, r.traceId, id),
    )
    if (take(bucket, `cause ${id}`))
      addMissing3(extraMissingFrames, r.sourceId, r.traceId, id)
  }
  for (let j = 0; j < links.length; j++) {
    const link = links[j]!
    if (link.reason !== 'computed.dependency') continue
    if (link.frameId) {
      let bucket = mergeBucket(
        get2(index.linkedFrames, link.traceId, link.frameId),
        get2(extraLinked, link.traceId, link.frameId),
      )
      if (bucket !== undefined && link.spanId)
        bucket = filterBucketBySpan(bucket, link.spanId)
      if (take(bucket, `dependency ${link.frameId}`))
        addMissing2(extraMissingLinked, link.traceId, link.frameId)
    } else {
      const bucket = mergeBucket(
        get2(index.spans, link.traceId, link.spanId),
        get2(extraSpans, link.traceId, link.spanId),
      )
      if (take(bucket, `dependency ${link.spanId}`))
        addMissing2(extraMissingSpans, link.traceId, link.spanId)
    }
  }

  return {
    parents: foundList.length > 0 ? foundList : EMPTY_STRINGS,
    boundaries: missingList.length > 0 ? missingList : EMPTY_STRINGS,
  }
}

/**
 * Certify timestamp-monotone tails whose new identities neither collide with
 * existing endpoints nor resolve earlier unavailable boundaries. Late
 * identities, edits and clock skew fall back to the complete build instead.
 */
export function appendCausalGraph(
  graph: CausalGraph,
  input: readonly CausalEvent[],
  index: CausalAppendIndex,
  mutate = false,
): CausalGraph | null {
  const extraFrames: Index3 = new Map()
  const extraLinked: Index2 = new Map()
  const extraSpans: Index2 = new Map()
  const extraMissingFrames: Missing3 = new Map()
  const extraMissingLinked: Missing2 = new Map()
  const extraMissingSpans: Missing2 = new Map()
  const seenKeys = new Set<string>()
  let maxEvent = index.maxEvent
  const newParents = new Array<readonly string[]>(input.length)
  const newBoundaries = new Array<readonly string[]>(input.length)
  const newEdges: CausalEdge[] = []
  const appendedKeys = new Array<string>(input.length)

  for (let i = 0; i < input.length; i++) {
    const event = input[i]!
    const r = event.record
    if (
      graph.events.has(event.key) ||
      seenKeys.has(event.key) ||
      (maxEvent && compareEvent(event, maxEvent) <= 0)
    )
      return null

    if (r.frameId !== undefined) {
      if (
        has3(index.frames, r.sourceId, r.traceId, r.frameId) ||
        has3(extraFrames, r.sourceId, r.traceId, r.frameId) ||
        hasMissing3(index.missingFrames, r.sourceId, r.traceId, r.frameId) ||
        hasMissing3(extraMissingFrames, r.sourceId, r.traceId, r.frameId) ||
        has2(index.linkedFrames, r.traceId, r.frameId) ||
        has2(extraLinked, r.traceId, r.frameId) ||
        hasMissing2(index.missingLinkedFrames, r.traceId, r.frameId) ||
        hasMissing2(extraMissingLinked, r.traceId, r.frameId)
      )
        return null
      put3(extraFrames, r.sourceId, r.traceId, r.frameId, event)
      put2(extraLinked, r.traceId, r.frameId, event)
    }
    if (r.kind === 'span') {
      if (
        has2(index.spans, r.traceId, r.spanId) ||
        has2(extraSpans, r.traceId, r.spanId) ||
        hasMissing2(index.missingSpans, r.traceId, r.spanId) ||
        hasMissing2(extraMissingSpans, r.traceId, r.spanId)
      )
        return null
      put2(extraSpans, r.traceId, r.spanId, event)
    }

    seenKeys.add(event.key)
    appendedKeys[i] = event.key

    const resolved = resolveBatchEvent(
      event,
      index,
      extraFrames,
      extraLinked,
      extraSpans,
      extraMissingFrames,
      extraMissingLinked,
      extraMissingSpans,
    )
    newParents[i] = resolved.parents
    newBoundaries[i] = resolved.boundaries
    for (let j = 0; j < resolved.parents.length; j++) {
      const from = resolved.parents[j]!
      newEdges.push({
        key: edgeKey(from, event.key),
        from,
        to: event.key,
        hidden: EMPTY_STRINGS,
        cyclic: false,
      })
    }
    maxEvent = event
  }

  mergeIndex3(index.frames, extraFrames)
  mergeIndex2(index.linkedFrames, extraLinked)
  mergeIndex2(index.spans, extraSpans)
  mergeMissing3(index.missingFrames, extraMissingFrames)
  mergeMissing2(index.missingLinkedFrames, extraMissingLinked)
  mergeMissing2(index.missingSpans, extraMissingSpans)
  index.maxEvent = maxEvent
  const baseComponentId = index.nextComponentId
  index.nextComponentId += input.length

  const events = mutate
    ? (graph.events as Map<string, CausalEvent>)
    : new Map(graph.events)
  const parents = mutate
    ? (graph.parents as Map<string, readonly string[]>)
    : new Map(graph.parents)
  const boundaries = mutate
    ? (graph.boundaries as Map<string, readonly string[]>)
    : new Map(graph.boundaries)
  const components = mutate
    ? (graph.components as Map<string, number>)
    : new Map(graph.components)
  const order = mutate ? (graph.order as string[]) : graph.order.slice()
  const edges = mutate ? (graph.edges as CausalEdge[]) : graph.edges.slice()

  const orderStarts = index.orderStarts
  const orderRanks = index.orderRanks
  for (let i = 0; i < input.length; i++) {
    const event = input[i]!
    const key = event.key
    events.set(key, event)
    parents.set(key, newParents[i]!)
    boundaries.set(key, newBoundaries[i]!)
    components.set(key, baseComponentId + i)
    const rank = order.length
    const st = event.record.start
    if (rank > 0 && st < orderStarts[rank - 1]!) index.orderMonotonic = false
    order.push(key)
    orderStarts.push(st)
    if (orderRanks) orderRanks.set(key, rank)
  }
  for (let i = 0; i < newEdges.length; i++) edges.push(newEdges[i]!)

  return {
    events,
    parents,
    boundaries,
    edges,
    order,
    cyclic: graph.cyclic,
    components,
    identity: {},
    tailOf: graph.identity,
    appended: appendedKeys,
    appendedEdges: newEdges,
  }
}

/**
 * Incrementally insert sink events (such as completed async spans whose
 * startTimeMs precedes later spans) into an acyclic graph while preserving
 * exact Kahn min-heap order. Falls back to `null` when cycles, identity
 * collisions, or late resolutions of earlier missing boundaries occur.
 */
export function insertCausalGraph(
  graph: CausalGraph,
  input: readonly CausalEvent[],
  index: CausalAppendIndex,
  mutate = false,
): CausalGraph | null {
  const m = input.length
  if (m === 0 || graph.cyclic.size > 0) return null

  const extraFrames: Index3 = new Map()
  const extraLinked: Index2 = new Map()
  const extraSpans: Index2 = new Map()
  const extraMissingFrames: Missing3 = new Map()
  const extraMissingLinked: Missing2 = new Map()
  const extraMissingSpans: Missing2 = new Map()
  const batchIdxByKey = new Map<string, number>()

  for (let i = 0; i < m; i++) {
    const event = input[i]!
    const r = event.record
    if (graph.events.has(event.key) || batchIdxByKey.has(event.key)) return null

    if (r.frameId !== undefined) {
      if (
        has3(index.frames, r.sourceId, r.traceId, r.frameId) ||
        has3(extraFrames, r.sourceId, r.traceId, r.frameId) ||
        hasMissing3(index.missingFrames, r.sourceId, r.traceId, r.frameId) ||
        has2(index.linkedFrames, r.traceId, r.frameId) ||
        has2(extraLinked, r.traceId, r.frameId) ||
        hasMissing2(index.missingLinkedFrames, r.traceId, r.frameId)
      )
        return null
      put3(extraFrames, r.sourceId, r.traceId, r.frameId, event)
      put2(extraLinked, r.traceId, r.frameId, event)
    }
    if (r.kind === 'span') {
      if (
        has2(index.spans, r.traceId, r.spanId) ||
        has2(extraSpans, r.traceId, r.spanId) ||
        hasMissing2(index.missingSpans, r.traceId, r.spanId)
      )
        return null
      put2(extraSpans, r.traceId, r.spanId, event)
    }
    batchIdxByKey.set(event.key, i)
  }

  const newParents = new Array<readonly string[]>(m)
  const newBoundaries = new Array<readonly string[]>(m)
  const indegree = new Int32Array(m)
  const batchChildren: (number[] | null)[] = new Array(m).fill(null)

  for (let i = 0; i < m; i++) {
    const event = input[i]!
    const resolved = resolveBatchEvent(
      event,
      index,
      extraFrames,
      extraLinked,
      extraSpans,
      extraMissingFrames,
      extraMissingLinked,
      extraMissingSpans,
    )
    newParents[i] = resolved.parents
    newBoundaries[i] = resolved.boundaries
    for (let j = 0; j < resolved.parents.length; j++) {
      const pIdx = batchIdxByKey.get(resolved.parents[j]!)
      if (pIdx !== undefined) {
        indegree[i]!++
        let kids = batchChildren[pIdx]
        if (!kids) batchChildren[pIdx] = kids = []
        kids.push(i)
      }
    }
  }

  // Kahn topological order of the batch ensures each event is a sink relative
  // to the existing graph plus all previously inserted batch events.
  const kahnOrder = new Int32Array(m)
  let kahnLen = 0
  const heap = new Int32Array(m)
  let heapSize = 0
  const lessBatch = (a: number, b: number) =>
    compareEvent(input[a]!, input[b]!) < 0
  const pushBatch = (value: number) => {
    let i = heapSize++
    heap[i] = value
    while (i > 0) {
      const p = (i - 1) >> 1
      const pv = heap[p]!
      if (!lessBatch(value, pv)) break
      heap[i] = pv
      i = p
    }
    heap[i] = value
  }
  const popBatch = () => {
    const first = heap[0]!
    const tail = heap[--heapSize]!
    if (heapSize > 0) {
      let i = 0
      while (true) {
        let child = i * 2 + 1
        if (child >= heapSize) break
        if (child + 1 < heapSize && lessBatch(heap[child + 1]!, heap[child]!))
          child++
        const cv = heap[child]!
        if (!lessBatch(cv, tail)) break
        heap[i] = cv
        i = child
      }
      heap[i] = tail
    }
    return first
  }
  for (let i = 0; i < m; i++) if (indegree[i] === 0) pushBatch(i)
  while (heapSize > 0) {
    const u = popBatch()
    kahnOrder[kahnLen++] = u
    const kids = batchChildren[u]
    if (kids) {
      for (let j = 0; j < kids.length; j++) {
        const child = kids[j]!
        if (--indegree[child]! === 0) pushBatch(child)
      }
    }
  }
  if (kahnLen !== m) return null

  mergeIndex3(index.frames, extraFrames)
  mergeIndex2(index.linkedFrames, extraLinked)
  mergeIndex2(index.spans, extraSpans)
  mergeMissing3(index.missingFrames, extraMissingFrames)
  mergeMissing2(index.missingLinkedFrames, extraMissingLinked)
  mergeMissing2(index.missingSpans, extraMissingSpans)

  const events = mutate
    ? (graph.events as Map<string, CausalEvent>)
    : new Map(graph.events)
  const parents = mutate
    ? (graph.parents as Map<string, readonly string[]>)
    : new Map(graph.parents)
  const boundaries = mutate
    ? (graph.boundaries as Map<string, readonly string[]>)
    : new Map(graph.boundaries)
  const components = mutate
    ? (graph.components as Map<string, number>)
    : new Map(graph.components)
  const order = mutate ? (graph.order as string[]) : graph.order.slice()
  const edges = mutate ? (graph.edges as CausalEdge[]) : graph.edges.slice()

  let orderRanks = index.orderRanks
  if (!orderRanks) {
    orderRanks = new Map<string, number>()
    for (let i = 0; i < order.length; i++) orderRanks.set(order[i]!, i)
    index.orderRanks = orderRanks
  }
  const orderStarts = index.orderStarts
  const baseComponentId = index.nextComponentId
  index.nextComponentId += m

  let allAtTail = true
  const appendedKeys = new Array<string>(m)
  const newEdges: CausalEdge[] = []
  const insertions = new Array<CausalOrderInsertion>(m)

  for (let step = 0; step < m; step++) {
    const idx = kahnOrder[step]!
    const event = input[idx]!
    const key = event.key
    const ps = newParents[idx]!
    appendedKeys[step] = key

    let rMax = -1
    for (let j = 0; j < ps.length; j++) {
      const rank = orderRanks.get(ps[j]!)!
      if (rank > rMax) rMax = rank
    }

    const eStart = event.record.start
    let pos = rMax + 1
    if (index.orderMonotonic && pos < order.length) {
      let lo = pos
      let hi = order.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (orderStarts[mid]! < eStart) lo = mid + 1
        else hi = mid
      }
      pos = lo
    }
    while (pos < order.length) {
      const os = orderStarts[pos]!
      if (os > eStart) break
      if (os === eStart && compareEvent(events.get(order[pos]!)!, event) > 0)
        break
      pos++
    }

    const after = pos > 0 ? order[pos - 1]! : null
    insertions[step] = { key, after }
    if (pos === order.length) {
      if (pos > 0 && eStart < orderStarts[pos - 1]!)
        index.orderMonotonic = false
      order.push(key)
      orderStarts.push(eStart)
      orderRanks.set(key, pos)
    } else {
      allAtTail = false
      if (
        (pos > 0 && eStart < orderStarts[pos - 1]!) ||
        eStart > orderStarts[pos]!
      )
        index.orderMonotonic = false
      order.splice(pos, 0, key)
      orderStarts.splice(pos, 0, eStart)
      for (let k = pos; k < order.length; k++) orderRanks.set(order[k]!, k)
    }

    events.set(key, event)
    parents.set(key, ps)
    boundaries.set(key, newBoundaries[idx]!)
    components.set(key, baseComponentId + step)
    if (!index.maxEvent || compareEvent(event, index.maxEvent) > 0)
      index.maxEvent = event

    for (let j = 0; j < ps.length; j++) {
      const from = ps[j]!
      const edge: CausalEdge = {
        key: edgeKey(from, key),
        from,
        to: key,
        hidden: EMPTY_STRINGS,
        cyclic: false,
      }
      newEdges.push(edge)
      edges.push(edge)
    }
  }

  return {
    events,
    parents,
    boundaries,
    edges,
    order,
    cyclic: graph.cyclic,
    components,
    identity: {},
    ...(allAtTail ? { tailOf: graph.identity } : { patchOf: graph.identity }),
    appended: appendedKeys,
    appendedEdges: newEdges,
    insertions,
  }
}

// Copy-on-write augmented AVL paths retain prior semantic lane snapshots.
const refreshInterval = (node: IntervalNode): IntervalNode => ({
  ...node,
  height: 1 + Math.max(node.left?.height ?? 0, node.right?.height ?? 0),
  max: Math.max(node.edge.end, node.left?.max ?? -1, node.right?.max ?? -1),
})
const rotateIntervalLeft = (node: IntervalNode): IntervalNode => {
  const root = node.right!
  return refreshInterval({
    ...root,
    left: refreshInterval({ ...node, right: root.left }),
  })
}
const rotateIntervalRight = (node: IntervalNode): IntervalNode => {
  const root = node.left!
  return refreshInterval({
    ...root,
    right: refreshInterval({ ...node, left: root.right }),
  })
}
const compareInterval = (a: RailInterval, b: RailInterval) =>
  a.start - b.start || a.end - b.end || a.key.localeCompare(b.key)
function insertInterval(
  node: IntervalNode | null,
  edge: RailInterval,
): IntervalNode {
  if (!node) return { edge, left: null, right: null, max: edge.end, height: 1 }
  let result = refreshInterval(
    compareInterval(edge, node.edge) < 0
      ? { ...node, left: insertInterval(node.left, edge) }
      : { ...node, right: insertInterval(node.right, edge) },
  )
  if ((result.left?.height ?? 0) - (result.right?.height ?? 0) > 1) {
    if (compareInterval(edge, result.left!.edge) >= 0)
      result = { ...result, left: rotateIntervalLeft(result.left!) }
    return rotateIntervalRight(result)
  }
  if ((result.right?.height ?? 0) - (result.left?.height ?? 0) > 1) {
    if (compareInterval(edge, result.right!.edge) < 0)
      result = { ...result, right: rotateIntervalRight(result.right!) }
    return rotateIntervalLeft(result)
  }
  return result
}

/** Certified tail geometry: retain existing lanes and index only new edges. */
export function appendCausalLanes(
  previous: CausalLanes,
  keys: readonly string[],
  edges: readonly CausalEdge[],
  mutate = false,
): CausalLanes {
  const ranks = mutate
    ? (previous.ranks as Map<string, number>)
    : new Map(previous.ranks)
  const occupancy = mutate
    ? (previous.occupancy as Array<LaneNode | null>)
    : [...previous.occupancy]
  const intervals = mutate
    ? (previous.intervals as RailInterval[])
    : previous.intervals.slice()
  for (let i = 0; i < keys.length; i++) ranks.set(keys[i]!, ranks.size)
  let tree = previous.tree
  const orderedEdges =
    edges.length > 1
      ? [...edges].sort((a, b) => a.key.localeCompare(b.key))
      : edges
  for (let i = 0; i < orderedEdges.length; i++) {
    const edge = orderedEdges[i]!
    const a = ranks.get(edge.from),
      b = ranks.get(edge.to)
    if (a === undefined || b === undefined || a === b) continue
    const start = Math.min(a, b),
      end = Math.max(a, b)
    let lane = 0
    while (laneOverlaps(occupancy[lane] ?? null, start, end)) lane++
    const interval = { ...edge, start, end, lane }
    occupancy[lane] = insertLane(occupancy[lane] ?? null, interval)
    tree = insertInterval(tree, interval)
    intervals.push(interval)
  }
  return {
    ranks,
    occupancy,
    tree,
    intervals,
    laneCount: Math.max(1, occupancy.length),
  }
}

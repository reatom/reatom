import {
  action,
  atom,
  changesSince,
  computed,
  effect,
  isAbort,
  peek,
  reatomBoolean,
  reatomFilter,
  reatomLinkedList,
  reatomVirtual,
  withListLoading,
  wrap,
  type Atom,
  type Computed,
  type LLNode,
  type ListPagination,
} from '@reatom/core'

import { barGeometry, type GanttTime } from '../gantt'
import { adminRecordSpanKey } from '../gantt/records'
import { inProgressRecord } from '../otlp/inProgress'
import {
  LOCAL_VALUES,
  type AdminRecord,
  type reatomOtlpStore,
} from '../otlp/ingest'
import {
  appendCausalBusLayout,
  appendCausalBusProjection,
  groupCausalBuses,
  layoutCausalBuses,
  type CausalBusLayout,
  type CausalBusProjection,
} from './buses'
import {
  appendCausalGraph,
  appendCausalLanes,
  buildCausalGraph,
  causalAppendIndex,
  insertCausalGraph,
  layoutCausalLanes,
  projectCausalEdges,
  projectCausalEdgesForTargets,
  type CausalEdge,
  type CausalEvent,
  type CausalGraph,
  type CausalLanes,
} from './graph'

export const CAUSAL_ROW_HEIGHT = 26

export interface TimelineRow {
  key: string
  ordinal: number
  record: Atom<AdminRecord>
  synthetic: Atom<boolean>
}
export type TimelineSection = 'graph' | 'logs' | 'time'
export interface CausalTimelineOptions {
  store: ReturnType<typeof reatomOtlpStore>
  pagination?: ListPagination<AdminRecord, string> | null
  paginationActive?: Atom<boolean>
  predicate: Computed<(record: AdminRecord) => boolean>
  scope: Computed<((record: AdminRecord) => boolean) | null>
  follow: Atom<boolean>
  now: Atom<number>
  live?: Computed<boolean>
  selected: Computed<AdminRecord | null>
  select(record: AdminRecord): void
  replaceSelection(previous: AdminRecord, next: AdminRecord): void
}

export interface CausalRelations {
  incoming: ReadonlyMap<string, readonly CausalEdge[]>
  outgoing: ReadonlyMap<string, readonly CausalEdge[]>
  edgeByKey: ReadonlyMap<string, CausalEdge>
  inScope: ReadonlySet<string>
  boundaries: ReadonlyMap<string, readonly string[]>
  excludedIncoming: ReadonlyMap<string, number>
  excludedOutgoing: ReadonlyMap<string, number>
}

export interface CausalSelectionChain {
  chosen: string | undefined
  ancestors: ReadonlySet<string>
  descendants: ReadonlySet<string>
  /** Directed ancestors and descendants, excluding the chosen event itself. */
  related: ReadonlySet<string>
  ancestorEdgeKeys: ReadonlySet<string>
  descendantEdgeKeys: ReadonlySet<string>
  edgeKeys: ReadonlySet<string>
  edges: ReadonlyMap<string, CausalEdge>
  /** Test a canonical projected relation without allocating its bus layout. */
  includesProjected(edge: CausalEdge): boolean
}

const snapshot = (record: AdminRecord): AdminRecord => {
  const copy = {} as Record<string, unknown>
  const keys = Object.keys(record)
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!
    copy[key] = (record as unknown as Record<string, unknown>)[key]
  }
  const out = copy as unknown as AdminRecord
  if (record[LOCAL_VALUES]) out[LOCAL_VALUES] = record[LOCAL_VALUES]
  return out
}

const aliasFrameKey = (record: AdminRecord) => {
  const label = record.atomName ?? record.name
  return `${record.sourceId.length}:${record.sourceId}:${record.traceId.length}:${record.traceId}:${record.frameId!.length}:${record.frameId!}:${label.length}:${label}:${record.reatomKind!}`
}

const sameTopology = (before: AdminRecord, next: AdminRecord): boolean => {
  if (
    before.id !== next.id ||
    before.sourceId !== next.sourceId ||
    before.kind !== next.kind ||
    before.traceId !== next.traceId ||
    before.spanId !== next.spanId ||
    before.frameId !== next.frameId ||
    before.start !== next.start ||
    before.name !== next.name ||
    before.causeIds.length !== next.causeIds.length ||
    before.links.length !== next.links.length
  )
    return false
  for (let i = 0; i < before.causeIds.length; i++)
    if (before.causeIds[i] !== next.causeIds[i]) return false
  for (let i = 0; i < before.links.length; i++) {
    const a = before.links[i]!,
      b = next.links[i]!
    if (
      a.traceId !== b.traceId ||
      a.spanId !== b.spanId ||
      a.reason !== b.reason ||
      a.frameId !== b.frameId
    )
      return false
  }
  return true
}

const MAX_INCREMENTAL_EDITS = 128

/** Admin-owned ordering: raw capture order remains untouched. */
export function reatomCausalTimeline(
  options: CausalTimelineOptions,
  name = '_Admin.causal',
) {
  const ordered = reatomLinkedList((row: TimelineRow) => row, `${name}.ordered`)
  const graph = atom<CausalGraph>(buildCausalGraph([]), `${name}.graph`)
  const unseen = atom(0, `${name}.unseen`)
  const contentRevision = atom(0, `${name}.contentRevision`)
  const privateState = atom(
    () => ({
      byRaw: new WeakMap<AdminRecord, LLNode<TimelineRow>>(),
      raws: new Map<LLNode<TimelineRow>, Set<AdminRecord>>(),
      bySpan: new Map<string, LLNode<TimelineRow>>(),
      byFrame: new Map<string, LLNode<TimelineRow> | null>(),
      byId: new Map<string, LLNode<TimelineRow>>(),
      byKey: new Map<string, LLNode<TimelineRow>>(),
      handles: new Set<LLNode<TimelineRow>>(),
      logs: new Map<string, AdminRecord[]>(),
      sourceVersion: -1,
      sourceTail: null as LLNode<AdminRecord> | null,
      sourceEpoch: -1,
      contentVersion: -1,
      epoch: 0,
      ordinal: 0,
      appendIndex: causalAppendIndex(buildCausalGraph([])),
      appendCount: 0,
      rebuildCount: 0,
    }),
    `${name}._state`,
  )
  const prepared = computed(() => {
    const test = options.predicate(),
      scope = options.scope()
    contentRevision()
    return (row: LLNode<TimelineRow>) => {
      const record = row.record()
      if (row.synthetic())
        return (privateState().logs.get(adminRecordSpanKey(record)) ?? []).some(
          (log) => (!scope || scope(log)) && test(log),
        )
      return (!scope || scope(record)) && test(record)
    }
  }, `${name}.predicate`)
  const visible = reatomFilter(ordered, prepared, `${name}.visible`)
  const rangeCache = atom(
    () => ({ version: -1, content: -1, value: null as GanttTime | null }),
    `${name}._range`,
  )
  const range = computed(() => {
    const source = visible(),
      revision = contentRevision(),
      cache = rangeCache()
    if (cache.version === source.version && cache.content === revision)
      return cache.value
    const changes =
      cache.content === revision ? changesSince(cache.version, source) : null
    const tail = !!changes?.every((change) => change.kind === 'insert')
    let value = tail ? cache.value : null
    const take = (row: TimelineRow) => {
      const record = peek(row.record),
        end = record.end ?? record.start
      value = value
        ? {
            start: Math.min(value.start, record.start),
            end: Math.max(value.end, end),
          }
        : { start: record.start, end }
    }
    if (tail)
      for (const change of changes!) {
        if (change.kind === 'insert') for (const row of change.nodes) take(row)
      }
    else
      for (
        let row = source.head;
        row;
        row = row[source.LL_NEXT] as LLNode<TimelineRow> | null
      )
        take(row)
    cache.version = source.version
    cache.content = revision
    return (cache.value = value)
  }, `${name}.range`)
  const timeWindow = atom<GanttTime | null>(null, `${name}.timeWindow`)
  const pendingCache = atom(
    () => ({ version: -1, content: -1, value: 0 }),
    `${name}._pending`,
  )
  const pending = computed(() => {
    const source = visible(),
      revision = contentRevision(),
      cache = pendingCache()
    if (cache.version === source.version && cache.content === revision)
      return cache.value
    const changes =
      cache.content === revision ? changesSince(cache.version, source) : null
    const tail = !!changes?.every((change) => change.kind === 'insert')
    let value = tail ? cache.value : 0
    if (tail)
      for (const change of changes!) {
        if (change.kind === 'insert')
          for (const row of change.nodes) value += Number(peek(row.synthetic))
      }
    else
      for (
        let row = source.head;
        row;
        row = row[source.LL_NEXT] as LLNode<TimelineRow> | null
      )
        value += Number(peek(row.synthetic))
    cache.version = source.version
    cache.content = revision
    return (cache.value = value)
  }, `${name}.pending`)
  const visibleTime = computed(() => {
    const manual = timeWindow()
    if (manual) return manual
    const time = range()
    if (!time) return null
    const end =
      pending() && (options.live?.() ?? true)
        ? Math.max(time.end, options.now())
        : time.end
    return { start: time.start, end: Math.max(time.start + 1, end) }
  }, `${name}.visibleTime`)
  const sections = {
    graph: reatomBoolean(true, `${name}.graphVisible`),
    logs: reatomBoolean(true, `${name}.logsVisible`),
    time: reatomBoolean(false, `${name}.timeVisible`),
  }
  /**
   * Records gain more vertical space when Time is hidden. Other modes stay
   * compact.
   */
  const rowHeight = computed(
    () => (sections.logs() && !sections.time() ? 36 : CAUSAL_ROW_HEIGHT),
    `${name}.rowHeight`,
  )
  const virtual = reatomVirtual(
    visible,
    { itemSize: rowHeight, overscan: 6, stickToEnd: options.follow },
    `${name}.virtual`,
  )
  const pagination = options.pagination
  const loadingSource = pagination
    ? Object.assign(
        computed(() => {
          const state = pagination()
          return !options.paginationActive || options.paginationActive()
            ? state
            : { ...state, initialized: false, before: null, after: null }
        }, `${name}.loadingSource`),
        {
          before: pagination.before,
          after: pagination.after,
          seek: pagination.seek,
        },
      )
    : null
  const loading = loadingSource
    ? virtual.extend(withListLoading(loadingSource)).loading
    : null
  const widths = {
    graph: atom(116, `${name}.graphWidth`),
    logs: atom(300, `${name}.logsWidth`),
    time: atom(420, `${name}.timeWidth`),
  }
  const toggleSection = action((section: TimelineSection) => {
    const active = (Object.keys(sections) as TimelineSection[]).filter((key) =>
      sections[key](),
    )
    if (sections[section]() && active.length === 1) return
    const height = rowHeight()
    const offset = virtual.scrollOffset()
    const following = virtual.stickToEnd()
    sections[section].toggle()
    // Density is an explicit navigation change: keep the first visible row
    // and its inset using the virtualizer's public scrolling API.
    const nextHeight = rowHeight()
    if (!following && nextHeight !== height) {
      virtual.scrollTo(
        Math.floor(offset / height) * nextHeight +
          Math.min(offset % height, nextHeight - 1),
      )
    }
  }, `${name}.toggleSection`)
  const resizeSection = action(
    (section: TimelineSection, width: number) =>
      widths[section].set(
        Math.max(
          section === 'graph' ? 60 : 160,
          Math.min(2000, Math.round(width)),
        ),
      ),
    `${name}.resizeSection`,
  )
  const relationshipDirection = atom<'causes' | 'effects'>(
    'causes',
    `${name}.relationshipDirection`,
  )
  const tracedEdgeKey = atom<string | null>(null, `${name}.tracedEdgeKey`)
  const busTrackBudget = atom(4, `${name}.busTrackBudget`)
  const scopedGraphCache = atom(
    () => ({
      rawIdentity: null as object | null,
      test: null as ((record: AdminRecord) => boolean) | null,
      inScope: new Set<string>(),
      sources: new Map<string, string>(),
    }),
    `${name}._scopedGraph`,
  )
  const scopedGraph = computed(() => {
    const raw = graph(),
      test = options.scope(),
      cache = scopedGraphCache()
    if (
      cache.rawIdentity !== null &&
      (cache.rawIdentity === raw.tailOf || cache.rawIdentity === raw.patchOf) &&
      cache.test === test &&
      raw.appended
    ) {
      for (let i = 0; i < raw.appended.length; i++) {
        const key = raw.appended[i]!
        const event = raw.events.get(key)!
        cache.sources.set(key, event.record.sourceId)
        if (!test || test(event.record)) cache.inScope.add(key)
      }
      cache.rawIdentity = raw.identity
      return { raw, test, inScope: cache.inScope, sources: cache.sources }
    }
    const inScope = new Set<string>(),
      sources = new Map<string, string>()
    for (const [key, event] of raw.events) {
      sources.set(key, event.record.sourceId)
      if (!test || test(event.record)) inScope.add(key)
    }
    cache.rawIdentity = raw.identity
    cache.test = test
    cache.inScope = inScope
    cache.sources = sources
    return { raw, test, inScope, sources }
  }, `${name}.scopedGraph`)
  type ProjectedSnapshot = {
    identity: object
    patchFrom?: object
    keys: readonly string[]
    sources: ReadonlyMap<string, string>
    edges: readonly CausalEdge[]
    boundaries: ReadonlyMap<string, readonly string[]>
    addedKeys?: readonly string[]
    addedEdges?: readonly CausalEdge[]
    insertedFinalRanks?: readonly number[]
  }
  const projectedCache = atom(
    () => ({
      rawIdentity: null as object | null,
      test: null as ((record: AdminRecord) => boolean) | null,
      visibleVersion: -1,
      visibleTail: null as LLNode<TimelineRow> | null,
      allVisible: false,
      keys: [] as string[],
      visibleSet: new Set<string>(),
      edges: [] as CausalEdge[],
      boundaries: new Map<string, readonly string[]>(),
      result: null as ProjectedSnapshot | null,
    }),
    `${name}._projected`,
  )
  const projected = computed((): ProjectedSnapshot => {
    const { raw, test, inScope, sources } = scopedGraph(),
      state = visible(),
      cache = projectedCache()
    if (
      cache.result !== null &&
      cache.rawIdentity !== null &&
      (cache.rawIdentity === raw.tailOf || cache.rawIdentity === raw.patchOf) &&
      cache.test === test
    ) {
      const changes = changesSince(cache.visibleVersion, state)
      let tail = cache.visibleTail
      let insertsOnly = !!changes
      let tailOnly = insertsOnly
      if (changes) {
        for (let i = 0; i < changes.length; i++) {
          const change = changes[i]!
          if (change.kind !== 'insert') {
            insertsOnly = false
            tailOnly = false
            break
          }
          if (change.after !== tail) {
            tailOnly = false
          } else if (change.nodes.length) {
            tail = change.nodes[change.nodes.length - 1]!
          }
        }
      }
      if (insertsOnly) {
        const addedKeys: string[] = []
        for (let i = 0; i < changes!.length; i++) {
          const change = changes![i]!
          if (change.kind === 'insert') {
            for (let j = 0; j < change.nodes.length; j++)
              addedKeys.push(change.nodes[j]!.key)
          }
        }
        if (addedKeys.length === 0) {
          cache.rawIdentity = raw.identity
          cache.visibleVersion = state.version
          cache.visibleTail = state.tail
          return cache.result
        }
        const nowAllVisible =
          state.size === raw.events.size && inScope.size === raw.events.size
        if ((cache.allVisible && nowAllVisible) || !cache.allVisible) {
          const prevResult = cache.result
          let insertedFinalRanks: number[] | undefined
          let canPatchBuses = true
          if (tailOnly) {
            for (let i = 0; i < addedKeys.length; i++)
              cache.keys.push(addedKeys[i]!)
          } else if (changes!.length <= 64) {
            let minAffected = cache.keys.length
            for (let i = 0; i < changes!.length; i++) {
              const change = changes![i]!
              if (change.kind !== 'insert' || change.nodes.length === 0)
                continue
              const pos =
                change.after === null
                  ? 0
                  : cache.keys.lastIndexOf(change.after.key) + 1
              if (pos < minAffected) minAffected = pos
              if (pos === cache.keys.length) {
                for (let j = 0; j < change.nodes.length; j++)
                  cache.keys.push(change.nodes[j]!.key)
              } else {
                const batchKeys = new Array<string>(change.nodes.length)
                for (let j = 0; j < change.nodes.length; j++)
                  batchKeys[j] = change.nodes[j]!.key
                cache.keys.splice(pos, 0, ...batchKeys)
              }
            }
            if (cache.keys.length - minAffected <= 512) {
              const addedSet = new Set(addedKeys)
              insertedFinalRanks = []
              for (let i = minAffected; i < cache.keys.length; i++) {
                if (addedSet.has(cache.keys[i]!)) insertedFinalRanks.push(i)
              }
            } else {
              canPatchBuses = false
            }
          } else {
            const rebuilt: string[] = []
            for (
              let row = state.head;
              row;
              row = row[state.LL_NEXT] as LLNode<TimelineRow> | null
            )
              rebuilt.push(row.key)
            cache.keys = rebuilt
            canPatchBuses = false
          }

          let addedEdges: readonly CausalEdge[]
          let edges: readonly CausalEdge[]
          let boundaries: ReadonlyMap<string, readonly string[]>
          if (cache.allVisible && nowAllVisible) {
            addedEdges = raw.appendedEdges ?? []
            edges = raw.edges
            boundaries = raw.boundaries
          } else {
            for (let i = 0; i < addedKeys.length; i++)
              cache.visibleSet.add(addedKeys[i]!)
            const prevEdgeCount = cache.edges.length
            projectCausalEdgesForTargets(
              raw,
              addedKeys,
              cache.visibleSet,
              inScope,
              cache.edges,
              cache.boundaries,
            )
            addedEdges =
              cache.edges.length > prevEdgeCount
                ? cache.edges.slice(prevEdgeCount)
                : []
            edges = cache.edges
            boundaries = cache.boundaries
          }
          cache.rawIdentity = raw.identity
          cache.visibleVersion = state.version
          cache.visibleTail = state.tail
          return (cache.result = {
            identity: {},
            ...(canPatchBuses
              ? {
                  patchFrom: prevResult.identity,
                  addedKeys,
                  addedEdges,
                  ...(insertedFinalRanks ? { insertedFinalRanks } : {}),
                }
              : {}),
            keys: cache.keys,
            sources,
            edges,
            boundaries,
          })
        }
      }
    }
    const keys: string[] = []
    for (
      let row = state.head;
      row;
      row = row[state.LL_NEXT] as LLNode<TimelineRow> | null
    )
      keys.push(row.key)
    const allVisible =
      state.size === raw.events.size && inScope.size === raw.events.size
    cache.rawIdentity = raw.identity
    cache.test = test
    cache.visibleVersion = state.version
    cache.visibleTail = state.tail
    cache.allVisible = allVisible
    cache.keys = keys
    if (allVisible) {
      cache.visibleSet = new Set()
      cache.edges = []
      cache.boundaries = new Map()
      return (cache.result = {
        identity: {},
        keys,
        sources,
        edges: raw.edges,
        boundaries: raw.boundaries,
      })
    }
    const visibleSet = new Set(keys)
    const projection = projectCausalEdges(raw, visibleSet, inScope)
    cache.visibleSet = visibleSet
    cache.edges = projection.edges
    cache.boundaries = projection.boundaries
    return (cache.result = { identity: {}, keys, sources, ...projection })
  }, `${name}.projected`)
  const busProjectionCache = atom(
    () => ({
      projIdentity: null as object | null,
      projection: null as CausalBusProjection | null,
    }),
    `${name}._busProjection`,
  )
  const busProjection = computed(() => {
    const proj = projected(),
      cache = busProjectionCache()
    if (
      cache.projection !== null &&
      cache.projIdentity !== null &&
      cache.projIdentity === proj.patchFrom &&
      proj.addedKeys &&
      proj.addedEdges
    ) {
      const next = appendCausalBusProjection(
        cache.projection,
        proj.keys,
        proj.addedKeys,
        proj.addedEdges,
        { sources: proj.sources, boundaries: proj.boundaries },
        true,
        proj.insertedFinalRanks,
      )
      if (next) {
        cache.projIdentity = proj.identity
        return (cache.projection = next)
      }
    }
    const rebuilt = groupCausalBuses(proj.keys, proj.edges, {
      sources: proj.sources,
      boundaries: proj.boundaries,
    })
    cache.projIdentity = proj.identity
    return (cache.projection = rebuilt)
  }, `${name}.busProjection`)
  const busLayoutsCache = atom(
    () => ({
      projection: null as CausalBusProjection | null,
      layouts: new Map<number, CausalBusLayout>(),
    }),
    `${name}._busLayouts`,
  )
  /** Width/selection changes do not traverse the evidence or regroup routes. */
  const buses = computed(() => {
    const budget = Math.max(0, Math.min(4, Math.floor(busTrackBudget()))),
      projection = busProjection(),
      cache = busLayoutsCache()
    if (cache.projection === projection) {
      const existing = cache.layouts.get(budget)
      if (existing) return existing
      const layout = layoutCausalBuses(projection, budget)
      cache.layouts.set(budget, layout)
      return layout
    }
    const prevLayout = cache.layouts.get(budget)
    const incremental = prevLayout
      ? appendCausalBusLayout(prevLayout, projection, budget, true)
      : null
    cache.layouts.clear()
    cache.projection = projection
    const layout = incremental ?? layoutCausalBuses(projection, budget)
    cache.layouts.set(budget, layout)
    return layout
  }, `${name}.buses`)
  const rawRelationsCache = atom(
    () => ({
      rawIdentity: null as object | null,
      test: null as ((record: AdminRecord) => boolean) | null,
      incoming: new Map<string, CausalEdge[]>(),
      outgoing: new Map<string, CausalEdge[]>(),
      edgeByKey: new Map<string, CausalEdge>(),
      excludedIncoming: new Map<string, number>(),
      excludedOutgoing: new Map<string, number>(),
    }),
    `${name}._rawRelations`,
  )
  /** Raw recorded neighbors within scope, including ordinary filter-hidden rows. */
  const rawRelations = computed((): CausalRelations => {
    const { raw, test, inScope } = scopedGraph(),
      cache = rawRelationsCache()
    const appendEdges = (
      edgeList: readonly CausalEdge[],
      incoming: Map<string, CausalEdge[]>,
      outgoing: Map<string, CausalEdge[]>,
      edgeByKey: Map<string, CausalEdge>,
      excludedIncoming: Map<string, number>,
      excludedOutgoing: Map<string, number>,
    ) => {
      for (let i = 0; i < edgeList.length; i++) {
        const edge = edgeList[i]!
        const from = inScope.has(edge.from),
          to = inScope.has(edge.to)
        if (from && to) {
          let inputs = incoming.get(edge.to)
          if (!inputs) incoming.set(edge.to, (inputs = []))
          inputs.push(edge)
          let outputs = outgoing.get(edge.from)
          if (!outputs) outgoing.set(edge.from, (outputs = []))
          outputs.push(edge)
          edgeByKey.set(edge.key, edge)
        } else {
          if (to)
            excludedIncoming.set(
              edge.to,
              (excludedIncoming.get(edge.to) ?? 0) + 1,
            )
          if (from)
            excludedOutgoing.set(
              edge.from,
              (excludedOutgoing.get(edge.from) ?? 0) + 1,
            )
        }
      }
    }
    if (
      cache.rawIdentity !== null &&
      (cache.rawIdentity === raw.tailOf || cache.rawIdentity === raw.patchOf) &&
      cache.test === test &&
      raw.appendedEdges
    ) {
      appendEdges(
        raw.appendedEdges,
        cache.incoming,
        cache.outgoing,
        cache.edgeByKey,
        cache.excludedIncoming,
        cache.excludedOutgoing,
      )
      cache.rawIdentity = raw.identity
      return {
        incoming: cache.incoming,
        outgoing: cache.outgoing,
        edgeByKey: cache.edgeByKey,
        inScope,
        boundaries: raw.boundaries,
        excludedIncoming: cache.excludedIncoming,
        excludedOutgoing: cache.excludedOutgoing,
      }
    }
    const incoming = new Map<string, CausalEdge[]>(),
      outgoing = new Map<string, CausalEdge[]>(),
      edgeByKey = new Map<string, CausalEdge>()
    const excludedIncoming = new Map<string, number>(),
      excludedOutgoing = new Map<string, number>()
    appendEdges(
      raw.edges,
      incoming,
      outgoing,
      edgeByKey,
      excludedIncoming,
      excludedOutgoing,
    )
    cache.rawIdentity = raw.identity
    cache.test = test
    cache.incoming = incoming
    cache.outgoing = outgoing
    cache.edgeByKey = edgeByKey
    cache.excludedIncoming = excludedIncoming
    cache.excludedOutgoing = excludedOutgoing
    return {
      incoming,
      outgoing,
      edgeByKey,
      inScope,
      boundaries: raw.boundaries,
      excludedIncoming,
      excludedOutgoing,
    }
  }, `${name}.rawRelations`)
  type LaneSnapshot = CausalLanes & {
    boundaries: ReadonlyMap<string, readonly string[]>
    raw: CausalGraph
    allVisible: boolean
  }
  const lanes = computed((previous?: LaneSnapshot): LaneSnapshot => {
    const raw = graph(),
      state = visible(),
      inScope = options.scope()
    if (
      previous &&
      previous.raw.identity === raw.tailOf &&
      previous.allVisible &&
      !inScope &&
      state.size === raw.events.size
    ) {
      return Object.assign(
        appendCausalLanes(previous, raw.appended!, raw.appendedEdges!, true),
        {
          boundaries: raw.boundaries,
          raw,
          allVisible: true,
        },
      )
    }
    const keys: string[] = [],
      scope = new Set<string>()
    for (const [key, event] of raw.events)
      if (!inScope || inScope(event.record)) scope.add(key)
    for (
      let row = state.head;
      row;
      row = row[state.LL_NEXT] as LLNode<TimelineRow> | null
    )
      keys.push(row.key)
    const projected = projectCausalEdges(raw, new Set(keys), scope)
    return Object.assign(layoutCausalLanes(keys, projected.edges, previous), {
      boundaries: projected.boundaries,
      raw,
      allVisible: !inScope && state.size === raw.events.size,
    })
  }, `${name}.lanes`)
  const selectedRow = computed(() => {
    const record = options.selected()
    graph()
    return record ? (privateState().byId.get(record.id) ?? null) : null
  }, `${name}.selectedRow`)
  /**
   * Complete directed chains. Separate walks avoid visiting an ancestor's other
   * children or a descendant's other parents. Cost is the reached adjacency,
   * independent of section visibility; selection never changes base geometry.
   */
  const selectionChain = computed((): CausalSelectionChain => {
    const chosen = selectedRow()?.key,
      relations = chosen ? rawRelations() : undefined
    const ancestors = new Set<string>(),
      descendants = new Set<string>()
    const ancestorEdgeKeys = new Set<string>(),
      descendantEdgeKeys = new Set<string>(),
      edges = new Map<string, CausalEdge>()
    const walk = (upstream: boolean) => {
      if (!chosen || !relations?.inScope.has(chosen)) return
      const adjacency = upstream ? relations.incoming : relations.outgoing
      const nodes = upstream ? ancestors : descendants,
        edgeKeys = upstream ? ancestorEdgeKeys : descendantEdgeKeys
      const visited = new Set([chosen]),
        pending = [chosen]
      while (pending.length) {
        const key = pending.pop()!
        for (const edge of adjacency.get(key) ?? []) {
          edgeKeys.add(edge.key)
          edges.set(edge.key, edge)
          const next = upstream ? edge.from : edge.to
          if (next !== chosen) nodes.add(next)
          if (!visited.has(next)) {
            visited.add(next)
            pending.push(next)
          }
        }
      }
    }
    walk(true)
    walk(false)
    const related = new Set([...ancestors, ...descendants]),
      edgeKeys = new Set(edges.keys())
    const upstream = (key: string) => key === chosen || ancestors.has(key)
    const downstream = (key: string) => key === chosen || descendants.has(key)
    const includesProjected = (edge: CausalEdge) => {
      if (
        !chosen ||
        !relations?.inScope.has(edge.from) ||
        !relations.inScope.has(edge.to)
      )
        return false
      if (!edge.hidden.length) return edgeKeys.has(edge.key)
      if (
        (upstream(edge.from) && upstream(edge.to)) ||
        (downstream(edge.from) && downstream(edge.to))
      )
        return true
      // Canonical projection unions hidden IDs only from this predecessor's
      // paths to the target. A filtered-out selection inside that union proves
      // a selected ancestor→selection→descendant path, unlike an unrelated
      // ancestor→descendant bypass. Direct-wins edges are handled above.
      return (
        ancestors.has(edge.from) &&
        descendants.has(edge.to) &&
        edge.hidden.includes(chosen)
      )
    }
    return {
      chosen,
      ancestors,
      descendants,
      related,
      ancestorEdgeKeys,
      descendantEdgeKeys,
      edgeKeys,
      edges,
      includesProjected,
    }
  }, `${name}.selectionChain`)
  const hiddenSelection = computed(() => {
    const row = selectedRow()
    return !!row && !visible.has(row)
  }, `${name}.hiddenSelection`)
  const select = action((row: TimelineRow) => {
    options.select(row.record())
  }, `${name}.select`)
  const move = action(async (delta: number) => {
    let rows = visible.array(),
      selected = selectedRow(),
      index = selected ? rows.indexOf(selected) : -1
    if (!rows.length) return
    if (
      loading &&
      (!options.paginationActive || options.paginationActive()) &&
      index >= 0 &&
      (index + delta < 0 || index + delta >= rows.length)
    ) {
      const origin = selected
      try {
        await wrap(delta < 0 ? loading.before() : loading.after())
      } catch (error) {
        // A failed page already owns its visible error and retry control.
        if (
          isAbort(error) ||
          options.pagination?.[delta < 0 ? 'before' : 'after'].error() === error
        )
          return
        throw error
      }
      if (selectedRow() !== origin) return
      rows = visible.array()
      if (!rows.length || !origin) return
      index = rows.indexOf(origin)
      if (index < 0) return
    }
    const next =
      rows[
        Math.max(
          0,
          Math.min(
            rows.length - 1,
            index < 0 ? (delta > 0 ? 0 : rows.length - 1) : index + delta,
          ),
        )
      ]!
    select(next)
    virtual.scrollToIndex(rows.indexOf(next), 'nearest')
  }, `${name}.move`)
  const zoom = action((factor: number, anchor?: number) => {
    const time = visibleTime()
    if (!time || !(factor > 0)) return
    const at = anchor ?? (time.start + time.end) / 2
    timeWindow.set({
      start: at + (time.start - at) / factor,
      end: at + (time.end - at) / factor,
    })
  }, `${name}.zoom`)
  const pan = action((delta: number) => {
    const time = visibleTime()
    if (time)
      timeWindow.set({ start: time.start + delta, end: time.end + delta })
  }, `${name}.pan`)
  const bar = (row: TimelineRow) => {
    const time = visibleTime(),
      record = row.record()
    return time
      ? barGeometry(
          record.start,
          row.synthetic()
            ? (options.live?.() ?? true)
              ? options.now()
              : (range()?.end ?? record.start)
            : record.end,
          time,
        )
      : null
  }
  const sync = action(() => {
    const state = privateState(),
      source = options.store.recordList(),
      content = options.store.contentChanges(),
      epoch = options.store.recordEpoch()
    const reset = epoch !== state.sourceEpoch
    const contentOnly = source.version === state.sourceVersion
    const changes = reset ? null : changesSince(state.sourceVersion, source)
    let tail = state.sourceTail
    const appended = !!changes?.every((change) => {
      if (change.kind !== 'insert' || change.after !== tail) return false
      if (change.nodes.length) tail = change.nodes[change.nodes.length - 1]!
      return true
    })
    const records: AdminRecord[] = []
    if (appended)
      for (const change of changes!) {
        if (change.kind === 'insert') records.push(...change.nodes)
      }
    else if (!contentOnly || reset) {
      if (reset) {
        relationshipDirection.set('causes')
        tracedEdgeKey.set(null)
        state.epoch++
        state.byRaw = new WeakMap()
        state.raws.clear()
        state.bySpan.clear()
      }
      // Version gaps reconcile from authoritative pointers, retaining existing
      // raw identities when the capture epoch has not changed.
      state.byFrame.clear()
      state.byId.clear()
      state.byKey.clear()
      state.handles.clear()
      state.logs.clear()
      for (let record = source.head; record; record = record[source.LL_NEXT])
        records.push(record)
      if (!reset) {
        const ids = new Set(records.map((record) => record.id))
        const open = new Set(
          records
            .filter((record) => record.kind === 'log')
            .map(adminRecordSpanKey),
        )
        for (const [key, row] of state.bySpan)
          if (row.synthetic() ? !open.has(key) : !ids.has(row.record().id))
            state.bySpan.delete(key)
      }
    }
    let needsContentRevision = false
    let topologyChanged = false
    const added = new Set<LLNode<TimelineRow>>()
    const updatedRows: LLNode<TimelineRow>[] = []
    const currentPredicate = peek(options.predicate)
    const currentScope = peek(options.scope)
    const upsert = (record: AdminRecord, synthetic = false) => {
      const span = adminRecordSpanKey(record),
        frame =
          record.frameId === undefined || record.reatomKind === undefined
            ? null
            : aliasFrameKey(record)
      const framed = frame ? state.byFrame.get(frame) : undefined
      const alias =
        framed && peek(framed.record).kind !== record.kind ? framed : undefined
      let row =
        state.byRaw.get(record) ??
        (record.kind === 'span' ? (state.bySpan.get(span) ?? alias) : alias)
      if (
        row &&
        alias &&
        alias !== row &&
        record.kind === 'span' &&
        !synthetic
      ) {
        for (const raw of state.raws.get(alias) ?? []) {
          state.byRaw.set(raw, row)
          state.byId.set(raw.id, row)
          const owned = state.raws.get(row) ?? new Set<AdminRecord>()
          owned.add(raw)
          state.raws.set(row, owned)
        }
        state.raws.delete(alias)
        state.byKey.delete(alias.key)
        state.handles.delete(alias)
        added.delete(alias)
        state.byFrame.set(frame!, row)
        options.replaceSelection(peek(alias.record), record)
        needsContentRevision = true
        topologyChanged = true
      }
      if (!row) {
        row = {
          key: `${state.epoch}:${record.kind === 'span' ? span : record.id}`,
          ordinal: state.ordinal++,
          record: atom(snapshot(record), `${name}.row#${state.ordinal}.record`),
          synthetic: atom(synthetic, `${name}.row#${state.ordinal}.synthetic`),
        } as LLNode<TimelineRow>
        added.add(row)
      } else if (
        (!synthetic || peek(row.synthetic)) &&
        !(record.kind === 'log' && peek(row.record).kind === 'span')
      ) {
        const before = peek(row.record)
        const beforeSynthetic = peek(row.synthetic)
        const sameTopo = sameTopology(before, record)
        if (
          !sameTopo ||
          before.error !== record.error ||
          before.end !== record.end ||
          before.outcome !== record.outcome ||
          before.body !== record.body ||
          before[LOCAL_VALUES] !== record[LOCAL_VALUES] ||
          beforeSynthetic !== synthetic ||
          content.revision !== state.contentVersion
        ) {
          const nextSnap = snapshot(record)
          row.record.set(nextSnap)
          row.synthetic.set(synthetic)
          if (!added.has(row)) {
            if (!sameTopo || beforeSynthetic !== synthetic) {
              topologyChanged = true
              needsContentRevision = true
            } else {
              updatedRows.push(row)
              if (
                before.start !== nextSnap.start ||
                before.end !== nextSnap.end
              ) {
                needsContentRevision = true
              } else if (!needsContentRevision) {
                const beforeMatch =
                  (!currentScope || currentScope(before)) &&
                  currentPredicate(before)
                const afterMatch =
                  (!currentScope || currentScope(nextSnap)) &&
                  currentPredicate(nextSnap)
                if (beforeMatch !== afterMatch) needsContentRevision = true
              }
            }
          }
          if (before.id !== record.id) options.replaceSelection(before, record)
        }
      }
      state.byRaw.set(record, row)
      let owned = state.raws.get(row)
      if (!owned) state.raws.set(row, (owned = new Set<AdminRecord>()))
      if (!synthetic) owned.add(record)
      state.byId.set(record.id, row)
      state.byKey.set(row.key, row)
      state.handles.add(row)
      if (record.kind === 'span') state.bySpan.set(span, row)
      if (frame) {
        if (!state.byFrame.has(frame)) state.byFrame.set(frame, row)
        else if (state.byFrame.get(frame) !== row)
          state.byFrame.set(frame, null)
      }
      return row
    }
    for (const record of records) if (record.kind === 'span') upsert(record)
    for (const record of records)
      if (record.kind === 'log') {
        upsert(record)
        if (!record.spanId) continue
        const span = adminRecordSpanKey(record),
          bucket = state.logs.get(span)
        if (bucket) bucket.push(record)
        else state.logs.set(span, [record])
        const parent = state.bySpan.get(span)
        if (parent && peek(parent.synthetic) && !added.has(parent))
          needsContentRevision = true
        if (
          !parent ||
          (peek(parent.synthetic) && record.start < peek(parent.record).start)
        )
          upsert(inProgressRecord(record, record.start), true)
      }
    if (content.revision !== state.contentVersion)
      for (const record of content.records)
        if (state.byRaw.has(record)) upsert(record)
    if (needsContentRevision) contentRevision.set((value) => value + 1)
    let arrivals = 0
    for (const row of added) if (!peek(row.synthetic)) arrivals++
    if (reset || options.follow()) unseen.set(0)
    else if (arrivals) unseen.set((value) => value + arrivals)
    const toEvent = (row: TimelineRow): CausalEvent => ({
      key: row.key,
      ordinal: row.ordinal,
      record: peek(row.record),
    })
    let fastResult = false
    if (appended && !topologyChanged) {
      const currentGraph = graph()
      for (let i = 0; i < updatedRows.length; i++) {
        const row = updatedRows[i]!
        const existingEvent = currentGraph.events.get(row.key)
        if (existingEvent) existingEvent.record = peek(row.record)
      }
      if (added.size === 0) {
        fastResult = true
      } else {
        const tailEvents: CausalEvent[] = []
        const addedByKey = new Map<string, LLNode<TimelineRow>>()
        for (const row of added) {
          tailEvents.push(toEvent(row))
          addedByKey.set(row.key, row)
        }
        tailEvents.sort(
          (a, b) =>
            a.record.start - b.record.start ||
            a.ordinal - b.ordinal ||
            a.key.localeCompare(b.key),
        )
        const fast = appendCausalGraph(
          currentGraph,
          tailEvents,
          state.appendIndex,
          true,
        )
        if (fast) {
          ordered.insertMany(
            tailEvents.map((event) => addedByKey.get(event.key)!),
            ordered().tail,
          )
          graph.set(fast)
          state.appendCount++
          fastResult = true
        } else if (tailEvents.length <= MAX_INCREMENTAL_EDITS) {
          const patched = insertCausalGraph(
            currentGraph,
            tailEvents,
            state.appendIndex,
            true,
          )
          if (patched) {
            const insertions = patched.insertions!
            let i = 0
            while (i < insertions.length) {
              const first = insertions[i]!
              const afterNode =
                first.after === null
                  ? null
                  : (state.byKey.get(first.after) ?? null)
              const run: LLNode<TimelineRow>[] = [addedByKey.get(first.key)!]
              let prevKey = first.key
              i++
              while (
                i < insertions.length &&
                insertions[i]!.after === prevKey
              ) {
                const next = insertions[i]!
                run.push(addedByKey.get(next.key)!)
                prevKey = next.key
                i++
              }
              ordered.insertMany(run, afterNode)
            }
            graph.set(patched)
            state.appendCount++
            fastResult = true
          }
        }
      }
    }
    if (!fastResult) {
      const events: CausalEvent[] = []
      const byKey = new Map<string, LLNode<TimelineRow>>()
      for (const row of state.handles) {
        events.push(toEvent(row))
        byKey.set(row.key, row)
      }
      const next = buildCausalGraph(events)
      const wanted = next.order.map((key) => byKey.get(key)!)
      const wantedSet = new Set(wanted),
        previous = ordered.array(),
        present = new Set(previous)
      ordered.removeMany(previous.filter((row) => !wantedSet.has(row)))
      let after: LLNode<TimelineRow> | null = null
      let edits = 0
      for (let i = 0; i < wanted.length;) {
        const row = wanted[i]!
        const current: LLNode<TimelineRow> | null = after
          ? after[ordered.LL_NEXT]
          : ordered().head
        if (current === row) {
          after = row
          i++
          continue
        }
        // Repeated actions retain growing call arrays until the batch settles.
        // Reuse the same handles in one insertion for large permutations.
        if (++edits > MAX_INCREMENTAL_EDITS) {
          ordered.clear()
          ordered.insertMany(wanted, null)
          break
        }
        if (present.has(row)) {
          ordered.move(row, after)
          after = row
          i++
          continue
        }
        const run: LLNode<TimelineRow>[] = []
        while (i < wanted.length && !present.has(wanted[i]!)) {
          const node = wanted[i++]!
          run.push(node)
          present.add(node)
        }
        ordered.insertMany(run, after)
        after = run.at(-1) ?? after
      }
      graph.set(next)
      state.appendIndex = causalAppendIndex(next)
      state.rebuildCount++
    }
    if (!appended)
      for (const row of state.raws.keys())
        if (!state.handles.has(row)) state.raws.delete(row)
    state.sourceEpoch = epoch
    state.sourceVersion = source.version
    state.sourceTail = source.tail
    state.contentVersion = content.revision
    return fastResult
  }, `${name}.sync`)
  const start = () => {
    const stopLoading = loading?.start()
    const traceSync = effect(() => {
      const key = tracedEdgeKey()
      if (key && !projected().edges.some((edge) => edge.key === key))
        tracedEdgeKey.set(null)
    }, `${name}.traceSync`)
    const followSync = effect(() => {
      if (options.follow()) unseen.set(0)
    }, `${name}.followSync`)
    const sourceSync = effect(() => {
      options.store.recordList()
      options.store.recordEpoch()
      options.store.contentChanges()
      peek(sync)
    }, `${name}.sourceSync`)
    return () => {
      stopLoading?.()
      traceSync.unsubscribe()
      followSync.unsubscribe()
      sourceSync.unsubscribe()
    }
  }
  return {
    ordered,
    visible,
    graph,
    buses,
    busTrackBudget,
    rawRelations,
    relationshipDirection,
    tracedEdgeKey,
    lanes,
    virtual,
    loading,
    range,
    visibleTime,
    timeWindow,
    pending,
    unseen,
    selectedRow,
    selectionChain,
    hiddenSelection,
    select,
    move,
    zoom,
    pan,
    bar,
    sections,
    rowHeight,
    widths,
    toggleSection,
    resizeSection,
    start,
    privateState,
    findRecord: (id: string) => {
      graph()
      return privateState().byId.get(id)?.record() ?? null
    },
  }
}
export type CausalTimeline = ReturnType<typeof reatomCausalTimeline>

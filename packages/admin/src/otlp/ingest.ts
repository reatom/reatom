import {
  action,
  atom,
  computed,
  reatomBoolean,
  reatomLinkedList,
  toArray,
} from '@reatom/core'

import { stringifyJson } from '../serialize'

const PREFIX = '_Admin.otlp'

const ATOMS_WITH_NAME = new Set(['action', 'atom', 'computed', 'effect'])

const OUTCOMES = new Set(['ok', 'error', 'abort', 'suspense', 'pending'])

export type AdminRecordKind = 'span' | 'log'

export type AdminReatomKind =
  | 'action'
  | 'atom'
  | 'computed'
  | 'effect'
  | 'route'
  | 'loader'
  | 'render'
  | 'mount'
  | 'session'
  | 'page_view'

export type AdminRecordOutcome =
  'ok' | 'error' | 'abort' | 'suspense' | 'pending'

export interface AdminRecordLink {
  traceId: string
  spanId: string
  reason?: 'computed.dependency' | 'route.page'
  frameId?: string
}

export interface AdminRecordError {
  type?: string
  message?: string
  stack?: string
}

/**
 * Symbol slot for live params, payload, state, and error. JSON and
 * `Object.entries` skip it, so exports stay masked. Object spread copies the
 * reference, so undo and restore keep it.
 */
export const LOCAL_VALUES: unique symbol = Symbol('reatom.admin.localValues')

/** Live JavaScript values captured for one admin record. */
export interface AdminLocalValues {
  params?: readonly unknown[]
  payload?: unknown
  state?: unknown
  error?: unknown
}

/** Structural safe capture contract, independent of the telemetry runtime. */
interface AdminCapturedBase {
  traceId: string
  spanId: string
  attributes: Readonly<Record<string, unknown>>
  resourceAttributes: Readonly<Record<string, unknown>>
  scope: { name: string; version?: string }
  parentSpanId?: string
  kind?: string
  status?: { code: 'unset' | 'ok' | 'error'; message?: string }
  links?: readonly {
    traceId: string
    spanId: string
    attributes?: Readonly<Record<string, unknown>>
  }[]
  body?: unknown
}

export type AdminCapturedRecord = AdminCapturedBase &
  (
    | { type: 'span'; name: string; startTimeMs: number; endTimeMs: number }
    | { type: 'log'; eventName: string; timeMs: number }
  )

export interface AdminRecord {
  id: string
  sourceId: string
  kind: AdminRecordKind
  traceId: string
  spanId: string
  parentSpanId?: string
  name: string
  start: number
  end?: number
  attributes: Record<string, unknown>
  body?: unknown
  resource: Record<string, unknown>
  links: AdminRecordLink[]
  reatomKind?: AdminReatomKind
  frameId?: string
  causeIds: string[]
  atomName?: string
  eventName?: string
  outcome?: AdminRecordOutcome
  error?: AdminRecordError
  [LOCAL_VALUES]?: AdminLocalValues
}

/** A provider's entity key must identify an occurrence across overlapping pages. */
export interface OtlpProviderRecord {
  id: string
  record: unknown
}

/** Normalize remote entities without changing the store before a valid commit. */
export function normalizeProviderRecords(
  incoming: readonly OtlpProviderRecord[],
  options: Pick<OtlpStoreOptions, 'sourceId' | 'resource'>,
): AdminRecord[] {
  return incoming.flatMap(({ id, record: raw }) => {
    const record = isAdminRecord(raw)
      ? copyAdminRecord(raw)
      : toAdminRecord(raw, options.sourceId, options.resource, 0)
    if (!record) return []
    record.id = JSON.stringify([options.sourceId, 'provider', id])
    classifyRecord(record)
    return [record]
  })
}

function classifyRecord(record: AdminRecord) {
  if (
    record.kind === 'log' &&
    record.eventName === 'exception' &&
    record.outcome !== 'abort' &&
    record.outcome !== 'suspense'
  ) {
    record.error ??= errorFromExceptionLog(record)
    record.outcome ??= 'error'
  }
}

/** Live values for `record`, when ingest attached them. */
export function localValuesOf(
  record: AdminRecord,
): AdminLocalValues | undefined {
  return record[LOCAL_VALUES]
}

const localValuesTextCache = new WeakMap<AdminRecord, string>()

export function localValuesTextOf(
  record: AdminRecord,
  render: (values: AdminLocalValues) => string,
): string {
  const values = record[LOCAL_VALUES]
  if (values === undefined) return ''
  const cached = localValuesTextCache.get(record)
  if (cached !== undefined) return cached
  const text = render(values)
  localValuesTextCache.set(record, text)
  return text
}

function forgetLocalValues(record: AdminRecord) {
  delete record[LOCAL_VALUES]
  localValuesTextCache.delete(record)
}

function normalizeLocalValuesLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit) || limit <= 0) return 0
  return Math.floor(limit)
}

export interface OtlpStoreOptions {
  sourceId: string
  resource: Record<string, unknown>
  onClear?: () => void
  /**
   * Resolves live values for a raw OTLP item. `undefined` leaves the record
   * masked.
   */
  localValues?: (raw: unknown) => AdminLocalValues | undefined
  /**
   * How many newest records keep live values. Older ones fall back to masked
   * attributes. Default 0 (unlimited).
   */
  localValuesLimit?: number
}

export function reatomOtlpStore(options: OtlpStoreOptions) {
  const sourceId = options.sourceId
  let resource = { ...options.resource }
  const recordList = reatomLinkedList(
    (record: AdminRecord) => record,
    `${PREFIX}.recordList`,
  )
  const recordEpoch = atom(0, `${PREFIX}.recordEpoch`)
  // Revisions belong to the records' store, rather than any particular
  // subscriber: multiple ingests may coalesce before a view reads the signal.
  const contentRevisions = new WeakMap<AdminRecord, number>()
  const revisionOf = (record: AdminRecord) => contentRevisions.get(record) ?? 0
  const contentChanges = atom<{
    revision: number
    semanticRevision: number
    records: readonly AdminRecord[]
    revisionOf: (record: AdminRecord) => number
  }>(
    { revision: 0, semanticRevision: 0, records: [], revisionOf },
    `${PREFIX}.contentChanges`,
  )
  const records = computed(() => {
    contentChanges()
    return toArray(recordList())
  }, `${PREFIX}.records`)
  const spanRecords = atom(
    () => new Map<string, AdminRecord[]>(),
    `${PREFIX}._spanRecords`,
  )
  const touched = new Set<AdminRecord>()
  let hasSemanticTouch = false
  const recordIds = atom(
    () => new Map<string, AdminRecord>(),
    `${PREFIX}._recordIds`,
  )
  const spanKey = (record: AdminRecord) =>
    `${record.sourceId}:${record.traceId}:${record.spanId}`
  const correlated = (record: AdminRecord) =>
    !!record.traceId && !!record.spanId
  const exceptionCandidates = (batch: readonly AdminRecord[]) => {
    const keys = new Set(
      batch
        .filter(
          (record) =>
            correlated(record) &&
            (record.kind === 'span' || record.eventName === 'exception'),
        )
        .map(spanKey),
    )
    const candidates = new Set<AdminRecord>()
    for (const key of keys)
      for (const record of spanRecords().get(key) ?? []) candidates.add(record)
    return [...candidates]
  }
  const publishContent = () => {
    if (touched.size) {
      for (const record of touched)
        contentRevisions.set(record, revisionOf(record) + 1)
      const semanticDelta = hasSemanticTouch ? 1 : 0
      contentChanges.set((previous) => ({
        revision: previous.revision + 1,
        semanticRevision: previous.semanticRevision + semanticDelta,
        records: [...touched],
        revisionOf,
      }))
    }
    touched.clear()
    hasSemanticTouch = false
  }
  const appendRecords = (batch: AdminRecord[]) => {
    recordList.createMany(batch.map((record) => [record]))
    const index = spanRecords()
    for (const record of batch) {
      recordIds().set(record.id, record)
      if (!correlated(record)) continue
      const key = spanKey(record),
        bucket = index.get(key)
      if (bucket) bucket.push(record)
      else index.set(key, [record])
    }
  }
  const paused = reatomBoolean(false, `${PREFIX}.paused`)
  const localValuesTrimmed = atom(false, `${PREFIX}.localValuesTrimmed`)
  let localValuesLimit = normalizeLocalValuesLimit(options.localValuesLimit)
  let localValuesLookup = options.localValues
  const valuedRecords: AdminRecord[] = []
  let valuedHead = 0
  let nextSeq = 0

  const setResource = (next: Record<string, unknown>) => {
    resource = { ...next }
  }

  /**
   * Replaces the lookup used for later ingests. `undefined` stops attaching new
   * values.
   */
  const setLocalValues = (lookup: OtlpStoreOptions['localValues']) => {
    localValuesLookup = lookup
  }

  const takeLocalValues = (raw: unknown): AdminLocalValues | undefined => {
    const lookup = localValuesLookup
    if (lookup === undefined) return undefined
    const values = lookup(raw)
    if (values == null) return undefined
    return values
  }

  const rememberLocalValues = (record: AdminRecord) => {
    if (record[LOCAL_VALUES] !== undefined) valuedRecords.push(record)
  }

  const trimLocalValues = () => {
    if (localValuesLimit === 0) return
    const overflow = valuedRecords.length - valuedHead - localValuesLimit
    if (overflow <= 0) return
    for (let index = 0; index < overflow; index += 1) {
      const record = valuedRecords[valuedHead + index]
      if (record) {
        forgetLocalValues(record)
        touched.add(record)
      }
    }
    valuedHead += overflow
    if (valuedHead > 1024) {
      valuedRecords.splice(0, valuedHead)
      valuedHead = 0
    }
    localValuesTrimmed.set(true)
  }

  const setLocalValuesLimit = action((limit: number) => {
    localValuesLimit = normalizeLocalValuesLimit(limit)
    trimLocalValues()
    publishContent()
  }, `${PREFIX}.setLocalValuesLimit`)

  const resetLocalValues = () => {
    valuedRecords.length = 0
    valuedHead = 0
    localValuesTrimmed.set(false)
  }

  const recordsFromIncoming = (
    incoming: readonly unknown[],
    existing?: readonly AdminRecord[],
    captured = false,
  ) => {
    const batch: AdminRecord[] = []
    for (const item of incoming) {
      const record = captured
        ? capturedToAdminRecord(
            item as AdminCapturedRecord,
            sourceId,
            resource,
            nextSeq,
            takeLocalValues(item),
          )
        : isAdminRecord(item)
          ? copyAdminRecord(item)
          : toAdminRecord(
              item,
              sourceId,
              resource,
              nextSeq,
              takeLocalValues(item),
            )
      if (record) {
        classifyRecord(record)
        nextSeq += 1
        rememberLocalValues(record)
        batch.push(record)
      }
    }
    const candidates = existing ?? exceptionCandidates(batch)
    joinExceptionLogs(batch, candidates, (record) => {
      touched.add(record)
      hasSemanticTouch = true
    })
    trimLocalValues()
    return batch
  }

  const ingest = action((incoming: readonly unknown[]) => {
    if (paused()) return
    const batch = recordsFromIncoming(incoming)
    appendRecords(batch)
    publishContent()
  }, `${PREFIX}.ingest`)

  const ingestCaptured = action((incoming: readonly AdminCapturedRecord[]) => {
    if (paused()) return
    appendRecords(recordsFromIncoming(incoming, undefined, true))
    publishContent()
  }, `${PREFIX}.ingestCaptured`)

  const upsert = action(
    (
      incoming: readonly OtlpProviderRecord[],
      position: 'before' | 'after' = 'after',
    ) => {
      const items = normalizeProviderRecords(incoming, options)
      const known = new Map(recordIds())
      const added: AdminRecord[] = []
      const nodes = items.map((item) => {
        const existing = known.get(item.id)
        if (existing) return existing
        known.set(item.id, item)
        added.push(item)
        return item
      })
      recordList.insertMany(
        added,
        position === 'before' ? null : recordList().tail,
      )
      syncPage(items, nodes)
      return added
    },
    `${PREFIX}.upsert`,
  )

  /** Reconciles a pagination commit with the capture indexes and revisions. */
  const syncPage = action(
    (
      items: readonly AdminRecord[],
      nodes: readonly AdminRecord[],
      replacing = false,
    ) => {
      const previousRecords = recordIds()
      if (replacing) {
        recordIds.set(new Map())
        spanRecords.set(new Map())
      }
      items.forEach((item, index) => {
        const node = nodes[index]
        if (!node) return
        const previousKey = spanKey(node)
        const wasCorrelated = correlated(node)
        const wasKnown = recordIds().has(node.id)
        if (previousRecords.get(node.id) === node && node !== item) {
          for (const key of Object.keys(node))
            if (!(key in item)) Reflect.deleteProperty(node, key)
          Object.assign(node, item)
          touched.add(node)
          hasSemanticTouch = true
        }
        recordIds().set(node.id, node)
        const nextKey = spanKey(node)
        if (wasCorrelated && previousKey !== nextKey) {
          const previous = spanRecords().get(previousKey)
          if (previous)
            spanRecords().set(
              previousKey,
              previous.filter((row) => row !== node),
            )
        }
        if (
          correlated(node) &&
          (!wasKnown || !wasCorrelated || previousKey !== nextKey)
        ) {
          const bucket = spanRecords().get(nextKey)
          if (!bucket) spanRecords().set(nextKey, [node])
          else bucket.push(node)
        }
      })
      joinExceptionLogs([...nodes], exceptionCandidates(nodes), (record) => {
        touched.add(record)
        hasSemanticTouch = true
      })
      publishContent()
    },
    `${PREFIX}.syncPage`,
  )

  const replace = action((incoming: readonly unknown[]) => {
    recordEpoch.set((value) => value + 1)
    nextSeq = 0
    resetLocalValues()
    const batch = recordsFromIncoming(incoming, [])
    recordList.clear()
    spanRecords.set(new Map())
    recordIds.set(new Map())
    appendRecords(batch)
    publishContent()
  }, `${PREFIX}.replace`)

  const restoreRecords = action((previous: readonly AdminRecord[]) => {
    recordEpoch.set((value) => value + 1)
    const next = [...new Set([...previous, ...records()])]
    recordList.clear()
    spanRecords.set(new Map())
    recordIds.set(new Map())
    appendRecords(next)
    valuedRecords.length = 0
    valuedHead = 0
    for (const record of next) {
      if (record[LOCAL_VALUES] !== undefined) valuedRecords.push(record)
    }
    trimLocalValues()
    publishContent()
  }, `${PREFIX}.restoreRecords`)

  const clear = action(() => {
    recordEpoch.set((value) => value + 1)
    recordList.clear()
    spanRecords.set(new Map())
    recordIds.set(new Map())
    touched.clear()
    hasSemanticTouch = false
    // Keep generated IDs unique when undo later merges new live arrivals.
    resetLocalValues()
    options.onClear?.()
  }, `${PREFIX}.clear`)

  const byTraceIndex = computed(() => {
    const index = new Map<string, AdminRecord[]>()
    for (const record of records()) {
      appendIndexed(index, record.traceId, record)
    }
    return index
  }, `${PREFIX}.byTrace`)

  const bySpanIndex = computed(() => {
    const index = new Map<string, AdminRecord[]>()
    for (const record of records()) {
      appendIndexed(index, record.spanId, record)
    }
    return index
  }, `${PREFIX}.bySpan`)

  const byFrameIndex = computed(() => {
    const index = new Map<string, AdminRecord[]>()
    for (const record of records()) {
      if (record.frameId !== undefined) {
        appendIndexed(index, record.frameId, record)
      }
    }
    return index
  }, `${PREFIX}.byFrame`)

  const byAtomIndex = computed(() => {
    const index = new Map<string, AdminRecord[]>()
    for (const record of records()) {
      if (record.atomName !== undefined) {
        appendIndexed(index, record.atomName, record)
      }
    }
    return index
  }, `${PREFIX}.byAtom`)

  const byNameIndex = computed(() => {
    const index = new Map<string, AdminRecord[]>()
    for (const record of records()) {
      if (record.name !== '') {
        appendIndexed(index, record.name, record)
      }
    }
    return index
  }, `${PREFIX}.byName`)

  const byTrace = (traceId: string) => byTraceIndex().get(traceId) ?? []
  const bySpan = (spanId: string) => bySpanIndex().get(spanId) ?? []
  const byFrame = (frameId: string) => byFrameIndex().get(frameId) ?? []
  const byAtom = (atomName: string) => byAtomIndex().get(atomName) ?? []
  const byName = (name: string) => byNameIndex().get(name) ?? []

  return {
    ingest,
    ingestCaptured,
    upsert,
    syncPage,
    replace,
    restoreRecords,
    setResource,
    setLocalValues,
    setLocalValuesLimit,
    localValuesTrimmed,
    records,
    recordList,
    recordEpoch,
    contentChanges,
    byId: (id: string) => {
      recordList()
      contentChanges()
      return recordIds().get(id) ?? null
    },
    byTrace,
    bySpan,
    byFrame,
    byAtom,
    byName,
    paused,
    clear,
  }
}

function appendIndexed(
  index: Map<string, AdminRecord[]>,
  key: string,
  record: AdminRecord,
) {
  const list = index.get(key)
  if (list) list.push(record)
  else index.set(key, [record])
}

function decodeIntValue(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  if (!/^-?(?:0|[1-9]\d*)$/.test(raw)) return raw
  if (raw === '-0') return -0
  const asNumber = Number(raw)
  if (Number.isSafeInteger(asNumber) && String(asNumber) === raw)
    return asNumber
  return BigInt(raw)
}

function decodeOtlpValue(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(decodeOtlpValue)
  const encoded = value as Record<string, unknown>
  if ('stringValue' in encoded) return encoded.stringValue
  if ('intValue' in encoded) return decodeIntValue(encoded.intValue)
  if ('boolValue' in encoded) return encoded.boolValue
  if ('doubleValue' in encoded) return encoded.doubleValue
  if ('bytesValue' in encoded) return encoded.bytesValue
  if ('arrayValue' in encoded) {
    const values =
      (encoded.arrayValue as { values?: unknown[] } | undefined)?.values ?? []
    return values.map(decodeOtlpValue)
  }
  if ('kvlistValue' in encoded) {
    const entries =
      (
        encoded.kvlistValue as {
          values?: Array<{ key: string; value: unknown }>
        }
      )?.values ?? []
    const nested: Record<string, unknown> = {}
    for (const entry of entries) {
      if (typeof entry?.key === 'string') {
        nested[entry.key] = decodeOtlpValue(entry.value)
      }
    }
    return nested
  }
  return value
}

function decodeAttributes(raw: unknown): Record<string, unknown> {
  if (Array.isArray(raw)) {
    const attributes: Record<string, unknown> = {}
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue
      const entry = item as { key?: unknown; value?: unknown }
      if (typeof entry.key === 'string') {
        attributes[entry.key] = decodeOtlpValue(entry.value)
      }
    }
    return attributes
  }
  if (raw && typeof raw === 'object') {
    const attributes: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(raw)) {
      attributes[key] = decodeOtlpValue(value)
    }
    return attributes
  }
  return {}
}

function unixNanoToMs(value: unknown): number | undefined {
  try {
    if (typeof value === 'bigint') return Number(value / 1_000_000n)
    if (typeof value === 'number' && Number.isFinite(value)) {
      return Number(BigInt(Math.trunc(value)) / 1_000_000n)
    }
    if (typeof value === 'string' && value !== '') {
      return Number(BigInt(value) / 1_000_000n)
    }
  } catch {
    return undefined
  }
  return undefined
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item))
}

function decodeLinks(raw: unknown): AdminRecordLink[] {
  if (!Array.isArray(raw)) return []
  const links: AdminRecordLink[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    if (typeof entry.traceId !== 'string' || typeof entry.spanId !== 'string') {
      continue
    }
    const attributes = decodeAttributes(entry.attributes)
    const reasonValue = attributes['reatom.link.reason']
    const frameIdValue = attributes['reatom.frame.id']
    const link: AdminRecordLink = {
      traceId: entry.traceId,
      spanId: entry.spanId,
    }
    if (reasonValue === 'computed.dependency' || reasonValue === 'route.page') {
      link.reason = reasonValue
    }
    if (typeof frameIdValue === 'string') {
      link.frameId = frameIdValue
    }
    links.push(link)
  }
  return links
}

export function errorFromExceptionLog(record: AdminRecord): AdminRecordError {
  const type = record.attributes['exception.type']
  const message = record.attributes['exception.message']
  const stack = record.attributes['exception.stacktrace']
  const error: AdminRecordError = {}
  if (typeof type === 'string') error.type = type
  if (message !== undefined)
    error.message =
      typeof message === 'string'
        ? message
        : (stringifyJson(message) ?? String(message))
  if (typeof stack === 'string') error.stack = stack
  return error
}

function sameExceptionSpan(left: AdminRecord, right: AdminRecord): boolean {
  return (
    left.sourceId === right.sourceId &&
    left.spanId === right.spanId &&
    left.traceId === right.traceId
  )
}

function joinExceptionLogs(
  batch: AdminRecord[],
  existing: readonly AdminRecord[],
  onChange: (record: AdminRecord) => void,
) {
  const batchExceptions: AdminRecord[] = []
  const batchSpans: AdminRecord[] = []
  for (const record of batch) {
    if (record.kind === 'log' && record.eventName === 'exception') {
      batchExceptions.push(record)
    } else if (record.kind === 'span') {
      batchSpans.push(record)
    }
  }
  if (batchExceptions.length === 0 && batchSpans.length === 0) return

  const joined = new Set<AdminRecord>()
  for (const exception of batchExceptions) {
    const error = errorFromExceptionLog(exception)
    for (const span of batchSpans) {
      if (!sameExceptionSpan(span, exception)) continue
      span.error = error
      joined.add(span)
    }
    for (const record of existing) {
      if (record.kind === 'span' && sameExceptionSpan(record, exception)) {
        record.error = error
        onChange(record)
      }
    }
  }

  for (const span of batchSpans) {
    if (joined.has(span)) continue
    for (const record of existing) {
      if (
        record.kind === 'log' &&
        record.eventName === 'exception' &&
        sameExceptionSpan(record, span)
      ) {
        span.error = errorFromExceptionLog(record)
      }
    }
  }
}

function isAdminRecord(item: unknown): item is AdminRecord {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return false
  const record = item as Partial<AdminRecord>
  if (record.kind !== 'span' && record.kind !== 'log') return false
  if (typeof record.traceId !== 'string' || typeof record.spanId !== 'string') {
    return false
  }
  if (typeof record.name !== 'string' || typeof record.start !== 'number') {
    return false
  }
  const attributes = record.attributes
  return (
    !!attributes && typeof attributes === 'object' && !Array.isArray(attributes)
  )
}

function copyAdminRecord(record: AdminRecord): AdminRecord {
  const copy: AdminRecord = {
    ...record,
    attributes: { ...record.attributes },
    resource: { ...record.resource },
    links: (record.links ?? []).map((link) => ({ ...link })),
    causeIds: [...(record.causeIds ?? [])],
    ...(record.error ? { error: { ...record.error } } : {}),
  }
  for (const symbol of Object.getOwnPropertySymbols(copy))
    if (symbol !== LOCAL_VALUES) Reflect.deleteProperty(copy, symbol)
  const values = record[LOCAL_VALUES]
  if (values !== undefined) copy[LOCAL_VALUES] = values
  return copy
}

function toAdminRecord(
  raw: unknown,
  sourceId: string,
  resource: Record<string, unknown>,
  seq: number,
  localValues?: AdminLocalValues,
): AdminRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const item = raw as Record<string, unknown>
  const kind: AdminRecordKind | undefined =
    typeof item.eventName === 'string'
      ? 'log'
      : typeof item.name === 'string' && item.startTimeUnixNano != null
        ? 'span'
        : item.timeUnixNano != null ||
            item.observedTimeUnixNano != null ||
            'body' in item ||
            item.severityNumber != null ||
            item.severityText != null
          ? 'log'
          : undefined
  if (kind === undefined) return undefined
  if (
    kind === 'span' &&
    (typeof item.traceId !== 'string' || typeof item.spanId !== 'string')
  ) {
    return undefined
  }
  const traceId = typeof item.traceId === 'string' ? item.traceId : ''
  const spanId = typeof item.spanId === 'string' ? item.spanId : ''

  const attributes = decodeAttributes(item.attributes)
  const itemResource = decodeAttributes(item.resource)
  const itemServiceName = itemResource['service.name']
  const recordSourceId =
    typeof itemServiceName === 'string' && itemServiceName !== ''
      ? `${sourceId}:${itemServiceName}`
      : sourceId
  const reatomKind =
    typeof attributes['reatom.kind'] === 'string'
      ? (attributes['reatom.kind'] as AdminReatomKind)
      : undefined
  const frameId =
    typeof attributes['reatom.frame.id'] === 'string'
      ? attributes['reatom.frame.id']
      : undefined
  const reatomName =
    typeof attributes['reatom.name'] === 'string'
      ? attributes['reatom.name']
      : undefined
  const outcomeRaw = attributes['reatom.outcome']
  const timestamp = unixNanoToMs(item.timeUnixNano)
  const observed = unixNanoToMs(item.observedTimeUnixNano)
  const start =
    kind === 'span'
      ? (unixNanoToMs(item.startTimeUnixNano) ?? timestamp ?? 0)
      : timestamp !== undefined && timestamp > 0
        ? timestamp
        : observed !== undefined && observed > 0
          ? observed
          : 0
  const end = unixNanoToMs(item.endTimeUnixNano)
  const body =
    kind === 'log' && 'body' in item ? decodeOtlpValue(item.body) : undefined
  const name =
    kind === 'span' && typeof item.name === 'string'
      ? item.name
      : (reatomName ??
        (typeof item.eventName === 'string'
          ? item.eventName
          : typeof body === 'string'
            ? body
            : 'LOG'))

  const eventName =
    kind === 'log' && typeof item.eventName === 'string'
      ? item.eventName
      : undefined

  const record: AdminRecord = {
    id: `${recordSourceId}:${kind}:${spanId}:${frameId ?? start}:${eventName ?? ''}:${seq}`,
    sourceId: recordSourceId,
    kind,
    traceId,
    spanId,
    name,
    start,
    attributes,
    resource,
    links: decodeLinks(item.links),
    causeIds: asStringArray(attributes['reatom.cause.ids']),
  }

  if (typeof item.parentSpanId === 'string') {
    record.parentSpanId = item.parentSpanId
  }
  if (kind === 'span' && end !== undefined) record.end = end
  if (kind === 'log') {
    if (eventName !== undefined) record.eventName = eventName
    if ('body' in item) record.body = body
  }
  if (reatomKind !== undefined) record.reatomKind = reatomKind
  if (frameId !== undefined) record.frameId = frameId
  if (reatomName !== undefined && ATOMS_WITH_NAME.has(reatomKind ?? '')) {
    record.atomName = reatomName
  }
  if (typeof outcomeRaw === 'string' && OUTCOMES.has(outcomeRaw)) {
    record.outcome = outcomeRaw as AdminRecordOutcome
  }
  if (localValues !== undefined) record[LOCAL_VALUES] = localValues

  const status = item.status
  if (status && typeof status === 'object' && !Array.isArray(status)) {
    const statusRecord = status as Record<string, unknown>
    const code = Number(statusRecord.code)
    if (code === 2) {
      if (record.outcome === undefined) record.outcome = 'error'
      if (record.error === undefined) {
        const message = statusRecord.message
        record.error = {
          message:
            typeof message === 'string' && message !== '' ? message : undefined,
        }
      }
    }
  }

  if (
    record.outcome !== 'abort' &&
    record.outcome !== 'suspense' &&
    record.outcome !== 'error' &&
    record.error === undefined
  ) {
    const failure = capturedFailure(record)
    if (failure) {
      record.outcome = 'error'
      record.error = failure
    }
  }

  return record
}

function stringField(
  value: Record<string, unknown>,
  key: string,
): string | undefined {
  const field = value[key]
  return typeof field === 'string' && field !== '' ? field : undefined
}

function readPayload(record: AdminRecord): unknown {
  const raw = record.attributes['reatom.payload']
  if (typeof raw !== 'string') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

function capturedFailure(
  record: AdminRecord,
): { message: string; type?: string } | undefined {
  const value = readPayload(record)
  const name = record.atomName ?? record.name
  if (
    name.endsWith('.title') &&
    name.includes('features.errors.card') &&
    typeof value === 'string' &&
    value !== ''
  ) {
    return { message: value, type: 'error-card' }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return undefined
  const payload = value as Record<string, unknown>
  if (name.endsWith('.error')) {
    const message =
      stringField(payload, 'title') ?? stringField(payload, 'message')
    if (!message) return undefined
    const type = stringField(payload, 'kind')
    return type ? { message, type } : { message }
  }
  if (payload.type !== 'failed') return undefined
  const message =
    stringField(payload, 'title') ?? stringField(payload, 'message')
  if (!message) return undefined
  return { message, type: 'failed' }
}

/** Project safe records directly; no OTLP AnyValue or nanosecond conversion. */
function capturedToAdminRecord(
  item: AdminCapturedRecord,
  sourceId: string,
  resource: Record<string, unknown>,
  seq: number,
  localValues?: AdminLocalValues,
): AdminRecord {
  const attributes = { ...item.attributes }
  const reatomKind = attributes['reatom.kind'] as AdminReatomKind | undefined
  const frameId =
    typeof attributes['reatom.frame.id'] === 'string'
      ? attributes['reatom.frame.id']
      : undefined
  const reatomName =
    typeof attributes['reatom.name'] === 'string'
      ? attributes['reatom.name']
      : undefined
  const start = item.type === 'span' ? item.startTimeMs : item.timeMs
  const eventName = item.type === 'log' ? item.eventName : undefined
  const record: AdminRecord = {
    id: `${sourceId}:${item.type}:${item.spanId}:${frameId ?? start}:${eventName ?? ''}:${seq}`,
    sourceId,
    kind: item.type,
    traceId: item.traceId,
    spanId: item.spanId,
    name: item.type === 'span' ? item.name : (reatomName ?? eventName ?? ''),
    start,
    attributes,
    resource: { ...resource, ...item.resourceAttributes },
    links: (item.links ?? []).map((link) => {
      const reason = link.attributes?.['reatom.link.reason']
      const frameId = link.attributes?.['reatom.frame.id']
      return {
        traceId: link.traceId,
        spanId: link.spanId,
        ...(reason === 'computed.dependency' || reason === 'route.page'
          ? { reason }
          : {}),
        ...(typeof frameId === 'string' ? { frameId } : {}),
      }
    }),
    causeIds: asStringArray(attributes['reatom.cause.ids']),
    ...(item.parentSpanId ? { parentSpanId: item.parentSpanId } : {}),
    ...(item.type === 'span'
      ? { end: item.endTimeMs }
      : { eventName, ...('body' in item ? { body: item.body } : {}) }),
    ...(reatomKind ? { reatomKind } : {}),
    ...(frameId ? { frameId } : {}),
    ...(reatomName !== undefined && ATOMS_WITH_NAME.has(reatomKind ?? '')
      ? { atomName: reatomName }
      : {}),
    ...(localValues !== undefined ? { [LOCAL_VALUES]: localValues } : {}),
  }
  const outcome = attributes['reatom.outcome']
  if (typeof outcome === 'string' && OUTCOMES.has(outcome))
    record.outcome = outcome as AdminRecordOutcome
  if (item.status?.code === 'error') {
    record.outcome ??= 'error'
    record.error = { message: item.status.message }
  }
  if (
    !record.error &&
    record.outcome !== 'abort' &&
    record.outcome !== 'suspense'
  ) {
    const failure = capturedFailure(record)
    if (failure) {
      record.outcome = 'error'
      record.error = failure
    }
  }
  return record
}

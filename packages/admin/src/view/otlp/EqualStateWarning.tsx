import {
  changesSince,
  type Computed,
  computed,
  getListNext,
  type LLNode,
} from '@reatom/core'

import type { AdminRecord, OtlpAdmin } from '../../otlp'
import { Icon, tokens, type } from '../design-system'
import { adminSettings } from '../settings'
import {
  appendEqualStateRecordIds,
  equalStateKey,
  isEqualStateCandidate,
  type OverviewValues,
} from './frameValues'

type EqualStateSnapshot = { equal: ReadonlySet<string> }

const EMPTY_SNAPSHOT: EqualStateSnapshot = { equal: new Set<string>() }
const indexes = new WeakMap<OtlpAdmin, Computed<EqualStateSnapshot>>()
const message =
  'Captured state is structurally equal to the previous captured state'

export const EqualStateWarning = ({
  admin,
  record,
  detail = false,
}: {
  admin: OtlpAdmin
  record: () => AdminRecord
  detail?: boolean
}) => {
  const settings = adminSettings()
  let index = indexes.get(admin)
  if (!index) {
    let epoch = -1
    let version = -1
    let contentRevision = -1
    let tail: LLNode<AdminRecord> | null = null
    let previous = new Map<string, OverviewValues>()
    let lastStarts = new Map<string, number>()
    let equal = new Set<string>()
    let snapshot: EqualStateSnapshot = EMPTY_SNAPSHOT
    index = computed(() => {
      if (!settings.equalStateWarnings()) {
        if (epoch !== -1) {
          epoch = -1
          version = -1
          contentRevision = -1
          tail = null
          previous = new Map()
          lastStarts = new Map()
          equal = new Set()
          snapshot = EMPTY_SNAPSHOT
        }
        return EMPTY_SNAPSHOT
      }
      const source = admin.store.recordList()
      const currentEpoch = admin.store.recordEpoch()
      const content = admin.store.contentChanges()
      if (
        epoch === currentEpoch &&
        contentRevision === content.semanticRevision &&
        version !== -1
      ) {
        if (version === source.version) return snapshot
        const changes = changesSince(version, source)
        let cursor = tail
        const tailOnly = !!changes?.every((change) => {
          if (change.kind !== 'insert' || change.after !== cursor) return false
          if (change.nodes.length)
            cursor = change.nodes[change.nodes.length - 1]!
          return true
        })
        if (tailOnly) {
          const batch: AdminRecord[] = []
          let inOrder = true
          for (const change of changes!) {
            if (change.kind === 'insert') {
              for (let i = 0; i < change.nodes.length; i++) {
                const node = change.nodes[i]!
                if (!isEqualStateCandidate(node)) continue
                const prevStart = lastStarts.get(equalStateKey(node))
                if (prevStart !== undefined && node.start < prevStart)
                  inOrder = false
                batch.push(node)
              }
            }
          }
          if (inOrder) {
            const added =
              batch.length > 0
                ? appendEqualStateRecordIds(batch, previous, equal, lastStarts)
                : 0
            version = source.version
            tail = source.tail
            if (added > 0) snapshot = { equal }
            return snapshot
          }
        }
      }
      const all: AdminRecord[] = []
      for (let node = source.head; node; node = getListNext(source, node)) {
        if (isEqualStateCandidate(node)) all.push(node)
      }
      previous = new Map()
      lastStarts = new Map()
      equal = new Set()
      appendEqualStateRecordIds(all, previous, equal, lastStarts)
      epoch = currentEpoch
      version = source.version
      contentRevision = content.semanticRevision
      tail = source.tail
      return (snapshot = { equal })
    }, '_Admin.equalStateWarnings')
    indexes.set(admin, index)
  }
  const warnings = index
  return (
    <>
      {() =>
        warnings().equal.has(record().id) ? (
          <span
            data-equal-state-warning=""
            role="note"
            aria-label={message}
            title={message}
            css={`
              ${type.meta} display: inline-flex;
              align-items: center;
              gap: 4px;
              flex: none;
              color: ${tokens.warning};
            `}
          >
            <Icon name="error" />
            {detail ? message : null}
          </span>
        ) : null
      }
    </>
  )
}

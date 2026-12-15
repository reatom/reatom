import type { AdminRecord, OtlpAdmin } from '../../otlp'
import { isStateWrite, recordMatches } from '../../otlp'
import { isAbortOrSuspense } from '../../otlp/inProgress'
import type { FilterMode } from '../../types'

export interface FocusAtomTarget {
  atomName: string
  recordId?: string
  sourceId?: string
}

/**
 * Reveals this atom's state write in the active record timeline. `recordId` or
 * `sourceId` picks that source. A name-only target uses the latest state write.
 * Quick filters that hide the record are cleared first, so the selected row is
 * available to the virtual scroller.
 */
export function focusAtomOnTimeline(
  admin: OtlpAdmin,
  target: string | FocusAtomTarget,
): boolean {
  const request = typeof target === 'string' ? { atomName: target } : target
  const record = resolveFocusRecord(admin, request)
  if (!record) return false
  admin.timelineUnit.set('records')
  admin.view.set('timeline')
  if (admin.causalEnabled()) {
    admin.selectRecord(record)
    const row = admin.causal.selectedRow()
    // A State write can be represented by its span in Causal.
    if (!row || admin.causal.hiddenSelection())
      clearQuickFiltersHiding(admin, row?.record() ?? record)
    if (row) admin.causal.virtual.scrollToItem(row, 'start')
  } else {
    if (!admin.ganttRecordIds().has(record.id))
      clearQuickFiltersHiding(admin, record)
    admin.ganttSelection.select(record)
    admin.gantt.virtual.scrollToItem(record, 'start')
  }
  return true
}

function resolveFocusRecord(
  admin: OtlpAdmin,
  target: FocusAtomTarget,
): AdminRecord | undefined {
  if (target.recordId !== undefined) {
    const exact =
      admin.store.byId(target.recordId) ??
      admin.inProgress().find((record) => record.id === target.recordId)
    if (exact) return exact
  }
  const records = admin.byAtom(target.atomName).filter((record) => {
    if (target.sourceId === undefined) return true
    return record.sourceId === target.sourceId
  })
  let record = records[records.length - 1]
  for (let index = records.length - 1; index >= 0; index -= 1) {
    const candidate = records[index]
    if (candidate && isStateWrite(candidate)) {
      record = candidate
      break
    }
  }
  return record
}

function clearQuickFiltersHiding(admin: OtlpAdmin, record: AdminRecord) {
  const mode = admin.filterMode()
  const name = admin.filterName().trim()
  if (name !== '' && predicateHides(mode, recordMatches(record, { name }))) {
    admin.filterName.set('')
  }
  const query = admin.filterQuery().trim()
  if (query !== '' && predicateHides(mode, recordMatches(record, { query }))) {
    admin.filterQuery.set('')
  }
  const hasError = admin.filterHasError()
  if (
    hasError !== undefined &&
    predicateHides(mode, recordMatches(record, { hasError }))
  ) {
    admin.filterHasError.set(undefined)
  }
  const reatomKind = admin.filterReatomKind()
  if (
    reatomKind !== undefined &&
    predicateHides(mode, recordMatches(record, { reatomKind }))
  ) {
    admin.filterReatomKind.set(undefined)
  }
  const kind = admin.filterKind()
  if (
    kind !== undefined &&
    predicateHides(mode, recordMatches(record, { kind }))
  ) {
    admin.filterKind.set(undefined)
  }
  // After removing conflicting chips, check the expression with the same
  // indexed filter used by the timeline. Causal rows can be snapshots.
  if (
    admin.filter().calculator &&
    predicateHides(
      mode,
      admin.matchedRecords().some((entry) => entry.id === record.id),
    )
  ) {
    admin.filterCalculator.set('')
  }
  if (!admin.showAbortAndSuspense() && isAbortOrSuspense(record)) {
    admin.showAbortAndSuspense.setTrue()
  }
  if (!admin.showMountLogs() && admin.mountLogIds().has(record.id)) {
    admin.showMountLogs.setTrue()
  }
}

function predicateHides(mode: FilterMode, matches: boolean): boolean {
  if (mode === 'highlight') return false
  if (mode === 'hide' || mode === 'exclude') return matches
  return !matches
}

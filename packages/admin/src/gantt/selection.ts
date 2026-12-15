import type { Action, Computed } from '@reatom/core'
import { action, effect } from '@reatom/core'

import type { AdminRecord } from '../otlp/ingest'
import type { Gantt, GanttMode } from './reatomGantt'

/**
 * Admin selection is a record id. Gantt selection is the record object.
 * `connect` copies the admin record onto the Gantt (expanding waterfall
 * ancestors so a child is actually in the row list). `select` and `move` write
 * both sides together.
 */
export interface GanttRecordSelectionSource {
  selectedRecord: Computed<AdminRecord | null>
  selectRecord: (record: AdminRecord | null) => void
  visibleRecords: Computed<ReadonlyArray<AdminRecord>>
}

export interface GanttRecordSelection {
  select: Action<[record: AdminRecord | null], void>
  move: Action<[delta: number], void>
  /** Start the admin → Gantt sync. Unsubscribe when the timeline unmounts. */
  connect: () => () => void
}

export function reatomGanttRecordSelection(
  gantt: Gantt<AdminRecord>,
  source: GanttRecordSelectionSource,
  name = '_Admin.otlp.gantt.selection',
): GanttRecordSelection {
  const select = action((record: AdminRecord | null) => {
    source.selectRecord(record)
    gantt.select(record)
    if (record !== null) gantt.scrollToRow(record)
  }, `${name}.select`)

  const move = action((delta: number) => {
    if (gantt.rows().length === 0) return
    gantt.moveSelection(delta)
    const next = gantt.selected()
    if (source.selectedRecord() !== next) source.selectRecord(next)
  }, `${name}.move`)

  let stop: (() => void) | undefined
  const connect = () => {
    stop?.()
    let revealed: AdminRecord | null = null
    let lastMode: GanttMode | undefined
    const sync = effect(() => {
      const record = source.selectedRecord()
      const records = source.visibleRecords()
      if (gantt.selected() !== record) gantt.select(record)
      const mode = gantt.mode()
      if (lastMode !== mode) {
        lastMode = mode
        revealed = null
      }
      if (record === null || !records.includes(record)) {
        revealed = null
        return
      }
      if (record === revealed) return
      gantt.scrollToRow(record)
      revealed = record
    }, `${name}.sync`)
    stop = () => sync.unsubscribe()
    return stop
  }

  return { select, move, connect }
}

import type { AdminRecord, OtlpAdmin } from '../../otlp'

/** Leave context on both sides, including around zero-duration events. */
export function zoomToRecord(admin: OtlpAdmin, record: AdminRecord) {
  const { gantt } = admin
  const range = gantt.range()
  if (!range) return
  const end = admin.ganttEnd(record) ?? record.start
  const padding = Math.max(1, (end - record.start) / 10)
  gantt.timeWindow.set({ start: record.start - padding, end: end + padding })
  gantt.scrollToRow(record)
}

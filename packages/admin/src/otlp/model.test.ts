import { notify } from '@reatom/core'
import { expect, test } from 'test'

import { ADMIN_GANTT_ROW_HEIGHT } from '../gantt'
import { reatomOtlpMcp } from '../mcp'
import { ADMIN_FRAME } from '../root'
import { reatomOtlpAdmin } from './chrome'
import { isInProgressRecord } from './inProgress'

const ms = (value: number) => String(BigInt(value) * 1_000_000n)

const span = (
  name: string,
  spanId: string,
  outcome?: string,
  traceId = 'trace-1',
) => ({
  traceId,
  spanId,
  name,
  startTimeUnixNano: ms(10),
  endTimeUnixNano: ms(20),
  ...(outcome ? { attributes: { 'reatom.outcome': outcome } } : {}),
})

const log = (eventName: string, spanId: string, time = 15) => ({
  traceId: 'trace-1',
  spanId,
  eventName,
  timeUnixNano: ms(time),
  body: eventName,
})

// These tests exercise the legacy waterfall tree and its expansion state.
const setup = () => {
  const admin = reatomOtlpAdmin({
    sourceId: 'local',
    resource: { 'service.name': 'local' },
  })
  ADMIN_FRAME.run(() => admin.causalEnabled.setFalse())
  return admin
}

test('gantt, view, and selection history live on the admin model', () => {
  const admin = setup()
  ADMIN_FRAME.run(() => {
    expect(admin.view()).toBe('timeline')
    expect(admin.gantt).toBe(admin.gantt)
    admin.ingest([
      span('first', 's1'),
      span('second', 's2'),
      log('reatom.log', 's1'),
    ])
    const first = admin.records().find((record) => record.name === 'first')!
    const second = admin.records().find((record) => record.name === 'second')!
    admin.selectRecord(first)
    admin.selectRecord(second)
    expect(admin.canSelectionBack()).toBe(true)
    admin.selectionBack()
    expect(admin.selectedRecord()).toBe(first)
    expect(admin.canSelectionForward()).toBe(true)
    admin.selectionForward()
    expect(admin.selectedRecord()).toBe(second)
    expect(admin.selectionHistory()).toEqual([first.id, second.id])
    expect(admin.spanCountByTrace().get('trace-1')).toBe(2)
    expect(admin.highlightedLogIds().size).toBe(1)
    admin.view.set('graph')
    expect(admin.view()).toBe('graph')
    notify()
    expect(admin.gantt.selected()?.name).toBe('second')
  })
})

test('name search filters gantt rows and restores them when cleared', () => {
  const admin = setup()
  ADMIN_FRAME.run(() => {
    admin.ingest([
      span('makeMove', 's1'),
      span('board', 's2'),
      span('winner', 's3'),
    ])
    expect(admin.gantt.rows().map((record) => record.name)).toEqual(
      expect.arrayContaining(['makeMove', 'board', 'winner']),
    )
    admin.filterName.set('makeMove')
    expect(admin.gantt.rows().map((record) => record.name)).toEqual([
      'makeMove',
    ])
    admin.filterName.set('make')
    expect(admin.gantt.rows().map((record) => record.name)).toEqual([
      'makeMove',
    ])
    admin.filterName.set('WIN')
    expect(admin.gantt.rows().map((record) => record.name)).toEqual(['winner'])
    admin.filterName.set('')
    expect(admin.gantt.rows().map((record) => record.name)).toEqual(
      expect.arrayContaining(['makeMove', 'board', 'winner']),
    )
  })
})

test('default quick filter hides abort and suspense and counts them', () => {
  const admin = setup()
  ADMIN_FRAME.run(() => {
    admin.ingest([
      span('ok', 'ok'),
      span('stop', 'stop', 'abort'),
      span('wait', 'wait', 'suspense'),
      log('child.log', 'stop'),
    ])
    expect(admin.records()).toHaveLength(4)
    expect(admin.abortSuspenseCount()).toBe(2)
    expect(admin.hiddenAbortSuspenseCount()).toBe(2)
    expect(admin.showAbortAndSuspense()).toBe(false)
    const names = admin.gantt.rows().map((record) => record.name)
    expect(names).toContain('ok')
    expect(names).toContain('child.log')
    expect(names).not.toContain('stop')
    expect(names).not.toContain('wait')
    expect(names).not.toContain('In progress')
    admin.showAbortAndSuspense.setTrue()
    expect(admin.hiddenAbortSuspenseCount()).toBe(0)
    expect(admin.abortSuspenseCount()).toBe(2)
    admin.gantt.expandAll()
    expect(admin.gantt.rows().map((record) => record.name)).toEqual(
      expect.arrayContaining(['ok', 'stop', 'wait', 'child.log']),
    )
  })
})

test('in-progress placeholder is only in the gantt and is replaced in place', () => {
  const admin = setup()
  const mcp = reatomOtlpMcp(admin)
  ADMIN_FRAME.run(() => {
    admin.ingest([log('reatom.log', 'open', 40)])
    expect(admin.records()).toHaveLength(1)
    expect(admin.records().some(isInProgressRecord)).toBe(false)
    const placeholder = admin.gantt
      .rows()
      .find((record) => record.name === 'In progress')
    expect(placeholder).toBeDefined()
    expect(placeholder!.outcome).toBe('pending')
    expect(placeholder!.spanId).toBe('open')
    expect(admin.gantt.isExpanded(placeholder!)).toBe(true)
    expect(admin.gantt.rows().map((record) => record.name)).toEqual([
      'In progress',
      'reatom.log',
    ])
    const summary = mcp.summary()
    expect(summary.ok).toBe(true)
    if (!summary.ok) return
    expect(summary.header.recordCount).toBe(1)
    const search = mcp.search()
    expect(search.ok).toBe(true)
    if (!search.ok) return
    expect(search.data.map((row) => row.name)).toEqual(['reatom.log'])

    admin.ganttSelection.select(placeholder!)
    expect(admin.selectedRecordId()).toBe(placeholder!.id)
    admin.ingest([span('reply', 'open')])
    const reply = admin.records().find((record) => record.name === 'reply')!
    expect(admin.gantt.rows().some(isInProgressRecord)).toBe(false)
    expect(admin.records().some(isInProgressRecord)).toBe(false)
    expect(admin.gantt.selected()).toBe(reply)
    expect(admin.selectedRecord()).toBe(reply)
    expect(admin.gantt.isExpanded(reply)).toBe(true)
    expect(admin.gantt.rows().map((record) => record.name)).toEqual([
      'reply',
      'reatom.log',
    ])
    expect(admin.selectionHistory()).toEqual([reply.id])
    expect(mcp.summary().header.recordCount).toBe(2)
  })
})

test('an earlier log replaces the in-progress record', () => {
  const admin = setup()
  ADMIN_FRAME.run(() => {
    admin.ingest([log('late', 'open', 80)])
    const before = admin.inProgress()[0]!
    expect(before.start).toBe(80)
    expect(admin.gantt.isExpanded(before)).toBe(true)
    admin.ingest([log('early', 'open', 20)])
    const after = admin.inProgress()[0]!
    expect(after).not.toBe(before)
    expect(before.start).toBe(80)
    expect(after.start).toBe(20)
    expect(
      admin.gantt.rows().find((record) => record.name === 'In progress'),
    ).toBe(after)
    expect(admin.gantt.isExpanded(after)).toBe(true)
  })
})

test('waterfall follows 50,000 records, pauses on selection and adopts pending spans', () => {
  const admin = setup()
  ADMIN_FRAME.run(() => {
    const { gantt, followLive } = admin
    gantt.virtual.viewportSize.set(ADMIN_GANTT_ROW_HEIGHT * 10)
    followLive.setTrue()
    const size = 25_000
    admin.ingest(
      Array.from({ length: size }, (_, i) => log('tick', String(i), i)),
    )
    notify()
    expect(gantt.rows()).toHaveLength(size * 2)
    expect(gantt.virtual.items().length).toBeLessThan(30)
    expect(gantt.virtual.items().at(-1)).toBe(gantt.rows().at(-1))
    const pending = admin.inProgress()[100]!
    admin.ganttSelection.select(pending)
    expect(followLive()).toBe(false)
    const { virtual } = admin.causal
    virtual.viewportSize.set(260)
    virtual.scrollTo(200 * admin.causal.rowHeight() + 5)
    notify()
    const anchor = virtual.captureAnchor()!
    admin.ingest(
      Array.from({ length: size }, (_, i) => span('reply', String(i))),
    )
    notify()
    expect(virtual.captureAnchor()?.item).toBe(anchor.item)
    expect(virtual.captureAnchor()?.offset).toBe(5)
    expect(admin.records()).toHaveLength(size * 2)
    expect(admin.inProgress()).toHaveLength(0)
    expect(gantt.expanded().size).toBe(size)
    expect(gantt.isExpanded(pending)).toBe(false)
    expect(gantt.rows()).toHaveLength(size * 2)
    expect(gantt.selected()?.name).toBe('reply')
    expect(gantt.selected()?.spanId).toBe('100')
    expect(gantt.virtual.items().includes(gantt.selected()!)).toBe(true)
    admin.disposeModel()
  })
})

for (const mode of ['waterfall', 'log'] as const) {
  test(`${mode} keeps pending row identity for keyboard and history navigation`, () => {
    const admin = setup()
    ADMIN_FRAME.run(() => {
      const { gantt, ganttSelection } = admin
      gantt.mode.set(mode)
      gantt.virtual.viewportSize.set(ADMIN_GANTT_ROW_HEIGHT)
      admin.ingest([log('a', '1', 10), log('b', '2', 20), log('c', '3', 30)])
      notify()

      const pending = admin.inProgress()[1]!
      ganttSelection.select(pending)
      notify()
      expect(gantt.selected() === pending).toBe(true)
      const index = gantt.rows().indexOf(pending)
      expect(index).toBeGreaterThan(0)
      ganttSelection.move(1)
      notify()
      expect(gantt.selected()).toBe(gantt.rows()[index + 1])
      if (mode === 'waterfall') expect(gantt.selected()?.name).toBe('b')

      admin.selectionBack()
      notify()
      expect(admin.selectedRecord()).toBe(pending)
      expect(gantt.selected()).toBe(pending)
      expect(gantt.virtual.captureAnchor()?.item).toBe(pending)
      admin.disposeModel()
    })
  })
}

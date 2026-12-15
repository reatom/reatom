import { atom, computed, reatomListMap, wrap } from '@reatom/core'

import type { Gantt, GanttTime } from '../../gantt'
import { ADMIN_GANTT_ROW_HEIGHT as ROW_HEIGHT } from '../../gantt'
import type { GanttRecordSelection } from '../../gantt/selection'
import type { AdminRecord, OtlpAdmin } from '../../otlp'
import { recordHasError, recordLabel } from '../../otlp'
import {
  analyticsContinuationText,
  analyticsShareText,
  type AnalyticsPathNode,
} from '../../otlp/analytics'
import {
  Button,
  EmptyState,
  Icon,
  SelectField,
  Toolbar,
  ToolbarGroup,
  ToolbarSpacer,
  focusVisible,
  kindTokens,
  radius,
  scrollable,
  space,
  tokens,
  truncate,
  type,
  visuallyHidden,
} from '../design-system'
import { TimelineModes, FollowLive, TimeControls } from './TimelineControls'
import { zoomToRecord } from './zoomToRecord'
import { EqualStateWarning } from './EqualStateWarning'
import { KindMark } from './KindMark'
import {
  recordKindIcon,
  recordRowDescription,
  recordStatusIcon,
} from './recordKind'

const INDENT = 12
const CHEVRON = 16

const COLUMNS =
  'var(--admin-gantt-label-width) var(--admin-gantt-metrics) minmax(0, 1fr)'
let ganttUiCounter = 0

export function formatAxisOffset(offsetMs: number): string {
  const sign = offsetMs < 0 ? '-' : ''
  const abs = Math.abs(offsetMs)
  if (abs < 1000) return `${sign}${Math.round(abs)}ms`
  if (abs < 60_000) {
    const seconds = abs / 1000
    return `${sign}${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`
  }
  if (abs < 3_600_000) return `${sign}${Math.round(abs / 60_000)}m`
  if (abs < 86_400_000) return `${sign}${Math.round(abs / 3_600_000)}h`
  return `${sign}${Math.round(abs / 86_400_000)}d`
}

// Keep adjacent ticks distinct even inside a short span far from capture start.
function formatRulerOffset(windowMs: number, offset: number) {
  if (windowMs < 10) return `${Number(offset.toFixed(2))}ms`
  if (windowMs < 10_000) return `${Math.round(offset)}ms`
  if (windowMs < 600_000) return `${Number((offset / 1000).toFixed(1))}s`
  return formatAxisOffset(offset)
}

function recordDuration(record: AdminRecord): string {
  if (record.end === undefined) return ''
  return formatAxisOffset(Math.max(0, record.end - record.start))
}

export interface GanttColumn<Node> {
  id: string
  header: string
  width: string
  render: (node: Node) => Element | string
}

export interface GanttRowRenderContext {
  rowIndex: () => number
  onInspect?: () => void
}

export interface GanttRowAdapter<Node> {
  labelHeader: string
  ariaLabel: string
  columns?: Array<GanttColumn<Node>>
  axisLabel: (time: GanttTime, fraction: number) => string
  summary: () => string
  empty: () => Element
  live: boolean
  renderRow: (row: Node, ctx: GanttRowRenderContext) => Element
  toolbar?: () => Element | null
}

const sessionCount = new Intl.NumberFormat(undefined)

export interface OtlpGanttChartProps<Node, Key = Node> {
  gantt: Gantt<Node, Key>
  admin: OtlpAdmin
  adapter: GanttRowAdapter<Node>
  /** Opens the frame card for the row that was just selected. */
  onInspect?: () => void
}

export function recordRowAdapter(
  admin: OtlpAdmin,
  selection: GanttRecordSelection,
): GanttRowAdapter<AdminRecord> {
  return {
    labelHeader: 'Event',
    ariaLabel: 'Timeline',
    axisLabel: (time, fraction) =>
      formatRulerOffset(
        time.end - time.start,
        time.start -
          (admin.gantt.range()?.start ?? time.start) +
          (time.end - time.start) * fraction,
      ),
    summary: () => {
      const rowCount = admin.gantt.rows().length
      const time = admin.gantt.visibleTime()
      const span = time === null ? 0 : Math.max(0, time.end - time.start)
      const noun = rowCount === 1 ? 'row' : 'rows'
      return `${rowCount} ${noun} · ${formatAxisOffset(span)}`
    },
    renderRow: (row, ctx) => (
      <GanttRow
        gantt={admin.gantt}
        admin={admin}
        row={row}
        rowIndex={ctx.rowIndex}
        onInspect={ctx.onInspect}
        isSelected={() => admin.selectedRecordId() === row.id}
        isHighlighted={() => admin.highlightedIds().has(row.id)}
        onSelect={() => selection.select(row)}
      />
    ),
    empty: () => {
      const filtered = admin.records().length > 0
      return (
        <EmptyState
          title={filtered ? 'No matching records' : 'No records yet'}
          description={
            filtered
              ? 'Reset filters to show the captured records again.'
              : 'Nothing has been captured. OpenTelemetry may have been created after the app atoms, skipGlobalExtension may be on, a filter may be dropping every span, or consent and kill switches may be off.'
          }
          action={
            filtered ? (
              <Button label="Reset filters" onClick={() => admin.resetFilter()}>
                Reset
              </Button>
            ) : (
              <a
                href="https://v1001.reatom.dev"
                css={`
                  color: ${tokens.accent};
                `}
              >
                OpenTelemetry setup
              </a>
            )
          }
        />
      )
    },
    live: true,
  }
}

export function pathRowAdapter(
  admin: OtlpAdmin,
): GanttRowAdapter<AnalyticsPathNode> {
  const paths = admin.analytics.paths
  const columns: Array<GanttColumn<AnalyticsPathNode>> = [
    {
      id: 'sessions',
      header: 'Sessions',
      width: '88px',
      render: (node) => {
        return (
          <span
            css={`
              display: grid;
              gap: 2px;
              min-width: 0;
            `}
          >
            <span>{String(node.sessions)}</span>
            <span
              css={`
                display: block;
                height: 4px;
                background: ${tokens.surface3};
                border-radius: var(--admin-radius-2);
                overflow: hidden;
              `}
            >
              <span
                style:width={`${Math.max(0, Math.min(1, node.share)) * 100}%`}
                css={`
                  display: block;
                  height: 100%;
                  background: ${tokens.accent};
                `}
              />
            </span>
            <span
              css={`
                color: ${tokens.text3};
              `}
            >
              {analyticsShareText(node)}
            </span>
          </span>
        )
      },
    },
    {
      id: 'continue',
      header: 'Continue %',
      width: '72px',
      render: (node) => analyticsContinuationText(node),
    },
    {
      id: 'stops',
      header: 'Exit or entry',
      width: '96px',
      render: (node) =>
        node.direction === 'before'
          ? `Entered here ${node.stops}`
          : String(node.stops),
    },
    {
      id: 'median',
      header: 'Median on step',
      width: '96px',
      render: (node) => formatAxisOffset(node.durationMs.median),
    },
    {
      id: 'errors',
      header: 'Errors',
      width: '56px',
      render: (node) => String(node.sessionsWithErrors),
    },
  ]
  return {
    labelHeader: 'Step',
    ariaLabel: 'Paths',
    columns,
    axisLabel: (time, fraction) =>
      formatAxisOffset(time.start + (time.end - time.start) * fraction),
    summary: () => {
      const shown = admin.analytics.pathNodes()[0]?.sessions ?? 0
      const total = admin.analytics.segment().length
      const align = admin.analytics.align()
      const shownText = sessionCount.format(shown)
      if (align === undefined) return `Paths over ${shownText} sessions`
      return `Paths over ${shownText} of ${sessionCount.format(total)} sessions, aligned at ${align}, ${sessionCount.format(admin.analytics.leftOut())} without ${align} left out`
    },
    renderRow: (row, ctx) => (
      <PathGanttRow
        gantt={paths}
        row={row}
        rowIndex={ctx.rowIndex}
        columns={columns}
        onInspect={ctx.onInspect}
      />
    ),
    toolbar: () => <PathsToolbar admin={admin} />,
    empty: () => (
      <EmptyState
        title="No paths"
        description="No sessions in this segment have the aligned step."
      />
    ),
    live: false,
  }
}

const GanttRow = ({
  gantt,
  admin,
  row,
  rowIndex,
  onInspect,
  isSelected,
  isHighlighted,
  onSelect,
}: {
  gantt: Gantt<AdminRecord>
  admin: OtlpAdmin
  row: AdminRecord
  rowIndex: () => number
  onInspect?: () => void
  isSelected: () => boolean
  isHighlighted: () => boolean
  onSelect: () => void
}) => {
  const label = recordLabel(row)
  const duration = recordDuration(row)
  const depth = computed(() => gantt.depth(row), `_Admin.gantt.row.depth`)
  const geometry = computed(() => gantt.bar(row), '_Admin.gantt.row.bar')
  const hasChildren = computed(
    () => gantt.mode() === 'waterfall' && gantt.children(row).length > 0,
    `_Admin.gantt.row.hasChildren`,
  )
  const expanded = computed(
    () => hasChildren() && gantt.isExpanded(row),
    `_Admin.gantt.row.expanded`,
  )
  /**
   * Whole-trace count for waterfall roots. Hidden in log mode; `1` is not
   * shown.
   */
  const spanCount = computed(
    () =>
      row.kind === 'span' && depth() === 0 && gantt.mode() === 'waterfall'
        ? admin.spanCountByTrace().get(row.traceId)
        : undefined,
    `_Admin.gantt.row.spanCount`,
  )
  const kindName = computed(
    () => recordKindIcon(row, admin.mountLogIds()),
    `_Admin.gantt.row.kind`,
  )
  const statusName = recordStatusIcon(row)

  return (
    <div
      role="row"
      tabindex={-1}
      data-testid="gantt-row"
      data-record-id={row.id}
      data-depth={() => String(depth())}
      data-kind={row.kind}
      data-outcome={row.outcome ?? ''}
      data-band={() =>
        kindName() === 'action' && hasChildren() ? 'true' : 'false'
      }
      aria-label={label}
      aria-description={() =>
        recordRowDescription(row, {
          spanCount: spanCount(),
          duration,
          mountIds: admin.mountLogIds(),
        })
      }
      aria-level={() => depth() + 1}
      aria-expanded={() => (hasChildren() ? expanded() : undefined)}
      aria-rowindex={rowIndex}
      aria-selected={isSelected}
      data-highlighted={() => (isHighlighted() ? 'true' : 'false')}
      title={() =>
        `${label} · +${formatAxisOffset(row.start - (gantt.range()?.start ?? row.start))}${duration ? ' · ' + duration : ''}`
      }
      css={`
        box-sizing: border-box;
        display: grid;
        grid-template-columns: ${COLUMNS};
        align-items: center;
        height: ${ROW_HEIGHT}px;
        border-bottom: 1px solid ${tokens.border1};
        background: ${tokens.canvas};
        color: ${tokens.text1};
        ${type.data}
        cursor: pointer;
        &[data-band='true']:not([aria-selected='true']):not(:hover) {
          background: color-mix(
            in oklch,
            ${kindTokens.action} 7%,
            ${tokens.canvas}
          );
        }
        [data-admin-colors='false']
          &[data-band='true']:not([aria-selected='true']):not(:hover) {
          background: ${tokens.canvas};
        }
        &:hover {
          background: ${tokens.surface2};
        }
        &[aria-selected='true'] {
          box-shadow: inset 3px 0 0 ${tokens.accent};
          background: color-mix(
            in oklch,
            ${tokens.accent} 24%,
            ${tokens.canvas}
          );
        }
        &[data-highlighted='true'] {
          box-shadow: inset 3px 0 0 ${tokens.accent};
        }
      `}
      on:dblclick={(event: MouseEvent) => {
        if (event.target instanceof Element && event.target.closest('button'))
          return
        zoomToRecord(admin, row)
      }}
      on:click={(event: MouseEvent) => {
        onSelect()
        onInspect?.()
        if (event.currentTarget instanceof HTMLElement) {
          event.currentTarget
            .closest<HTMLElement>('[data-testid="otlp-gantt"]')
            ?.focus()
        }
      }}
    >
      <div
        role="gridcell"
        data-gantt-label=""
        style:padding-left={() =>
          `min(${depth() * INDENT + 8}px, max(8px, var(--admin-gantt-label-width) - 164px))`
        }
        css={`
          display: flex;
          box-sizing: border-box;
          container: event-name / inline-size;
          border-right: 1px solid ${tokens.border1};
          flex-direction: column;
          justify-content: center;
          align-items: stretch;
          gap: 0;
          min-width: 0;
          height: 100%;
          position: relative;
          padding-right: var(--admin-space-8);
        `}
      >
        <div
          css={`
            display: flex;
            align-items: center;
            gap: var(--admin-space-4);
            min-width: 0;
            width: 100%;
            position: relative;
            &[data-nested='true']::before {
              content: '';
              position: absolute;
              width: 8px;
              height: 18px;
              bottom: 50%;
              left: -10px;
              border-left: 1px solid ${tokens.border2};
              border-bottom: 1px solid ${tokens.border2};
              border-bottom-left-radius: ${radius[4]};
            }
          `}
          data-nested={() => String(depth() > 0)}
        >
          {() =>
            hasChildren() ? (
              <button
                type="button"
                data-testid="gantt-expand"
                aria-expanded={expanded}
                aria-label={() =>
                  expanded() ? `Collapse ${label}` : `Expand ${label}`
                }
                css={`
                  ${focusVisible}
                  appearance: none;
                  display: inline-flex;
                  align-items: center;
                  justify-content: center;
                  width: ${CHEVRON}px;
                  height: 26px;
                  border-radius: ${radius[4]};
                  &:hover {
                    background: ${tokens.surface3};
                    color: ${tokens.accent};
                  }
                  padding: 0;
                  border: 0;
                  background: transparent;
                  color: ${tokens.text2};
                  cursor: pointer;
                  flex: 0 0 ${CHEVRON}px;
                `}
                on:click={(event: MouseEvent) => {
                  event.stopPropagation()
                  gantt.toggle(row)
                  if (event.currentTarget instanceof HTMLElement) {
                    event.currentTarget
                      .closest<HTMLElement>('[data-testid="otlp-gantt"]')
                      ?.focus()
                  }
                }}
              >
                {() => (
                  <Icon name={expanded() ? 'chevron-down' : 'chevron-right'} />
                )}
              </button>
            ) : (
              <span
                aria-hidden="true"
                css={`
                  width: ${CHEVRON}px;
                  flex: 0 0 ${CHEVRON}px;
                `}
              />
            )
          }
          {() => <KindMark kind={kindName()} />}
          <EqualStateWarning admin={admin} record={() => row} />
          <span
            data-testid="gantt-row-label"
            css={`
              min-width: 0;
              flex: 1;
              overflow: hidden;
              color: ${recordHasError(row) ? tokens.error : tokens.text1};
            `}
          >
            <span
              css={`
                display: block;
                ${truncate} direction: rtl;
                text-align: left;
              `}
            >
              <bdi>{label}</bdi>
            </span>
          </span>
          {() => {
            const count = spanCount()
            if (count === undefined || count <= 1) return null
            return (
              <span
                data-testid="gantt-span-count"
                css={`
                  flex: 0 0 auto;
                  @container event-name (width < 235px) {
                    display: none;
                  }
                  ${type.meta}
                  color: ${tokens.text2};
                  background: ${tokens.surface2};
                  border-radius: ${radius[4]};
                  padding: 0 ${space[4]};
                  white-space: nowrap;
                `}
              >
                {`${count} spans`}
              </span>
            )
          }}
          {statusName ? (
            <span
              data-gantt-status=""
              css={`
                display: flex;
                flex: 0 0 auto;
                color: ${statusName === 'error' ? tokens.error : tokens.text2};
              `}
            >
              <Icon name={statusName} size={12} />
            </span>
          ) : null}
          {duration !== '' && (
            <span
              data-gantt-duration=""
              css={`
                flex: 0 0 auto;
                @container event-name (width < 160px) {
                  display: none;
                }
                color: ${tokens.text2};
                font-variant-numeric: tabular-nums;
              `}
            >
              {duration}
            </span>
          )}
        </div>
        {row.error?.message ? (
          <span
            data-testid="gantt-error-message"
            css={`
              display: block;
              color: ${tokens.error};
              ${truncate} ${type.meta}
            `}
          >
            {row.error.message}
          </span>
        ) : null}
      </div>
      <div
        role="gridcell"
        data-gantt-track=""
        data-gantt-bars=""
        css={`
          position: relative;
          height: 100%;
          background: repeating-linear-gradient(
            to right,
            transparent 0 calc(var(--tick) - 1px),
            ${tokens.border1} calc(var(--tick) - 1px) var(--tick)
          );
          overflow: hidden;
        `}
      >
        <div
          data-testid="gantt-bar"
          data-record-kind={() => kindName()}
          data-instant={
            row.end === row.start ||
            (row.end === undefined && row.kind === 'log')
              ? 'true'
              : 'false'
          }
          data-status={statusName ?? ''}
          style:left={() => {
            const bar = geometry()
            if (!bar) return '0%'
            if (bar.left >= 0 && bar.left <= 1 && bar.width === 0)
              return `clamp(4px, ${bar.left * 100}%, 100% - 4px)`
            return `${bar.left * 100}%`
          }}
          style:visibility={() => {
            const bar = geometry()
            return !bar || bar.left > 1 || bar.left + bar.width < 0
              ? 'hidden'
              : 'visible'
          }}
          style:width={() => {
            const bar = geometry()
            if (bar === null || bar.width <= 0) return '2px'
            return `${bar.width * 100}%`
          }}
          css={`
            position: absolute;
            top: 50%;
            height: 10px;
            transform: translateY(-50%);
            min-width: 3px;
            border-radius: var(--admin-radius-2);
            background: var(--bar-color);
            &[data-instant='true'] {
              height: 7px;
              min-width: 7px;
              border-radius: 50%;
              transform: translate(-50%, -50%);
            }
            --bar-color: ${kindTokens.other};
            &[data-record-kind='action'] {
              --bar-color: ${kindTokens.action};
            }
            &[data-record-kind='atom'] {
              --bar-color: ${kindTokens.atom};
            }
            &[data-record-kind='computed'] {
              --bar-color: ${kindTokens.computed};
            }
            &[data-record-kind='effect'] {
              --bar-color: ${kindTokens.effect};
            }
            &[data-record-kind='log'] {
              --bar-color: ${kindTokens.log};
            }
            [data-admin-colors='false'] & {
              --bar-color: ${tokens.text3};
            }
            &[data-status='error'] {
              background: ${tokens.error};
            }
            &[data-status='abort'] {
              background: repeating-linear-gradient(
                135deg,
                ${tokens.text3} 0 2px,
                transparent 2px 5px
              );
            }
            &[data-status='pending'],
            &[data-status='suspense'] {
              background: repeating-linear-gradient(
                135deg,
                var(--bar-color) 0 4px,
                color-mix(in oklch, var(--bar-color) 35%, transparent) 4px 8px
              );
            }
            &[data-status='pending'] {
              mask-image: linear-gradient(90deg, black 70%, transparent);
            }
          `}
        />
      </div>
    </div>
  )
}

const pathDescription = (row: AnalyticsPathNode) => {
  if (row.direction === 'before')
    return `${row.label}, before the alignment point`
  if (row.direction === 'after')
    return `${row.label}, after the alignment point`
  return row.label
}

const PathGanttRow = ({
  gantt,
  row,
  rowIndex,
  columns,
  onInspect,
}: {
  gantt: Gantt<AnalyticsPathNode, string>
  row: AnalyticsPathNode
  rowIndex: () => number
  columns: Array<GanttColumn<AnalyticsPathNode>>
  onInspect?: () => void
}) => {
  const depth = computed(() => gantt.depth(row), `_Admin.gantt.path.depth`)
  const hasChildren = computed(
    () => gantt.children(row).length > 0,
    `_Admin.gantt.path.hasChildren`,
  )
  const expanded = computed(
    () => hasChildren() && gantt.isExpanded(row),
    `_Admin.gantt.path.expanded`,
  )
  const label = row.label
  return (
    <div
      role="row"
      tabindex={-1}
      data-testid="gantt-row"
      data-path-id={row.id}
      data-depth={() => String(depth())}
      aria-label={label}
      aria-description={() => pathDescription(row)}
      aria-level={() => depth() + 1}
      aria-expanded={() => (hasChildren() ? expanded() : undefined)}
      aria-rowindex={rowIndex}
      aria-selected={() => gantt.selected()?.id === row.id}
      title={label}
      css={`
        box-sizing: border-box;
        display: grid;
        grid-template-columns: ${COLUMNS};
        align-items: center;
        height: ${ROW_HEIGHT}px;
        border-bottom: 1px solid ${tokens.border1};
        background: ${tokens.canvas};
        color: ${tokens.text1};
        ${type.data}
        cursor: pointer;
        &:hover {
          background: ${tokens.surface2};
        }
        &[aria-selected='true'] {
          background: color-mix(
            in oklch,
            ${tokens.accent} 24%,
            ${tokens.canvas}
          );
        }
      `}
      on:click={(event: MouseEvent) => {
        gantt.select(row)
        onInspect?.()
        if (event.currentTarget instanceof HTMLElement) {
          event.currentTarget
            .closest<HTMLElement>('[data-testid="otlp-gantt"]')
            ?.focus()
        }
      }}
    >
      <div
        data-gantt-label=""
        style:padding-left={() =>
          `min(${depth() * INDENT + 8}px, max(8px, var(--admin-gantt-label-width) - 164px))`
        }
        css={`
          display: flex;
          align-items: center;
          gap: var(--admin-space-4);
          min-width: 0;
          height: 100%;
          padding-right: var(--admin-space-8);
        `}
      >
        {() =>
          hasChildren() ? (
            <button
              type="button"
              data-testid="gantt-expand"
              aria-expanded={expanded}
              aria-label={() =>
                expanded() ? `Collapse ${label}` : `Expand ${label}`
              }
              css={`
                ${focusVisible}
                appearance: none;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                width: ${CHEVRON}px;
                height: ${CHEVRON}px;
                padding: 0;
                border: 0;
                background: transparent;
                color: ${tokens.text2};
                cursor: pointer;
                flex: 0 0 ${CHEVRON}px;
              `}
              on:click={(event: MouseEvent) => {
                event.stopPropagation()
                gantt.toggle(row)
                if (event.currentTarget instanceof HTMLElement) {
                  event.currentTarget
                    .closest<HTMLElement>('[data-testid="otlp-gantt"]')
                    ?.focus()
                }
              }}
            >
              {() => (
                <Icon name={expanded() ? 'chevron-down' : 'chevron-right'} />
              )}
            </button>
          ) : (
            <span
              aria-hidden="true"
              css={`
                width: ${CHEVRON}px;
                flex: 0 0 ${CHEVRON}px;
              `}
            />
          )
        }
        <span
          data-testid="gantt-row-label"
          css={`
            min-width: 0;
            ${truncate}
            color: ${row.sessionsWithErrors > 0 ? tokens.error : tokens.text1};
          `}
        >
          {label}
        </span>
      </div>
      {columns.map((column) => (
        <div
          data-gantt-column={column.id}
          css={`
            display: var(--admin-metric-display);
            line-height: 14px;
            min-width: 0;
            padding-inline: var(--admin-space-4);
            color: ${tokens.text2};
            ${truncate}
          `}
        >
          {column.render(row)}
        </div>
      ))}
      <div
        data-gantt-track=""
        css={`
          position: relative;
          height: 10px;
          margin-inline: var(--admin-space-8);
        `}
      >
        <div
          data-testid="gantt-bar"
          data-bar-variant="aggregate"
          style:left={() => {
            const geometry = gantt.bar(row)
            return geometry === null ? '0%' : `${geometry.left * 100}%`
          }}
          style:width={() => {
            const geometry = gantt.bar(row)
            if (geometry === null || geometry.width <= 0) return '2px'
            return `${geometry.width * 100}%`
          }}
          css={`
            position: absolute;
            top: 0;
            bottom: 0;
            min-width: 2px;
            box-sizing: border-box;
            border-radius: var(--admin-radius-2);
            background: transparent;
            border: 1px solid ${tokens.accent};
          `}
        />
      </div>
    </div>
  )
}

const PathsToolbar = ({ admin }: { admin: OtlpAdmin }) => (
  <>
    <SelectField
      value={admin.analytics.alignChoice}
      label="Align at"
      options={() => {
        const current = admin.analytics.alignChoice()
        const options = [
          { value: '', label: 'Session start' },
          ...admin.analytics.breakdowns().page.map((row) => ({
            value: row.key,
            label: row.key,
          })),
        ]
        if (
          current !== '' &&
          !options.some((option) => option.value === current)
        ) {
          options.push({ value: current, label: current })
        }
        return options
      }}
    />
    <Button
      variant="secondary"
      label="Typical path"
      testId="gantt-typical-path"
      onClick={() => admin.analytics.expandTypicalPath()}
    >
      Typical path
    </Button>
    <Button
      variant="secondary"
      label="Open typical session"
      testId="gantt-open-typical-session"
      onClick={() => admin.openTypicalSession()}
    >
      Open typical session
    </Button>
  </>
)

export const OtlpGanttChart = <Node, Key = Node>({
  gantt,
  admin,
  adapter,
  onInspect,
}: OtlpGanttChartProps<Node, Key>) => {
  const uiId = ++ganttUiCounter
  const isEmpty = computed(
    () => gantt.rows().length === 0,
    `_Admin.gantt.isEmpty.${uiId}`,
  )
  const rowIndexes = computed(() => {
    const { offset, items } = gantt.virtual()
    return new Map(items.map((row, index) => [row, offset + index + 1]))
  }, `_Admin.gantt.rowIndexes.${uiId}`)
  const metrics = adapter.columns ?? []
  const metricWidth = metrics.reduce(
    (sum, column) => sum + parseFloat(column.width),
    0,
  )
  const metricTracks = metrics.map((column) => column.width).join(' ')
  const labelWidth = atom<number | null>(
    null,
    `_Admin.gantt.labelWidth.${uiId}`,
  )
  const paneWidth = atom(700, `_Admin.gantt.paneWidth.${uiId}`)
  // Step details retain all metrics when there is only room for names and time.
  const showMetrics = () => paneWidth() >= metricWidth + 300
  const metricsWidth = () => (showMetrics() ? metricWidth : 0)
  const maxLabelWidth = () => Math.max(140, paneWidth() - 112 - metricsWidth())
  const effectiveLabelWidth = () =>
    Math.min(
      labelWidth() ??
        Math.min(440, Math.max(180, Math.round(paneWidth() * 0.56))),
      maxLabelWidth(),
    )
  let resizing: { x: number; width: number } | null = null
  const resize = (width: number) =>
    labelWidth.set(Math.max(140, Math.min(maxLabelWidth(), width)))
  const sideWidth = () => metricsWidth() + effectiveLabelWidth()
  const ticks = () =>
    Math.max(1, Math.min(8, Math.floor((paneWidth() - sideWidth()) / 76)))
  const rowElements = reatomListMap(
    gantt.virtual,
    (row) =>
      adapter.renderRow(row, {
        rowIndex: () => rowIndexes().get(row) ?? 0,
        onInspect,
      }),
    `_Admin.gantt.rowElements.${uiId}`,
  )

  let pan: {
    pointerId: number
    x: number
    start: number
    end: number
    width: number
  } | null = null

  const placeCursor = (event: PointerEvent) => {
    const host = event.currentTarget
    if (!(host instanceof HTMLElement)) return
    const time = gantt.visibleTime()
    if (time === null || time.end <= time.start) {
      gantt.cursor.set(null)
      return
    }
    const rect = host.getBoundingClientRect()
    const trackWidth = rect.width - sideWidth()
    if (trackWidth <= 0) return
    const ratio = (event.clientX - rect.left - sideWidth()) / trackWidth
    if (ratio < 0 || ratio > 1) {
      gantt.cursor.set(null)
      return
    }
    gantt.cursor.set(time.start + (time.end - time.start) * ratio)
  }

  return (
    <section
      data-testid="otlp-gantt"
      style={() =>
        `--admin-gantt-label-width: ${effectiveLabelWidth()}px; --admin-gantt-metrics: ${showMetrics() ? metricTracks : ''}; --admin-metric-display: ${showMetrics() ? 'block' : 'none'}; --tick: ${100 / ticks()}%`
      }
      ref={(element) => {
        const sync = wrap(() => paneWidth.set(element.clientWidth))
        sync()
        const observer = new ResizeObserver(sync)
        observer.observe(element)
        return () => observer.disconnect()
      }}
      data-reatom-name="OtlpGanttChart"
      tabindex={0}
      role="treegrid"
      aria-label={adapter.ariaLabel}
      aria-rowcount={() => gantt.rows().length}
      css={`
        display: grid;
        container: gantt / inline-size;
        grid-template-rows: auto minmax(0, 1fr);
        height: 100%;
        min-height: 0;
        min-width: 0;
        outline: none;
        background: ${tokens.canvas};
        ${focusVisible}
      `}
    >
      <h2 css={visuallyHidden}>Timeline</h2>
      <div>
        <Toolbar>
          <TimelineModes admin={admin} width={paneWidth} />
          <ToolbarSpacer />
          <span
            data-testid="gantt-summary"
            title={adapter.summary}
            css={`
              ${type.meta}
              color: ${tokens.text2};
              font-variant-numeric: tabular-nums;
              ${truncate}
              min-width:0;
              max-width: 32%;
              @container gantt (width < 660px) {
                display: none;
              }
            `}
          >
            {() => adapter.summary()}
          </span>
          <TimeControls
            fit={() => gantt.fit()}
            zoom={(factor) => gantt.zoom(factor)}
            fitDisabled={() => !gantt.timeWindow() && !gantt.range()}
            disabled={() => {
              const time = gantt.visibleTime()
              return !time || time.end <= time.start
            }}
          />
          {adapter.live ? (
            <div css="display:flex; margin-left:auto;">
              <FollowLive admin={admin} />
            </div>
          ) : null}
        </Toolbar>
        {adapter.toolbar ? <Toolbar>{[adapter.toolbar()]}</Toolbar> : null}
      </div>
      <div
        css={`
          position: relative;
          min-height: 0;
          min-width: 0;
          display: grid;
          grid-template-rows: auto minmax(0, 1fr);
        `}
        on:pointermove={placeCursor}
        on:pointerleave={() => {
          if (pan === null) gantt.cursor.set(null)
        }}
      >
        <div
          css={`
            display: grid;
            grid-template-columns: ${COLUMNS};
            min-height: 22px;
            border-bottom: 1px solid ${tokens.border1};
            background: ${tokens.surface1};
            ${type.meta}
            color: ${tokens.text3};
          `}
        >
          <div
            css={`
              position: relative;
              display: flex;
              align-items: center;
              gap: 4px;
              padding: 2px 8px;
              min-width: 0;
              border-right: 1px solid ${tokens.border2};
            `}
          >
            <span
              css={`
                ${type.ui} ${truncate} flex:1;
                color: ${tokens.text2};
              `}
            >
              {adapter.labelHeader}
            </span>
            {() =>
              gantt.mode() === 'waterfall' ? (
                <ToolbarGroup>
                  <Button
                    variant="icon"
                    label="Expand all"
                    testId="gantt-expand-all"
                    disabled={isEmpty}
                    onClick={() => gantt.expandAll()}
                  >
                    <Icon name="chevron-down" />
                  </Button>
                  <Button
                    variant="icon"
                    label="Collapse all"
                    testId="gantt-collapse-all"
                    disabled={isEmpty}
                    onClick={() => gantt.collapseAll()}
                  >
                    <Icon name="chevron-right" />
                  </Button>
                </ToolbarGroup>
              ) : null
            }
            <div
              role="separator"
              aria-label="Timeline name width"
              aria-orientation="vertical"
              aria-valuenow={effectiveLabelWidth}
              aria-valuemin={140}
              aria-valuemax={maxLabelWidth}
              tabindex={0}
              title="Drag to resize names · Double-click to reset"
              css={`
                ${focusVisible}
                position:absolute;
                inset-block: 0;
                right: -5px;
                width: 10px;
                z-index: 1;
                cursor: col-resize;
                touch-action: none;
                &::after {
                  content: '';
                  position: absolute;
                  inset: 6px 4px;
                  background: ${tokens.text3};
                }
                &:hover::after,
                &:focus-visible::after,
                &:active::after {
                  background: ${tokens.accent};
                }
              `}
              on:pointerdown={(event: PointerEvent) => {
                if (
                  event.button !== 0 ||
                  !(event.currentTarget instanceof HTMLElement)
                )
                  return
                resizing = { x: event.clientX, width: effectiveLabelWidth() }
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              on:pointermove={(event: PointerEvent) => {
                if (resizing)
                  resize(resizing.width + event.clientX - resizing.x)
              }}
              on:lostpointercapture={() => {
                resizing = null
              }}
              on:dblclick={() => labelWidth.set(null)}
              on:keydown={(event: KeyboardEvent) => {
                if (
                  event.altKey ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey
                )
                  return
                if (event.key === 'Home') labelWidth.set(null)
                else if (event.key === 'ArrowLeft')
                  resize(effectiveLabelWidth() - 20)
                else if (event.key === 'ArrowRight')
                  resize(effectiveLabelWidth() + 20)
                else return
                event.preventDefault()
              }}
            />
          </div>
          {metrics.map((column) => (
            <div
              css={`
                display: var(--admin-metric-display);
                padding-inline: var(--admin-space-4);
                align-self: center;
                min-width: 0;
              `}
            >
              {column.header}
            </div>
          ))}
          <div
            data-testid="gantt-axis"
            title="Drag to pan · Ctrl or ⌘ + wheel to zoom · Double-click to fit"
            on:dblclick={() => gantt.fit()}
            css={`
              position: relative;
              min-width: 0;
              cursor: grab;
              &:active {
                cursor: grabbing;
              }
              touch-action: none;
            `}
            on:pointerdown={(event: PointerEvent) => {
              if (event.button !== 0) return
              const time = gantt.visibleTime()
              const axis = event.currentTarget
              if (time === null || !(axis instanceof HTMLElement)) return
              const width = axis.getBoundingClientRect().width
              pan = {
                pointerId: event.pointerId,
                x: event.clientX,
                start: time.start,
                end: time.end,
                width,
              }
              axis.setPointerCapture(event.pointerId)
            }}
            on:pointermove={(event: PointerEvent) => {
              if (pan === null || pan.pointerId !== event.pointerId) return
              const span = pan.end - pan.start
              const deltaPx = event.clientX - pan.x
              const delta = pan.width <= 0 ? 0 : (-deltaPx / pan.width) * span
              gantt.timeWindow.set({
                start: pan.start + delta,
                end: pan.end + delta,
              })
            }}
            on:pointerup={(event: PointerEvent) => {
              pan = null
              const axis = event.currentTarget
              if (
                axis instanceof HTMLElement &&
                axis.hasPointerCapture(event.pointerId)
              ) {
                axis.releasePointerCapture(event.pointerId)
              }
            }}
            on:pointercancel={() => {
              pan = null
            }}
          >
            {() => {
              const time = gantt.visibleTime()
              if (time === null) return null
              const count = ticks()
              return (
                <div
                  css={`
                    position: absolute;
                    inset: 0;
                  `}
                >
                  {Array.from({ length: count + 1 }, (_, index) => {
                    const fraction = index / count
                    const align =
                      index === 0 ? '0' : index === count ? '-100%' : '-50%'
                    return (
                      <span
                        style:left={`${fraction * 100}%`}
                        css={`
                          position: absolute;
                          top: 50%;
                          padding-inline: 5px;
                          transform: translate(${align}, -50%);
                          white-space: nowrap;
                          font-variant-numeric: tabular-nums;
                        `}
                      >
                        {adapter.axisLabel(time, fraction)}
                      </span>
                    )
                  })}
                </div>
              )
            }}
          </div>
        </div>
        <div
          css={`
            position: relative;
            min-height: 0;
            min-width: 0;
          `}
        >
          {() => {
            const cursor = gantt.cursor()
            const time = gantt.visibleTime()
            if (cursor === null || time === null || time.end <= time.start) {
              return null
            }
            const fraction = Math.min(
              1,
              Math.max(0, (cursor - time.start) / (time.end - time.start)),
            )
            return (
              <div
                data-testid="gantt-cursor"
                style:left={() =>
                  `calc(${sideWidth()}px + (100% - ${sideWidth()}px) * ${fraction})`
                }
                css={`
                  position: absolute;
                  top: 0;
                  bottom: 0;
                  width: 1px;
                  background: ${tokens.accent};
                  pointer-events: none;
                  z-index: 1;
                `}
              >
                <span
                  style:right={fraction > 0.5 ? '4px' : 'auto'}
                  style:left={fraction > 0.5 ? 'auto' : '4px'}
                  css={`
                    ${type.meta} position:absolute;
                    top: 4px;
                    background: ${tokens.surface3};
                    color: ${tokens.text1};
                    padding: 2px 6px;
                    white-space: nowrap;
                    border-radius: ${radius[4]};
                  `}
                >
                  {adapter.axisLabel(time, fraction)}
                </span>
              </div>
            )
          }}
          <div
            data-testid="gantt-scroller"
            css={`
              ${scrollable}
              overflow-x: hidden;
              height: 100%;
            `}
            ref={(scroller) => {
              const unbindScroller = gantt.virtual.bindScroller(scroller)
              const onWheel = wrap((event: WheelEvent) => {
                if (!event.ctrlKey && !event.metaKey) return
                event.preventDefault()
                const time = gantt.visibleTime()
                if (time === null || !(time.end > time.start)) return
                const rect = scroller.getBoundingClientRect()
                const trackWidth = rect.width - sideWidth()
                const ratio =
                  trackWidth <= 0
                    ? 0.5
                    : (event.clientX - rect.left - sideWidth()) / trackWidth
                const anchor =
                  time.start +
                  (time.end - time.start) * Math.min(1, Math.max(0, ratio))
                gantt.zoom(event.deltaY < 0 ? 1.25 : 0.8, anchor)
              })
              scroller.addEventListener('wheel', onWheel, { passive: false })

              return () => {
                scroller.removeEventListener('wheel', onWheel)
                unbindScroller()
              }
            }}
          >
            <div
              data-testid="gantt-spacer-before"
              style:height={() => `${gantt.virtual.padding().before}px`}
            />
            <div
              data-testid="gantt-window"
              style:top={() => `${gantt.virtual.stickyInset()}px`}
              style:bottom={() => `${gantt.virtual.stickyInset()}px`}
              css={`
                position: sticky;
              `}
            >
              {() =>
                isEmpty() ? (
                  <div data-testid="gantt-empty">{adapter.empty()}</div>
                ) : null
              }
              <div data-testid="gantt-rows">{rowElements}</div>
            </div>
            <div
              data-testid="gantt-spacer-after"
              style:height={() => `${gantt.virtual.padding().after}px`}
            />
          </div>
        </div>
      </div>
    </section>
  )
}

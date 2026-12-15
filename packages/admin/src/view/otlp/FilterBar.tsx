import { atom, peek } from '@reatom/core'

import type { OtlpAdmin } from '../../otlp'
import { hasActiveFilter } from '../../otlp'
import type { AdminRecordKind, AdminReatomKind } from '../../otlp'
import {
  Button,
  Drawer,
  Icon,
  SearchField,
  scrollable,
  tokens,
  truncate,
  type,
} from '../design-system'
import { FilterCalculator } from './FilterCalculator'
import { KindMark } from './KindMark'
import type { RecordKindName } from './recordKind'

let filterBarCounter = 0

const compactCount = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumSignificantDigits: 3,
})

const FilterCount = ({ value }: { value: () => number }) => (
  <span
    aria-hidden="true"
    css={`
      ${type.data}
      display: inline-block;
      inline-size: 5ch;
      flex: 0 0 5ch;
      font-variant-numeric: tabular-nums;
      text-align: end;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `}
  >
    {() => {
      const count = value()
      return count < 10_000 ? String(count) : compactCount.format(count)
    }}
  </span>
)

const CHIP_KINDS: Array<{
  label: string
  reatomKind: AdminReatomKind
  icon: RecordKindName
}> = [
  { label: 'Actions', reatomKind: 'action', icon: 'action' },
  { label: 'Atoms', reatomKind: 'atom', icon: 'atom' },
  { label: 'Computed', reatomKind: 'computed', icon: 'computed' },
]

export const OtlpFilterBar = ({ admin }: { admin: OtlpAdmin }) => {
  const barId = ++filterBarCounter
  const quickOpen = atom(false, `_Admin.filter.quick.${barId}`)
  const activeKinds = () =>
    Number(!!(admin.filterReatomKind() || admin.filterKind())) +
    Number(admin.showAbortAndSuspense()) +
    Number(admin.showMountLogs())
  const editorOpen = atom(false, `_Admin.filter.editor.${barId}`)
  const draft = atom(
    peek(admin.filterCalculator),
    `_Admin.filter.draft.${barId}`,
  )
  const errors = () => admin.recordCounts().errors
  const logs = () => admin.recordCounts().logs
  const aborts = () =>
    admin.showAbortAndSuspense()
      ? admin.abortSuspenseCount()
      : admin.hiddenAbortSuspenseCount()
  const mounts = () =>
    admin.showMountLogs() ? admin.mountLogCount() : admin.hiddenMountLogCount()

  const toggleKind = (kind: AdminReatomKind) => {
    admin.filterKind.set(undefined)
    admin.filterReatomKind.set(
      admin.filterReatomKind() === kind ? undefined : kind,
    )
  }

  const reset = () => {
    admin.resetFilter()
    admin.showAbortAndSuspense.setFalse()
    admin.showMountLogs.setFalse()
    draft.set('')
  }

  return (
    <div
      css={`
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--admin-space-6);
        min-width: 0;
        @container admin-shell (width < 400px) {
          gap: var(--admin-space-4);
        }
      `}
    >
      <div
        css={`
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--admin-space-6);
          flex: 1 1 16rem;
          min-width: 0;
          @container admin-shell (width < 500px) {
            flex-basis: 100%;
          }
        `}
      >
        <SearchField
          value={admin.filterName}
          label="Name"
          placeholder="Name"
          shortcut="/"
          testId="filter-name"
        />
        <SearchField
          value={admin.filterQuery}
          label="Value"
          placeholder="Value"
          shortcut=""
          testId="filter-value"
        />
      </div>
      <Button
        variant="ghost"
        label="Errors"
        title={() => `Errors: ${errors()}`}
        pressed={() => admin.filterHasError() === true}
        onClick={() => {
          admin.filterHasError.set(
            admin.filterHasError() === true ? undefined : true,
          )
        }}
      >
        <span
          data-errors={() => String(errors() > 0 && !admin.filterHasError())}
          css={`
            &[data-errors='true'] {
              color: ${tokens.error};
            }
          `}
        >
          Errors
        </span>{' '}
        <FilterCount value={errors} />
      </Button>

      <Button
        label="Record filters"
        variant="ghost"
        title="Filter by kind or show hidden records"
        pressed={quickOpen}
        onClick={() => quickOpen.set(!quickOpen())}
      >
        <span>
          {() => (activeKinds() ? `Kinds · ${activeKinds()}` : 'Kinds')}
        </span>
        <span
          css="display:inline-flex;&[data-open='true']{transform:rotate(180deg);}"
          data-open={() => String(quickOpen())}
        >
          <Icon name="chevron-down" />
        </span>
      </Button>
      <Button label="Advanced filters" onClick={() => editorOpen.set(true)}>
        <Icon name="filters" />
        <span css="@container admin-shell (width < 400px) or (500px <= width < 650px){display:none;}">
          Advanced
        </span>
      </Button>
      <Drawer
        open={editorOpen}
        label="Advanced filters"
        onClose={() => editorOpen.set(false)}
      >
        <FilterCalculator admin={admin} draft={draft} />
      </Drawer>
      {() =>
        hasActiveFilter(admin.filter()) ||
        admin.showAbortAndSuspense() ||
        admin.showMountLogs() ? (
          <Button label="Reset filters" onClick={reset}>
            Reset
          </Button>
        ) : null
      }
      {() => {
        const scope = admin.analytics.scope()
        const exact = admin.investigation.scopeIds()
        if (scope === null && exact === null) return null
        return (
          <span
            data-testid="analytics-scope"
            css={`
              display: inline-flex;
              align-items: center;
              gap: var(--admin-space-4);
              min-width: 0;
            `}
          >
            <span css={truncate}>
              {scope?.label ??
                `Captured session: ${admin.investigation.selected()?.label ?? 'records'}`}
            </span>
            <Button
              variant="ghost"
              label="Remove session scope"
              onClick={() => {
                admin.analytics.scope.clearScope()
                admin.investigation.scopeSessionId.set(null)
              }}
            >
              Remove session scope
            </Button>
          </span>
        )
      }}
      {() =>
        (admin.view() === 'analytics' &&
          admin.investigation.tab() === 'overview') ||
        (admin.view() === 'timeline' && admin.timelineUnit() === 'paths') ? (
          <span
            css={`
              display: inline-flex;
              gap: var(--admin-space-4);
            `}
          >
            <Button
              variant="ghost"
              label="Include"
              testId="analytics-segment-include"
              pressed={() => admin.analytics.segmentMode() === 'include'}
              disabled={() => !hasActiveFilter(admin.filter())}
              onClick={() => admin.analytics.segmentMode.set('include')}
            >
              Include
            </Button>
            <Button
              variant="ghost"
              label="Exclude"
              testId="analytics-segment-exclude"
              pressed={() => admin.analytics.segmentMode() === 'exclude'}
              disabled={() => !hasActiveFilter(admin.filter())}
              onClick={() => admin.analytics.segmentMode.set('exclude')}
            >
              Exclude
            </Button>
          </span>
        ) : null
      }
      {() => {
        const applied = admin.filterCalculator().trim()
        if (applied === '') return null
        return (
          <Button
            label={`Remove applied expression ${applied}`}
            title={`Applied expression: ${applied}. Click to remove it.`}
            onClick={() => admin.filterCalculator.set('')}
          >
            <span
              css={`
                ${type.data}
                ${truncate}
                max-width: min(16rem, 70cqi);
              `}
            >
              {`= ${applied}`}
            </span>
            <span aria-hidden="true">×</span>
          </Button>
        )
      }}

      <div
        role="group"
        aria-label="Record kinds and visibility"
        data-open={() => String(quickOpen())}
        css={`
          ${scrollable}
          display:none;
          &[data-open='true'] {
            display: flex;
          }
          flex: 1 0 100%;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--admin-space-6);
          max-height: 7rem;
          padding-block: var(--admin-space-4);
          border-top: 1px solid ${tokens.border1};
        `}
      >
        {CHIP_KINDS.map((chip) => {
          const count = () => admin.recordCounts().kinds[chip.reatomKind] ?? 0
          return (
            <Button
              variant="ghost"
              label={chip.label}
              title={() => `${chip.label}: ${count()}`}
              pressed={() => admin.filterReatomKind() === chip.reatomKind}
              onClick={() => toggleKind(chip.reatomKind)}
            >
              <KindMark kind={chip.icon} />
              <span>{chip.label}</span> <FilterCount value={count} />
            </Button>
          )
        })}
        <Button
          variant="ghost"
          label="LOG"
          title={() => `LOG: ${logs()}`}
          pressed={() => admin.filterKind() === 'log'}
          onClick={() => {
            const next: AdminRecordKind | undefined =
              admin.filterKind() === 'log' ? undefined : 'log'
            admin.filterKind.set(next)
            if (next === 'log') admin.filterReatomKind.set(undefined)
          }}
        >
          <KindMark kind="log" />
          <span>LOG</span> <FilterCount value={logs} />
        </Button>
        <Button
          variant="ghost"
          label="Aborted and suspense"
          title={() => `Aborted and suspense: ${aborts()}`}
          pressed={() => admin.showAbortAndSuspense()}
          onClick={() => admin.showAbortAndSuspense.toggle()}
        >
          <span>Aborted and suspense</span> <FilterCount value={aborts} />
        </Button>
        <Button
          variant="ghost"
          label="Mount logs"
          title={() =>
            `Mount logs: ${mounts()}. Logs from the first read or connect of an atom`
          }
          pressed={() => admin.showMountLogs()}
          onClick={() => admin.showMountLogs.toggle()}
        >
          <span>Mount logs</span> <FilterCount value={mounts} />
        </Button>
      </div>
    </div>
  )
}

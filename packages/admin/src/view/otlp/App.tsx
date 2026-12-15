import { stringifyJson } from '../../serialize'

import {
  addChangeHook,
  atom,
  effect,
  sleep,
  wrap,
  type Atom,
} from '@reatom/core'
import { mount } from '@reatom/jsx'

import type { AdminConnection, OtlpAdmin, OtlpAdminOptions } from '../../otlp'
import { ADMIN_CLEAR_UNDO_MS, reatomOtlpAdmin } from '../../otlp'
import { ADMIN_FRAME } from '../../root'
import {
  Button,
  DebuggerWorkspace,
  Drawer,
  Kbd,
  Popover,
  StatusBar,
  StatusDot,
  Tabs,
  Toast,
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
  focusVisible,
  Icon,
  tokens,
  truncate,
  type,
} from '../design-system'
import { adminThemeVars } from '../design-system/tokens'
import { ADMIN_HOST_Z_INDEX, keepAdminHostInView } from '../hostBox'
import { bindAdminStylesheet } from '../stylesheet'
import { bindAdminInputBoundary } from '../inputBoundary'
import { importRecordFile } from '../../otlp/importRecords'
import { adminSettings, bindAdminPalette } from '../settings'
import { OtlpAnalyticsScreen, analystStatusWords } from './AnalyticsScreen'
import { closeFrameCard, OtlpFrameCard } from './FrameCard'
import { OtlpFilterBar } from './FilterBar'
import { floatAdminHost, type FloatingWindowOptions } from './FloatingWindow'
import { CausalTimeline } from './CausalTimeline'
import { OtlpGanttChart, pathRowAdapter, recordRowAdapter } from './GanttChart'
import { PathStepCard } from './PathStepCard'
import { OtlpRemotePanel } from './RemotePanel'
import { OtlpGraphView, OtlpStateView } from './SecondaryViews'
import { handleAdminShellKey, isEditableTarget } from './shellKeys'
import { SettingsScreen } from './SettingsScreen'

export interface OtlpAppProps {
  admin: OtlpAdmin
  connection?: AdminConnection | null
  /** Shared with the floating window so Minimize also shrinks the host. */
  minimized?: Atom<boolean>
  /** Shared with the floating window so Close shrinks the host to an icon. */
  closed?: Atom<boolean>
  /**
   * The host is already docked, so the closed icon fills it instead of using
   * `position: fixed`.
   */
  floating?: boolean
}

export interface AdminViewOptions {
  /** Start with the panel open. Default `false` shows the native launcher. */
  initialOpen?: boolean
  /**
   * Float the host over the page as a resizable window instead of filling the
   * box the page gives it. Minimize collapses it to a status strip. Close
   * leaves an icon in the corner chosen in Settings.
   */
  floating?: boolean | FloatingWindowOptions
}

let shellCounter = 0

const VIEWS = [
  { id: 'timeline' as const, label: 'Timeline' },
  { id: 'state' as const, label: 'State' },
  { id: 'graph' as const, label: 'Graph' },
  { id: 'analytics' as const, label: 'Analytics' },
  { id: 'settings' as const, label: 'Settings' },
]

function statusWords(
  admin: OtlpAdmin,
  connection: AdminConnection | null,
): string {
  if (admin.source() === 'remote')
    return admin.providerActive() ? 'Remote provider' : 'ClickHouse'
  if (admin.source() === 'replay') return 'Replay'
  const paused = connection ? connection.paused() : admin.paused()
  if (!paused) return 'Capturing'
  const waiting = connection?.waiting() ?? 0
  return waiting > 0 ? `Paused, ${waiting} waiting` : 'Paused'
}

function recordCountWords(admin: OtlpAdmin): string {
  const timeline =
    admin.view() === 'timeline' && admin.timelineUnit() === 'records'
  const visible = timeline
    ? admin.timelineRecordCount()
    : admin.visibleRecords().length
  return `${visible} of ${admin.store.recordList().size}`
}

function serviceLabel(admin: OtlpAdmin): string {
  const name = admin.store.recordList().head?.resource['service.name']
  if (typeof name === 'string' && name !== '') return name
  if (admin.source() === 'remote')
    return admin.providerActive() ? 'Remote provider' : 'ClickHouse'
  if (admin.source() === 'replay') return 'Replay'
  return 'Live'
}

export const OtlpApp = ({
  admin,
  connection = null,
  minimized: sharedMinimized,
  closed: sharedClosed,
  floating = false,
}: OtlpAppProps) => {
  const shellId = ++shellCounter
  const settings = adminSettings()
  const helpOpen = atom(false, `_Admin.shell.help.${shellId}`)
  const frameCardOpen = atom(false, `_Admin.shell.frameCard.${shellId}`)
  const undoOpen = atom(false, `_Admin.shell.undoOpen.${shellId}`)
  const undoGeneration = atom(0, `_Admin.shell.undoGeneration.${shellId}`)
  const minimized =
    sharedMinimized ?? atom(false, `_Admin.shell.minimized.${shellId}`)
  const closed = sharedClosed ?? atom(true, `_Admin.shell.closed.${shellId}`)
  const launcherEdge = (side: 'top' | 'right' | 'bottom' | 'left') => () => {
    if (floating) return '0px'
    const corner = settings.corner()
    const placed =
      (side === 'top' && corner.startsWith('top')) ||
      (side === 'bottom' && corner.startsWith('bottom')) ||
      (side === 'left' && corner.endsWith('left')) ||
      (side === 'right' && corner.endsWith('right'))
    return placed ? '16px' : 'auto'
  }
  const openPanel = () => {
    minimized.set(false)
    closed.set(false)
  }
  let localSnapshot: ReturnType<OtlpAdmin['records']> | null = null

  const clearWorkspace = () => {
    undoGeneration.set(undoGeneration() + 1)
    if (connection) connection.clear()
    else {
      localSnapshot = admin.records().slice()
      admin.clear()
    }
    undoOpen.set(true)
  }

  const restoreWorkspace = () => {
    if (connection) connection.undo()
    else if (localSnapshot) admin.restoreRecords(localSnapshot)
    localSnapshot = null
  }

  const PauseControl = () => {
    let pauseControl: HTMLElement | undefined
    const togglePause = () => {
      // The accessible name and icon change together when Pause becomes Resume.
      if (pauseControl?.matches(':focus-within'))
        queueMicrotask(() => pauseControl?.querySelector('button')?.focus())

      if (connection) {
        if (connection.paused()) connection.resume()
        else connection.pause()
        return
      }
      admin.paused.toggle()
    }

    return (
      <span
        ref={(host) => {
          pauseControl = host
        }}
        css="display:grid;min-width:84px;@container admin-shell (width < 310px){min-width:0;}"
      >
        {() =>
          (connection ? connection.paused() : admin.paused()) ? (
            <Button
              variant="primary"
              label="Resume"
              title={() => `Resume · ${statusWords(admin, connection)}`}
              onClick={togglePause}
            >
              <Icon name="play" />
              <span css="@container admin-shell (width < 310px) {display:none;}">
                Resume
              </span>
            </Button>
          ) : (
            <Button label="Pause" onClick={togglePause}>
              <Icon name="pause" />
              <span css="@container admin-shell (width < 310px) {display:none;}">
                Pause
              </span>
            </Button>
          )
        }
      </span>
    )
  }

  const sessionOpen = atom(false, `_Admin.shell.session.${shellId}`)
  const closeSession = () => sessionOpen.set(false)
  const header = (
    <div
      css={`
        display: flex;
        align-items: center;
        gap: var(--admin-space-8);
        min-width: 0;
        flex-wrap: wrap;
        background: ${tokens.surface1};
        margin: calc(-1 * var(--admin-space-8));
        padding: var(--admin-space-4) var(--admin-space-8);
        @container admin-shell (width < 680px) {
          row-gap: var(--admin-space-4);
        }
      `}
    >
      <h1
        css={`
          ${type.title}
          display:flex;
          align-items: center;
          gap: var(--admin-space-6);
          margin: 0;
          letter-spacing: -0.03em;
          @container admin-shell (width < 420px) or (680px <= width < 832px) {
            display: none;
          }
        `}
      >
        <span
          css={`
            color: ${tokens.accent};
          `}
        >
          <Icon name="atom" size={18} />
        </span>
        Reatom
      </h1>
      <div
        css={`
          min-width: 0;
          @container admin-shell (width < 680px) {
            order: 1;
            flex: 1 0 100%;
          }
        `}
      >
        <Tabs value={admin.view} items={VIEWS} ariaLabel="Views" />
      </div>
      <div
        css={`
          display: flex;
          align-items: center;
          gap: var(--admin-space-8);
          @container admin-shell (width < 340px) {
            gap: var(--admin-space-4);
          }
          margin-inline-start: auto;
          @container admin-shell (width < 420px) {
            flex: 1;
            justify-content: space-between;
          }
        `}
      >
        <ToolbarGroup>
          <Button
            variant="icon"
            label="Back"
            title="Back (Alt+Left)"
            disabled={() => !admin.canSelectionBack()}
            onClick={() => admin.selectionBack()}
          >
            <span css="transform:rotate(180deg);">
              <Icon name="chevron-right" />
            </span>
          </Button>
          <Button
            variant="icon"
            label="Forward"
            title="Forward (Alt+Right)"
            disabled={() => !admin.canSelectionForward()}
            onClick={() => admin.selectionForward()}
          >
            <Icon name="chevron-right" />
          </Button>
        </ToolbarGroup>
        <ToolbarGroup>
          <PauseControl />
          <Button
            label="Session"
            title="Session actions and diagnostics"
            onClick={() => sessionOpen.set(true)}
          >
            <span css="@container admin-shell (width < 520px) or (680px <= width < 740px) { display:none; }">
              Session
            </span>
            <Icon name="more" />
          </Button>
        </ToolbarGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          <Button
            variant="icon"
            label="Help"
            title="Help (?)"
            onClick={() => helpOpen.set(true)}
          >
            ?
          </Button>
          <Button
            variant="icon"
            label="Minimize"
            onClick={() => minimized.set(true)}
          >
            <Icon name="minimize" />
          </Button>
          <Button
            variant="icon"
            label="Close"
            onClick={() => {
              minimized.set(false)
              closed.set(true)
            }}
          >
            <Icon name="close" />
          </Button>
        </ToolbarGroup>
      </div>
      <Drawer open={sessionOpen} label="Session" onClose={closeSession}>
        <div
          css={`
            ${type.body}
            display:grid;
            gap: var(--admin-space-12);
            overflow-wrap: anywhere;
          `}
        >
          <div
            css={`
              display: flex;
              align-items: center;
              gap: var(--admin-space-8);
              flex-wrap: wrap;
            `}
          >
            <ImportRecords admin={admin} />
            <Button
              label="Export"
              onClick={() => downloadRecords(admin.records())}
            >
              <Icon name="export" />
              Export
            </Button>
            <Button
              variant="danger"
              label="Clear"
              onClick={() => {
                closeSession()
                clearWorkspace()
              }}
            >
              Clear
            </Button>
          </div>
          <div
            css={`
              display: flex;
              align-items: center;
              gap: var(--admin-space-8);
              flex-wrap: wrap;
            `}
          >
            {admin.remote ? (
              <Button
                label="Connect remote provider"
                onClick={() => {
                  closeSession()
                  admin.connectProvider()
                }}
              >
                Remote provider
              </Button>
            ) : null}
            <Button
              variant="ghost"
              label="Remote ClickHouse source"
              testId="otlp-remote-toggle"
              pressed={() => admin.remoteOpen()}
              onClick={() => {
                if (admin.view() === 'settings') admin.view.set('timeline')
                admin.remoteOpen.toggle()
                closeSession()
              }}
            >
              ClickHouse
            </Button>
          </div>

          <div
            css={`
              border-top: 1px solid ${tokens.border1};
              padding-top: var(--admin-space-12);
            `}
          >
            <strong>{() => serviceLabel(admin)}</strong>
          </div>
          <span>
            {() => {
              const stats = connection?.stats()
              if (!stats) return null
              const delivery = connection?.deliveryStats()
              return `captured ${stats.captured} · retained ${stats.retained} · dropped ${stats.dropped}${delivery ? ` · queued ${delivery.queued} · in flight ${delivery.inFlight} · exported ${delivery.exported} · delivery dropped ${delivery.dropped}` : ''}`
            }}
          </span>
          <div>
            <Popover triggerLabel="Drop reasons" label="Dropped by reason">
              <span>
                {() => {
                  const capture = Object.entries(
                    connection?.stats()?.droppedByReason ?? {},
                  ).map(([reason, count]) => `capture ${reason}: ${count}`)
                  const delivery = Object.entries(
                    connection?.deliveryStats()?.droppedByReason ?? {},
                  ).map(([reason, count]) => `delivery ${reason}: ${count}`)
                  return (
                    [...capture, ...delivery].join(', ') || 'No dropped records'
                  )
                }}
              </span>
            </Popover>
          </div>
        </div>
      </Drawer>
    </div>
  )

  const filters = (
    <div>
      {() =>
        admin.view() === 'settings' ? null : (
          <div>
            {() =>
              admin.remoteOpen() ? <OtlpRemotePanel admin={admin} /> : null
            }
            <OtlpFilterBar admin={admin} />
          </div>
        )
      }
    </div>
  )

  const main = (
    <div
      css={`
        height: 100%;
        min-height: 0;
        min-width: 0;
      `}
    >
      {() => {
        const view = admin.view()
        if (view === 'settings') return <SettingsScreen />
        if (view === 'state') return <OtlpStateView admin={admin} />
        if (view === 'graph') return <OtlpGraphView admin={admin} />
        if (view === 'analytics') return <OtlpAnalyticsScreen admin={admin} />
        if (admin.timelineUnit() === 'paths') {
          return (
            <OtlpGanttChart
              gantt={admin.analytics.paths}
              admin={admin}
              adapter={pathRowAdapter(admin)}
              onInspect={() => admin.cardOpen.setTrue()}
            />
          )
        }
        if (admin.causalEnabled()) return <CausalTimeline admin={admin} />
        return (
          <OtlpGanttChart
            gantt={admin.gantt}
            admin={admin}
            adapter={recordRowAdapter(admin, admin.ganttSelection)}
            onInspect={() => admin.cardOpen.setTrue()}
          />
        )
      }}
    </div>
  )

  const status = (
    <StatusBar>
      <span css="display:contents;">
        {() => {
          const remote = admin.remote
          if (!remote || !admin.providerActive()) return null
          const commands = [remote.seek, remote.before, remote.after]
          const failed = commands.find((command) => command.error())
          if (failed)
            return (
              <span
                role="alert"
                css="display:flex;align-items:center;min-width:0;gap:var(--admin-space-4);"
              >
                <span title={String(failed.error())} css={truncate}>
                  {String(failed.error())}
                </span>
                <Button
                  label="Retry remote records"
                  onClick={() => void failed.retry().catch(() => undefined)}
                >
                  Retry
                </Button>
              </span>
            )
          if (admin.causal.loading?.paused())
            return (
              <Button
                label="Continue loading records"
                onClick={() => admin.causal.loading?.continue()}
              >
                Continue loading records
              </Button>
            )
          return commands.some((command) => command.pending()) ? (
            <span role="status" aria-label="Loading remote records">
              Loading remote records
            </span>
          ) : null
        }}
      </span>

      <span role="status" css="white-space:nowrap;">
        <StatusDot
          tone={() =>
            admin.source() !== 'live'
              ? 'info'
              : statusWords(admin, connection) === 'Capturing'
                ? 'success'
                : 'warning'
          }
          label={() => statusWords(admin, connection)}
        />
      </span>
      <span
        data-testid="summary-metrics"
        css={`
          ${truncate} font-variant-numeric:tabular-nums;
        `}
      >
        {() => {
          const analyst =
            admin.view() === 'analytics' ||
            (admin.view() === 'timeline' && admin.timelineUnit() === 'paths')
          return analyst ? analystStatusWords(admin) : recordCountWords(admin)
        }}
      </span>
      <span css="display:contents;">
        {() =>
          connection?.deliveryStats()?.transportQuarantined ? (
            <span css={truncate}>Transport quarantined</span>
          ) : null
        }
      </span>
      <span css="display:contents;">
        {() =>
          connection?.olderRecordsDropped() ? 'Older records dropped' : null
        }
      </span>
      <span
        title={() => serviceLabel(admin)}
        css={`
          ${truncate}
          margin-inline-start:auto;
          @container admin-shell (width < 420px) {
            display: none;
          }
        `}
      >
        {() => serviceLabel(admin)}
      </span>
    </StatusBar>
  )

  return (
    <div
      data-reatom-name="AppShell"
      data-testid="admin-visual-snapshot"
      data-admin-icons={() => String(settings.icons())}
      data-admin-colors={() => String(settings.colors())}
      data-admin-scheme={() => settings.resolvedScheme()}
      data-admin-corner={() => settings.corner()}
      data-closed={() => (closed() ? 'true' : 'false')}
      tabindex={0}
      css={`
        ${adminThemeVars}
        position: relative;
        height: 100%;
        min-height: 0;
        overflow: hidden;
        background: ${tokens.canvas};
        color: ${tokens.text1};
        font-family: ${tokens.fontUi};
        outline: none;
        &:has([data-reatom-name='SettingsScreen']) [aria-label='Filters'] {
          display: none;
        }
        &[data-closed='true'] {
          background: transparent;
          pointer-events: none;
          overflow: visible;
        }
      `}
      ref={(shell) => {
        // The filtered list releases its links on disconnect. Keep its membership
        // while switching views, without subscribing to graph geometry or rows.
        const releaseMembership = admin.causal.visible.subscribe()
        const frameCardSync = effect(() => {
          frameCardOpen.set(admin.view() !== 'settings' && admin.cardOpen())
        }, `_Admin.shell.frameCard.sync.${shellId}`)
        const tickNow = effect(async () => {
          const pending = () => {
            if (
              closed() ||
              minimized() ||
              admin.view() !== 'timeline' ||
              admin.timelineUnit() === 'paths'
            )
              return false
            return admin.causalEnabled()
              ? admin.causal.sections.time() &&
                  admin.causal.virtual.items().some((row) => row.synthetic())
              : admin.inProgress().length > 0
          }
          if (admin.source() === 'replay' || !pending()) return
          while (admin.source() !== 'replay' && pending()) {
            admin.ganttNow.set(Date.now())
            await wrap(sleep(200))
          }
        }, `_Admin.shell.tickNow.${shellId}`)

        const onCapture = wrap((event: Event) => {
          if (!(event instanceof KeyboardEvent)) return
          if (event.key !== 'Escape' || isEditableTarget(event.target)) return
          if (!helpOpen()) return
          event.preventDefault()
          event.stopPropagation()
          helpOpen.set(false)
        })
        const onBubble = wrap((event: Event) => {
          if (!(event instanceof KeyboardEvent)) return
          handleAdminShellKey(shell, event, admin, helpOpen)
        })
        shell.addEventListener('keydown', onCapture, true)
        shell.addEventListener('keydown', onBubble)
        connection?.refreshStats()
        const unbindPalette = bindAdminPalette(shell)
        return () => {
          releaseMembership()
          frameCardSync.unsubscribe()
          tickNow.unsubscribe()
          unbindPalette()
          shell.removeEventListener('keydown', onCapture, true)
          shell.removeEventListener('keydown', onBubble)
        }
      }}
    >
      {() =>
        closed() ? (
          <button
            type="button"
            aria-label="Open Reatom Admin"
            css:openPosition={() => (floating ? 'absolute' : 'fixed')}
            css:openTop={launcherEdge('top')}
            css:openRight={launcherEdge('right')}
            css:openBottom={launcherEdge('bottom')}
            css:openLeft={launcherEdge('left')}
            css:openWidth={() => (floating ? '100%' : '44px')}
            css:openHeight={() => (floating ? '100%' : '44px')}
            css={`
              all: unset;
              box-sizing: border-box;
              position: var(--openPosition);
              top: var(--openTop);
              right: var(--openRight);
              bottom: var(--openBottom);
              left: var(--openLeft);
              z-index: ${ADMIN_HOST_Z_INDEX};
              width: var(--openWidth);
              height: var(--openHeight);
              display: inline-flex;
              align-items: center;
              justify-content: center;
              border-radius: 999px;
              border: 1px solid ${tokens.border2};
              background: ${tokens.surface2};
              color: ${tokens.accent};
              font-family: ${tokens.fontUi};
              font-size: 1rem;
              font-weight: 750;
              cursor: pointer;
              pointer-events: auto;
              box-shadow: 0 12px 28px -16px oklch(0 0 0 / 0.7);
              ${focusVisible}
            `}
            on:click={openPanel}
          >
            R
          </button>
        ) : minimized() ? (
          <Toolbar>
            <div
              css={`
                display: grid;
                grid-template-columns: minmax(86px, 1fr) auto auto;
                align-items: center;
                gap: var(--admin-space-8);
                width: 100%;
              `}
            >
              <div css="min-width:0;display:grid;justify-items:start;">
                {() =>
                  admin.source() === 'live' ? (
                    <PauseControl />
                  ) : (
                    <span
                      role="status"
                      title={() => statusWords(admin, connection)}
                      css={`
                        max-width: 100%;
                        ${type.ui}
                        ${truncate}
                      `}
                    >
                      {() => statusWords(admin, connection)}
                    </span>
                  )
                }
              </div>
              <span
                css={`
                  ${type.meta}
                  ${truncate}
                  font-variant-numeric: tabular-nums;
                `}
              >
                {() => recordCountWords(admin)}
              </span>
              <Button label="Show admin" onClick={() => minimized.set(false)}>
                Show
              </Button>
            </div>
          </Toolbar>
        ) : null
      }
      <div
        prop:hidden={() => minimized() || closed()}
        css={`
          height: 100%;
          min-height: 0;
        `}
      >
        <DebuggerWorkspace
          header={header}
          filter={filters}
          main={main}
          inspector={() => <OtlpInspectorBody admin={admin} />}
          inspectorLabel={() =>
            admin.view() === 'timeline' && admin.timelineUnit() === 'paths'
              ? 'Step'
              : 'Frame'
          }
          inspectorOpen={frameCardOpen}
          onInspectorClose={() => closeFrameCard(admin)}
          status={status}
        />
      </div>
      {() => {
        undoGeneration()
        if (!undoOpen()) return null
        return (
          <Toast
            open={undoOpen}
            message="Records cleared"
            actionLabel="Undo"
            onAction={restoreWorkspace}
            onDismiss={() => {
              localSnapshot = null
            }}
            durationMs={ADMIN_CLEAR_UNDO_MS}
          />
        )
      }}
      <Drawer open={helpOpen} label="Help" onClose={() => helpOpen.set(false)}>
        <HelpBody />
      </Drawer>
    </div>
  )
}

const OtlpInspectorBody = ({ admin }: { admin: OtlpAdmin }) => (
  <div css="display: contents;">
    {() =>
      admin.view() === 'timeline' && admin.timelineUnit() === 'paths' ? (
        <PathStepCard admin={admin} />
      ) : (
        <OtlpFrameCard admin={admin} />
      )
    }
  </div>
)

const HelpBody = () => (
  <div
    css={`
      display: grid;
      gap: var(--admin-space-8);
      ${type.body}
    `}
  >
    <p css="margin: 0;">Shortcuts</p>
    <p css="margin: 0;">
      <Kbd keys={['J']} /> <Kbd keys={['K']} /> move the selection. Arrow keys
      do the same. Left and Right collapse and expand. Enter opens the frame
      card. Esc closes the top layer. <Kbd keys={['/']} /> focuses name search.{' '}
      <Kbd keys={['?']} /> opens this help. <Kbd keys={['Alt', 'Left']} /> and{' '}
      <Kbd keys={['Alt', 'Right']} /> walk selection history.{' '}
      <Kbd keys={['I']} /> toggles kind icons. <Kbd keys={['C']} /> toggles kind
      colors.
    </p>
    <p css="margin: 0;">
      In Waterfall, double-click an event or choose Zoom to event in its
      details. Drag the time ruler to pan and double-click it to fit. Drag the
      divider to resize event names or focus it and use the arrow keys. Home
      resets the width.
    </p>
    <p css="margin: 0;">
      Filter language: name, kind, errors, duration, spans, trace, attr, cause
      and the direction markers. Example: name:makeMove kind:action.
    </p>
    <p css="margin: 0;">
      Paths and Analytics treat the filter as a session filter (a session is in
      when any record matches; Exclude flips). Show, Hide, and Highlight do not
      apply there, and filter.mode is ignored by the analytics tools.
    </p>
  </div>
)

const ImportRecords = ({ admin }: { admin: OtlpAdmin }) => {
  let input: HTMLInputElement | undefined
  return (
    <>
      <Button label="Import" onClick={() => input?.click()}>
        <Icon name="import" />
        Import
      </Button>
      <input
        aria-label="Import records file"
        type="file"
        accept="application/json"
        hidden
        ref={(element) => {
          input = element
          return () => {
            input = undefined
          }
        }}
        on:change={async (event: Event) => {
          const input = event.currentTarget
          if (!(input instanceof HTMLInputElement)) return
          const file = input.files?.[0]
          if (!file) return
          // Allow choosing the same capture again after clearing the timeline.
          input.value = ''
          await importRecordFile(admin, file)
        }}
      />
    </>
  )
}

function downloadRecords(records: readonly unknown[]) {
  const blob = new Blob([stringifyJson(records, 2)!], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'admin-records.json'
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * Inherited text styles of the host app stop at the shadow host. Inline styles
 * that a story or `keepAdminHostInView` sets on the host still win.
 */
const ADMIN_HOST_RESET = `
  :host {
    all: initial;
    display: block;
  }
  :host([hidden]) {
    display: none;
  }
`

let viewCounter = 0

/**
 * Mounts the Gantt-first admin into `host`'s shadow root and points JSX `css`
 * rules at that shadow sheet. With `floating`, the host becomes a fixed window
 * over the page. Call it inside `ADMIN_FRAME`.
 */
export function mountAdminView(
  host: HTMLElement,
  admin: OtlpAdmin,
  connection: AdminConnection | null,
  options: AdminViewOptions = {},
): () => void {
  host.dataset['adminHost'] = ''
  host.hidden = false
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
  const releaseInputBoundary = bindAdminInputBoundary(shadow)
  shadow.replaceChildren()
  const hostReset = document.createElement('style')
  hostReset.textContent = ADMIN_HOST_RESET
  shadow.append(hostReset)
  const adminSheet = bindAdminStylesheet(shadow)
  const { floating = false } = options
  const floatingOptions = floating === true ? {} : floating || null
  const viewId = ++viewCounter
  const minimized = atom(false, `_Admin.view.minimized.${viewId}`)
  const closed = atom(!options.initialOpen, `_Admin.view.closed.${viewId}`)
  const releaseHostBox = floatingOptions
    ? floatAdminHost(host, shadow, minimized, closed, floatingOptions)
    : keepAdminHostInView(host)
  const syncClosedPointer = (value: boolean) => {
    if (floatingOptions) return
    host.style.pointerEvents = value ? 'none' : ''
  }
  syncClosedPointer(closed())
  const removeClosedPointer = addChangeHook(closed, syncClosedPointer)
  const mountHost = document.createElement('div')
  mountHost.style.height = '100%'
  mountHost.style.minHeight = '0'
  shadow.append(mountHost)
  const mountPoint = document.createElement('div')
  mountPoint.style.height = '100%'
  mountPoint.style.minHeight = '0'
  mountHost.append(mountPoint)
  const app = (
    <OtlpApp
      admin={admin}
      connection={connection}
      minimized={minimized}
      closed={closed}
      floating={floatingOptions !== null}
    />
  )
  const mounted = mount(mountPoint, app)
  return () => {
    mounted.unmount()
    releaseInputBoundary()
    removeClosedPointer()
    if (!floatingOptions) host.style.pointerEvents = ''
    releaseHostBox()
    adminSheet.restore()
  }
}

export function createOtlpAdminApp(
  target: Element,
  options: OtlpAdminOptions,
  records: readonly unknown[] = [],
  viewOptions: AdminViewOptions = {},
): { admin: OtlpAdmin; unmount: () => void } {
  const admin = reatomOtlpAdmin(options)
  const host =
    target instanceof HTMLElement ? target : document.createElement('div')
  if (!(target instanceof HTMLElement)) target.append(host)
  return ADMIN_FRAME.run(() => {
    if (records.length > 0) admin.ingest(records)
    const unmount = mountAdminView(host, admin, null, viewOptions)
    return {
      admin,
      unmount: () => {
        unmount()
        ADMIN_FRAME.run(() => admin.disposeModel())
      },
    }
  })
}

import { atom, computed, peek, withChangeHook } from '@reatom/core'
import type { OtlpAdmin } from '../../otlp'
import { Button, Icon, SelectField, ToolbarGroup } from '../design-system'

/** Identical order across timeline implementations, including Paths. */
export function TimelineModes({
  admin,
  width,
}: {
  admin: OtlpAdmin
  width: () => number
}) {
  const narrow = computed(
    () => width() > 0 && width() < 435,
    '_Admin.timeline.narrow',
  )
  const modes = ['Causal', 'Waterfall', 'Log', 'Paths'] as const
  const active = () =>
    admin.timelineUnit() === 'paths'
      ? 'Paths'
      : admin.causalEnabled()
        ? 'Causal'
        : admin.gantt.mode() === 'log'
          ? 'Log'
          : 'Waterfall'
  const choose = (label: (typeof modes)[number]) => {
    if (label === active()) return
    if (label === 'Paths') return admin.openPaths()
    admin.timelineUnit.set('records')
    admin.causalEnabled.set(label === 'Causal')
    if (label !== 'Causal')
      admin.gantt.mode.set(label === 'Log' ? 'log' : 'waterfall')
  }
  return (
    <div
      role="group"
      aria-label="Timeline mode"
      css="display:flex; gap:2px; flex:none;"
    >
      {() => {
        if (narrow()) {
          const choice = atom<(typeof modes)[number]>(
            peek(active),
            '_Admin.timeline.modeChoice',
          ).extend(withChangeHook(choose))
          return (
            <span css="position:relative;display:flex;">
              <SelectField
                value={choice}
                label="Timeline mode"
                options={modes.map((label) => ({ value: label, label }))}
              />
              <span css="position:absolute; right:6px; top:50%; transform:translateY(-50%); pointer-events:none; display:flex;">
                <Icon name="chevron-down" />
              </span>
            </span>
          )
        }
        return modes.map((label) => (
          <Button
            label={label}
            variant="ghost"
            pressed={() => active() === label}
            testId={`gantt-mode-${label.toLowerCase()}`}
            onClick={() => choose(label)}
          >
            {label}
          </Button>
        ))
      }}
    </div>
  )
}

const compact = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumSignificantDigits: 3,
})

export function FollowLive({ admin }: { admin: OtlpAdmin }) {
  const unseen = admin.causal.unseen
  return (
    <Button
      label="Follow live"
      variant="ghost"
      pressed={admin.followLive}
      disabled={admin.providerActive}
      title={() =>
        admin.providerActive()
          ? 'Following is unavailable for remote pages'
          : admin.followLive()
            ? 'Stop following new records'
            : `Jump to the latest record and follow${unseen() ? ' · ' + unseen().toLocaleString() + ' new events' : ''}`
      }
      onClick={() => admin.followLive.toggle()}
    >
      <span css="display:flex; @container gantt (width < 490px) { display:none; }">
        <Icon name="follow" />
      </span>
      <span css="font-variant-numeric:tabular-nums; min-width: 7ch;">
        {() =>
          unseen()
            ? `${unseen() < 10000 ? unseen() : compact.format(unseen())} new`
            : admin.followLive()
              ? 'Following'
              : 'Follow'
        }
      </span>
    </Button>
  )
}

export function TimeControls({
  fit,
  zoom,
  disabled,
  fitDisabled = disabled,
}: {
  fit: () => void
  zoom: (factor: number) => void
  disabled: () => boolean
  fitDisabled?: () => boolean
}) {
  return (
    <ToolbarGroup>
      <Button
        variant="icon"
        label="Zoom out"
        testId="gantt-zoom-out"
        disabled={disabled}
        onClick={() => zoom(1 / 1.5)}
      >
        −
      </Button>
      <Button
        variant="ghost"
        label="Fit time"
        testId="gantt-fit"
        title="Fit the full time range"
        disabled={fitDisabled}
        onClick={fit}
      >
        Fit
      </Button>
      <Button
        variant="icon"
        label="Zoom in"
        testId="gantt-zoom-in"
        disabled={disabled}
        onClick={() => zoom(1.5)}
      >
        +
      </Button>
    </ToolbarGroup>
  )
}

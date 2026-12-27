import { effectiveConsentOf, hasBoundConsent } from './browserCapture.ts'
import type { BrowserTelemetry, OtelOptions } from './captureEngine.ts'
import { tracerSignalEnabled } from './consentPolicy.ts'
import type { DeliveryItem } from './exporter.ts'

type Signal = DeliveryItem['provenance']['signalClass']
type Flags = { traces: boolean; logs: boolean; publicLogs: boolean }

/**
 * Root switches and instance-wide grants have separate lifetimes. A later grant
 * can admit new work, but never restores a revoked snapshot or retry.
 */
export const createCapturePolicy = (
  instance: () => BrowserTelemetry,
  invalidate: (
    root: object | undefined,
    closed: Partial<Record<Signal, boolean>>,
  ) => void,
) => {
  let epoch = 0
  let diagnosticsEpoch = 0
  let analyticsEpoch = 0
  let analyticsGranted = false
  const rootEpochs = new WeakMap<object, Record<Signal, number>>()
  const snapshots = new WeakMap<object, number>()
  const revoked = (stamp: number, root: object, signal: Signal) =>
    (signal === 'analyticsLogs'
      ? !analyticsGranted || stamp < analyticsEpoch
      : signal !== 'publicLogs' && stamp < diagnosticsEpoch) ||
    stamp < (rootEpochs.get(root)?.[signal] ?? 0)

  const revokeAnalytics = () => {
    analyticsEpoch = ++epoch
    invalidate(undefined, { analyticsLogs: true })
  }
  const roots = new WeakMap<object, Flags>()
  const defaults = { traces: true, logs: true, publicLogs: true }
  const localFlags = (options: OtelOptions): Flags => {
    const { signals } = options
    const settings = hasBoundConsent(instance()) ? { signals } : options
    return {
      traces: tracerSignalEnabled(settings, 'traces'),
      logs: tracerSignalEnabled(settings, 'logs'),
      publicLogs: signals?.logs !== false,
    }
  }
  const flagsFor = (root: object): Flags => {
    const flags = roots.get(root) ?? defaults
    const otel = instance()
    if (
      !hasBoundConsent(otel) ||
      effectiveConsentOf(otel)?.diagnostics !== false
    )
      return flags
    return { traces: false, logs: false, publicLogs: flags.publicLogs }
  }
  const syncFlags = (root: object, options: OtelOptions) => {
    roots.set(root, localFlags(options))
    return flagsFor(root)
  }
  return {
    revokeAnalytics,
    flagsFor,
    syncFlags,
    transition(previous: OtelOptions, next: OtelOptions, root: object) {
      const before = localFlags(previous)
      const after = localFlags(next)
      roots.set(root, after)
      const traces = before.traces && !after.traces
      const diagnosticLogs = before.logs && !after.logs
      const publicLogs = before.publicLogs && !after.publicLogs
      const analyticsLogs =
        publicLogs ||
        (!hasBoundConsent(instance()) &&
          previous.consent?.analytics === true &&
          !next.consent?.analytics)
      if (!traces && !diagnosticLogs && !analyticsLogs) return
      epoch++
      const epochs = rootEpochs.get(root) ?? {
        traces: 0,
        diagnosticLogs: 0,
        publicLogs: 0,
        analyticsLogs: 0,
      }
      if (traces) epochs.traces = epoch
      if (diagnosticLogs) epochs.diagnosticLogs = epoch
      if (publicLogs) epochs.publicLogs = epoch
      if (analyticsLogs) epochs.analyticsLogs = epoch
      rootEpochs.set(root, epochs)
      invalidate(root, { traces, diagnosticLogs, publicLogs, analyticsLogs })
    },
    diagnosticsChanged(granted: boolean) {
      diagnosticsEpoch = ++epoch
      if (!granted)
        invalidate(undefined, {
          traces: true,
          diagnosticLogs: true,
        })
    },
    analyticsChanged(granted: boolean) {
      if (analyticsGranted === granted) return
      analyticsGranted = granted
      if (!granted) revokeAnalytics()
    },
    analyticsProvenance: (root: object) =>
      analyticsGranted
        ? { root, signalClass: 'analyticsLogs' as const, epoch }
        : undefined,
    stamp(metadata: object) {
      snapshots.set(metadata, epoch)
    },
    stale(metadata: object, root: object, signal: Signal) {
      return revoked(snapshots.get(metadata) ?? epoch, root, signal)
    },
    provenance(root: object, signalClass: Signal) {
      return { root, signalClass, epoch }
    },
    canDeliver({ provenance: { root, signalClass, epoch } }: DeliveryItem) {
      // Reading the policy can itself observe withdrawal before subscriptions run.
      const flags = flagsFor(root)
      return (
        !revoked(epoch, root, signalClass) &&
        (signalClass === 'traces'
          ? flags.traces
          : signalClass === 'diagnosticLogs'
            ? flags.logs
            : flags.publicLogs)
      )
    },
  }
}

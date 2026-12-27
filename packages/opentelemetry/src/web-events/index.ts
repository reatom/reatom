import { type AtomLike, bind, type BooleanAtom, type Ext } from '@reatom/core'

import type { BrowserTelemetry } from '../captureEngine.ts'
import {
  type WebAnalytics,
  type WebAnalyticsOptions,
  withWebAnalytics,
} from '../web-analytics/connectWebAnalytics.ts'
import type { AnalyticsHooks } from '../web-analytics/hooks.ts'
import { installClicks, type WebClicksOptions } from './clicks.ts'
import {
  causeOf,
  type Collector,
  type Track,
  webCollector,
  type WebCollectorHost,
} from './dom.ts'
import { installForms, type WebFormsOptions } from './forms.ts'
import {
  installImpressions,
  type WebImpressionsOptions,
} from './impressions.ts'
import { installScroll, type WebScrollOptions } from './scroll.ts'

export type {
  WebClicksOptions,
  WebFormsOptions,
  WebImpressionsOptions,
  WebScrollOptions,
}

type Analytics =
  | (BrowserTelemetry & { analytics: WebAnalytics })
  | (AtomLike & WebCollectorHost)

function collect(
  target: Analytics,
  member: string,
  install: (track: Track) => Collector,
) {
  if (webCollector in target) return target[webCollector](member, install)
  const [featureControl, analyticsLifecycle, fieldEvents, interactionId] =
    target.analytics[webCollector]
  return featureControl(target, member, () => {
    const lifecycle = analyticsLifecycle(target)
    let current: Collector | undefined
    const track: Track = bind((name, attrs, event) => {
      if (event) attrs['interaction.id'] = interactionId(target, causeOf(event))
      target.analytics.track(name, attrs)
    })
    const view = (id?: string) => {
      if (current?.covered) fieldEvents.delete(target)
      current?.dispose()
      current =
        id && typeof document !== 'undefined' ? install(track) : undefined
      if (current?.covered) fieldEvents.set(target, current.covered)
    }
    const hooks: AnalyticsHooks = {
      view,
      engagement: (attrs) => current?.engagement?.(attrs),
      flush: (reason) => current?.flush?.(reason),
    }
    view(lifecycle.id)
    lifecycle.add(hooks)
    return {
      dispose() {
        lifecycle.delete(hooks)
        view()
      },
    }
  })
}

export const withWebClicks =
  (
    options: WebClicksOptions = {},
  ): Ext<Analytics, { webClicks: BooleanAtom }> =>
  (otel) => ({
    webClicks: collect(otel, 'webClicks', (track) =>
      installClicks(track, options),
    ),
  })
export const withWebForms =
  (options: WebFormsOptions = {}): Ext<Analytics, { webForms: BooleanAtom }> =>
  (otel) => ({
    webForms: collect(otel, 'webForms', (track) =>
      installForms(track, options),
    ),
  })
export const withWebScroll =
  (
    options: WebScrollOptions = {},
  ): Ext<Analytics, { webScroll: BooleanAtom }> =>
  (otel) => ({
    webScroll: collect(otel, 'webScroll', (track) =>
      installScroll(track, options),
    ),
  })
export const withWebImpressions =
  (
    options: WebImpressionsOptions = {},
  ): Ext<Analytics, { webImpressions: BooleanAtom }> =>
  (otel) => ({
    webImpressions: collect(otel, 'webImpressions', (track) =>
      installImpressions(track, options),
    ),
  })

export interface WebEventsOptions {
  clicks?: boolean | WebClicksOptions
  forms?: boolean | WebFormsOptions
  scroll?: boolean | WebScrollOptions
  impressions?: boolean | WebImpressionsOptions
}

type Controls<Options extends WebEventsOptions = WebEventsOptions> = {
  [
    K in keyof WebEventsOptions as Options[K] extends false
      ? never
      : `web${Capitalize<K>}`
  ]-?: false extends Options[K] ? BooleanAtom | undefined : BooleanAtom
}

/** All four collectors default to enabled. Pass false to omit a collector. */
export function withWebEvents<const Options extends WebEventsOptions = {}>(
  options?: Options,
): Ext<Analytics, Controls<Options>>
export function withWebEvents({
  clicks,
  forms,
  scroll,
  impressions,
}: WebEventsOptions = {}): Ext<Analytics, Partial<Controls>> {
  return (otel) => {
    // Preflight the entire group before any listener or observer is attached.
    for (const [member, enabled] of [
      ['webClicks', clicks],
      ['webForms', forms],
      ['webScroll', scroll],
      ['webImpressions', impressions],
    ] as const)
      if (enabled !== false && member in otel)
        throw new Error(member + ' already installed')
    return {
      ...(clicks !== false &&
        withWebClicks(clicks === true ? {} : clicks)(otel)),
      ...(forms !== false && withWebForms(forms === true ? {} : forms)(otel)),
      ...(scroll !== false &&
        withWebScroll(scroll === true ? {} : scroll)(otel)),
      ...(impressions !== false &&
        withWebImpressions(impressions === true ? {} : impressions)(otel)),
    }
  }
}

export type WebAnalyticsPresetOptions = WebAnalyticsOptions & WebEventsOptions

export const withWebAnalyticsPreset =
  (
    options: WebAnalyticsPresetOptions = {},
  ): Ext<BrowserTelemetry, Controls & { analytics: WebAnalytics }> =>
  (otel) => {
    const target = otel.extend(withWebAnalytics(options))
    return { analytics: target.analytics, ...withWebEvents(options)(target) }
  }

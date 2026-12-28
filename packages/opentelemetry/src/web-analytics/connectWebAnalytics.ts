import { webCollector } from '../web-events/dom.ts'
import { fieldEvents, interactionId } from '../interaction.ts'
import { analyticsLifecycle } from './hooks.ts'
import { sanitizeUrl, sanitizeErrorText } from '../urlPolicy.ts'
import { internalsOf } from '../instanceInternals.ts'
import { featureControl } from '../feature.ts'
import { sampleSessionRatio } from '../sampling.ts'
import {
  effectiveConsentOf,
  listenersFor,
  setBrowserMetadata,
  setBrowserSessionSampling,
} from '../browserCapture.ts'
import {
  abortVar,
  bind,
  action,
  atom,
  computed,
  isAtom,
  top,
  type BooleanAtom,
  type Computed,
  type Ext,
  onEvent,
  urlAtom,
  visibilityAtom,
  wrap,
  type Action,
  type Atom,
} from '@reatom/core'

import { internalName } from '../internalName.ts'
import { EMAIL_SCRUB } from '../scrubEmail.ts'
import { isDevelopment } from '../devWarnings.ts'
import { OTEL } from '../diag.ts'
import { exceptionType } from '../errorMetadata.ts'
import {
  markBrowserErrorReported,
  hasStandaloneBrowserErrors,
} from '../reportedBrowserErrors.ts'
import { type BrowserTelemetry } from '../captureEngine.ts'
import type { SpanContext } from '../traceContext.ts'
import type { OtlpAttrValue } from '../toOtlpValue.ts'
import {
  attributionPairAttributes,
  campaignFingerprint,
  DEFAULT_ATTRIBUTION_PARAMS,
  DEFAULT_SESSION_TIMEOUT_MS,
  fingerprintFromAttribution,
  hasAttributionValues,
  hasWindow,
  isSameOriginReferrer,
  isStoredSession,
  isStoredVisitor,
  lastTouchPageAttributes,
  mintIdentityId,
  pruneRateWindow,
  readCampaign,
  readDocumentHasFocus,
  readStorageJson,
  resolveConsentSource,
  sessionStorageKey,
  shouldExpireVisitor,
  shouldRotateCampaign,
  shouldRotateIdle,
  shouldRotateMidnight,
  type Attribution,
  type StoredSession,
  type StoredVisitor,
  visitorStorageKey,
  webStorage,
  writeStorageJson,
} from './identity.ts'

import type {
  EarlyWebAnalyticsReader,
  EarlyWebAnalyticsRecord,
} from './readEarlyWebAnalytics.ts'

export type { Attribution }

export type NavigationSource =
  'urlAtom' | 'navigation-api' | 'popstate' | 'manual'

export type AnalyticsSession = {
  id?: string
  start?: number
  previousId?: string
}

export type AnalyticsPage = {
  id?: string
  path?: string
  url?: string
  name?: string
}

type BooleanReader = {
  (): boolean
}

type ConsentSnapshotReader = {
  ():
    | {
        submitted?: boolean
        categories?: { analytics?: boolean }
      }
    | null
    | undefined
}

type AnalyticsConsentCategories = {
  analytics: BooleanReader
}

type AnalyticsConsentForm = {
  fields: { analytics: BooleanReader }
  snapshot: ConsentSnapshotReader
}

export interface WebAnalyticsOptions {
  /**
   * Analytics send and identity storage stay off when this is omitted, false,
   * or an analytics category that is not true. A `reatomGDPR` form grants only
   * from its submitted snapshot, not live checkboxes. `diagnostics` is not a
   * back door.
   */
  consent?:
    boolean | BooleanReader | AnalyticsConsentCategories | AnalyticsConsentForm
  /**
   * Pass readEarlyWebAnalytics() to consume a preinstalled document buffer
   * once.
   */
  early?: EarlyWebAnalyticsReader
  autoPageViews?: boolean
  errors?: boolean
  persistVisitor?: boolean
  /** Persist session identity and sampling decision. Default true. */
  persistSession?: boolean
  captureQuery?: boolean
  captureErrorDetails?: boolean
  /**
   * Use 'manual' to skip navigation listeners and call analytics.pageView()
   * from your router. Set autoPageViews to false to skip the initial view too.
   */
  navigation?: NavigationSource
  storageKey?: string
  sessionTimeout?: number
  /** Absolute session lifetime in milliseconds. Default four hours. */
  sessionMaxLifetime?: number
  perTab?: boolean
  rotateAtMidnight?: boolean
  attributionParams?: string[]
  /** Analytics exception ratio (`analytics.sampling.errors`). Default 1. */
  errorSampling?: number
  /**
   * Per-signature error cap and per-name event cap, each per page per minute.
   * Defaults 10 and 60. `0` means no client cap.
   */
  rateLimit?: {
    errorsPerMin?: number
    eventsPerMin?: number
    byName?: Record<string, number>
  }
}

type ReadonlyChild<T> = Computed<T>

// Provide only the host primitives. The optional DOM extensions own installation.
const collectors = [
  featureControl,
  analyticsLifecycle,
  fieldEvents,
  interactionId,
] as const

export interface WebAnalytics extends BooleanAtom {
  [webCollector]: typeof collectors
  visitor: ReadonlyChild<string | undefined>
  session: ReadonlyChild<AnalyticsSession>
  page: ReadonlyChild<AnalyticsPage>
  attribution: ReadonlyChild<Attribution>
  focus: ReadonlyChild<boolean>
  /** Records a custom event only while analytics consent is granted. */
  track: Action<
    [name: string, attributes?: Record<string, OtlpAttrValue>],
    void
  >
  pageView: Action<[attributes?: Record<string, OtlpAttrValue>], void>
  setView: Action<[name?: string], void>
  rotateSession: Action<[expectedId?: string], void>
}

const toPublicSession = (session: StoredSession): AnalyticsSession => ({
  id: session.id,
  start: session.startedAt,
  previousId: session.previousId,
})

type AnalyticsState = {
  visitorStateAtom: Atom<StoredVisitor | undefined>
  sessionStateAtom: Atom<StoredSession | undefined>
  memorySessionAtom: Atom<AnalyticsSession>
  pageAtom: Atom<AnalyticsPage>
  focusAtom: Atom<boolean>
}

export const withWebAnalytics =
  (
    options: WebAnalyticsOptions = {},
  ): Ext<BrowserTelemetry, { analytics: WebAnalytics }> =>
  (otel) => {
    const prefix = internalName(otel.instanceName, 'analytics')
    const state: AnalyticsState = {
      visitorStateAtom: atom<StoredVisitor | undefined>(
        undefined,
        `${prefix}.visitorStored`,
      ),
      sessionStateAtom: atom<StoredSession | undefined>(
        undefined,
        `${prefix}.sessionStored`,
      ),
      memorySessionAtom: atom<AnalyticsSession>({}, `${prefix}.sessionMemory`),
      pageAtom: atom<AnalyticsPage>({}, `${prefix}.pageState`),
      focusAtom: atom(false, `${prefix}.focusState`),
    }
    let active: ReturnType<typeof installWebAnalytics> | undefined
    let installGeneration = 0
    const control = featureControl(otel, 'analytics', () => {
      const generation = ++installGeneration
      let installed: typeof active
      let stop: (() => void) | undefined
      const start = () => {
        installed = installWebAnalytics(otel, options, state)
        if (generation === installGeneration) active = installed
      }
      if (
        typeof document !== 'undefined' &&
        (document as Document & { prerendering?: boolean }).prerendering
      ) {
        const activate = bind(start)
        document.addEventListener('prerenderingchange', activate, {
          once: true,
        })
        stop = () =>
          document.removeEventListener('prerenderingchange', activate)
      } else start()
      return {
        dispose() {
          stop?.()
          installed?.dispose()
          if (active === installed) active = undefined
        },
      }
    })
    return {
      analytics: Object.assign(control, {
        [webCollector]: collectors,
        visitor: computed(
          () => state.visitorStateAtom()?.id,
          `${prefix}.visitor`,
        ),
        session: computed(() => {
          const stored = state.sessionStateAtom()
          return stored ? toPublicSession(stored) : state.memorySessionAtom()
        }, `${prefix}.session`),
        page: computed(() => state.pageAtom(), `${prefix}.page`),
        attribution: computed(
          () => state.visitorStateAtom()?.lastTouch ?? {},
          `${prefix}.attribution`,
        ),
        focus: computed(() => state.focusAtom(), `${prefix}.focus`),
        setView: action(
          (name?: string) => active?.setView(name),
          `${prefix}.setView`,
        ),
        rotateSession: action(
          (expectedId?: string) => active?.rotateSession(expectedId),
          `${prefix}.rotateSession`,
        ),
        track: action(
          (name: string, attributes?: Record<string, OtlpAttrValue>) =>
            active?.track(name, attributes),
          `${prefix}.track`,
        ),
        pageView: action(
          (attributes?: Record<string, OtlpAttrValue>) =>
            active?.pageView(attributes),
          `${prefix}.pageView`,
        ),
      }),
    }
  }

const readNavigationTarget = (): EventTarget | undefined => {
  const navigation = (
    window as Window & { navigation?: { addEventListener?: unknown } }
  ).navigation
  if (navigation && typeof navigation.addEventListener === 'function') {
    return navigation as EventTarget
  }
  return undefined
}

const ACTIVE_IDLE_MS = 5_000
const ENGAGEMENT_EVENT = 'app.page.engagement'
const VISIBLE_MS_ATTR = 'app.engagement.visible_ms'
const ACTIVE_MS_ATTR = 'app.engagement.active_ms'
const INPUT_EVENT_TYPES = [
  'pointerdown',
  'keydown',
  'scroll',
  'touchstart',
] as const
const DEFAULT_ERRORS_PER_MIN = 10
const DEFAULT_EVENTS_PER_MIN = 60
const EXCEPTION_EVENT = 'exception'
const EXCEPTION_SUPPRESSED_EVENT = 'exception.suppressed'
const PHONE_SCRUB =
  /(?<![\dA-Fa-f])(?:\+|00)?(?:\d[\s().\-]?){10,15}\d(?![\dA-Fa-f])/g

const scrubAnalyticsText = (value: string) =>
  value
    .replace(/(https?:\/\/[^\s?#)]+)[?#][^\s)]*/gi, '$1')
    .replace(EMAIL_SCRUB, '[email]')
    .replace(PHONE_SCRUB, '[phone]')

// V8 and Gecko stack lines. Varying column offsets should not split
// occurrences of the same error at the same function and line.
const firstStackFrame = (stack?: string) =>
  stack?.match(/^[ \t]*((?:at |[^@\s]*@).+:\d+):\d+\)?[ \t]*$/m)?.[1] ?? ''

const errorFromWindowEvent = (event: Event): unknown => {
  if (event.type === 'unhandledrejection') {
    return (event as PromiseRejectionEvent).reason
  }
  const errorEvent = event as ErrorEvent
  return (
    errorEvent.error ??
    (typeof errorEvent.message === 'string'
      ? new Error(errorEvent.message)
      : undefined)
  )
}

type TracePair = { traceId: string; spanId: string }

type SignatureWindow = {
  type: string
  sentAt: number[]
  sent: number
  dropped: number
}

const installWebAnalytics = (
  otel: BrowserTelemetry,
  options: WebAnalyticsOptions,
  {
    visitorStateAtom,
    sessionStateAtom,
    memorySessionAtom,
    pageAtom,
    focusAtom,
  }: AnalyticsState,
) => {
  const prefix = internalName(otel.instanceName, 'analytics')
  const stops: Array<() => void> = []
  let analyticsDisposed = false
  let analyticsAbort: AbortController | undefined
  let openedPageViews = 0
  let consentedPageViews = 0
  let consentListenersReady = false
  let analyticsPageContext: TracePair | undefined
  let runningSince: number | undefined
  let lastInput = Date.now()
  let visibleTime = 0
  let activeTime = 0
  const errorWindows = new Map<string, SignatureWindow>()
  const eventWindows = new Map<string, number[]>()
  const errorsPerMin = options.rateLimit?.errorsPerMin ?? DEFAULT_ERRORS_PER_MIN
  const eventsPerMin = options.rateLimit?.eventsPerMin ?? DEFAULT_EVENTS_PER_MIN
  const eventsByName = options.rateLimit?.byName ?? {}
  const errorSampleRatio = options.errorSampling ?? 1
  const internals = internalsOf(otel)
  const recordedExceptions = internals?.recordedExceptions
  const storageKeyName = options.storageKey ?? otel.instanceName
  const persistVisitor = options.persistVisitor !== false
  const persistSession = options.persistSession !== false
  const sessionTimeout = options.sessionTimeout ?? DEFAULT_SESSION_TIMEOUT_MS
  const sessionMaxLifetime = options.sessionMaxLifetime ?? 4 * 60 * 60 * 1000
  const perTab = options.perTab === true
  const rotateAtMidnight = options.rotateAtMidnight === true
  const attributionParams =
    options.attributionParams ?? DEFAULT_ATTRIBUTION_PARAMS
  const visitorKey = visitorStorageKey(storageKeyName)
  const sessionKey = sessionStorageKey(storageKeyName)
  const lifecycle = analyticsLifecycle(otel)
  const publishView = (id?: string) => {
    lifecycle.id = id
    for (const hooks of lifecycle) hooks.view?.(id)
  }
  let skipped = false
  let documentInbound = true
  let early: EarlyWebAnalyticsRecord | undefined
  const currentUrl = () => early?.url ?? new URL(window.location.href)
  let identityStorageListening = false
  const cleanup = () => {
    if (analyticsDisposed) return
    analyticsDisposed = true
    publishView()
    try {
      analyticsAbort?.abort()
    } catch {
      /* Aborting an install scope can throw the abort reason. */
    } finally {
      analyticsAbort = undefined
      while (stops.length) {
        try {
          stops.pop()!()
        } catch {
          /* Finish releasing the remaining owned resources. */
        }
      }
      if (internals) {
        internals.rateLimitDrops.count = 0
        internals.invalidateStats()
      }
    }
  }
  try {
    const resolvedConsent = resolveConsentSource(
      options.consent ??
        computed(() => {
          otel()
          return effectiveConsentOf(otel)?.analytics === true
        }, `${prefix}.readConsent`),
      `${prefix}.readConsent`,
    )
    const readConsent =
      options.consent === undefined
        ? () => effectiveConsentOf(otel)?.analytics === true
        : resolvedConsent.allowed
    const allowed = () => {
      const granted = readConsent()
      internals?.analyticsChanged(granted)
      return !skipped && granted
    }
    const startedWithoutAnalyticsConsent = !allowed()
    stops.push(
      setBrowserMetadata(otel, () => {
        if (!allowed()) return {}
        const attrs: Record<string, OtlpAttrValue> = {}
        const id = sessionStateAtom()?.id ?? memorySessionAtom().id
        if (id) attrs['session.id'] = id
        // The router may already have changed location when we flush the
        // previous page's engagement and suppressed exceptions.
        const { name, url, path, id: viewId } = pageAtom()
        if (viewId) attrs['view.id'] = viewId
        if (name !== undefined) attrs['view.name'] = name
        if (url && path) {
          attrs['url.full'] = attrs['page.url'] = url
          attrs['url.path'] = attrs['page.path'] = path
        }
        return attrs
      }),
    )

    stops.push(
      setBrowserSessionSampling(otel, () => {
        if (!allowed()) return
        const session = sessionStateAtom()
        if (session && typeof session.sampled === 'boolean')
          return { id: session.id, sampled: session.sampled }
        return undefined
      }),
    )

    const identityAttributes = (attrs: Record<string, OtlpAttrValue>) => {
      const attributes: Record<string, OtlpAttrValue> = {
        ...attrs,
        'app.analytics.consent': resolvedConsent.stamp,
      }
      const sessionId = sessionStateAtom()?.id
      const visitorId = visitorStateAtom()?.id
      const viewId = pageAtom().id
      if (viewId) attributes['view.id'] = viewId
      if (sessionId) attributes['session.id'] = sessionId
      if (visitorId) attributes['app.visitor.id'] = visitorId
      return attributes
    }

    const attachIdentityStorage = () => {
      if (identityStorageListening) return
      identityStorageListening = true
      stops.push(
        onEvent(window, 'storage', (event: Event) => {
          if (!allowed()) return
          const { key, newValue } = event as StorageEvent
          if (!newValue) return
          let parsed: unknown
          try {
            parsed = JSON.parse(newValue)
          } catch {
            return
          }
          if (key === sessionKey && persistSession && !perTab) {
            if (!isStoredSession(parsed)) return
            sessionStateAtom.set(parsed)
          }
          if (key === visitorKey && persistVisitor) {
            if (!isStoredVisitor(parsed)) return
            visitorStateAtom.set(parsed)
          }
        }),
      )
    }

    const logOnPageTrace = (
      eventName: string,
      attributes: Record<string, OtlpAttrValue>,
    ) => {
      if (!allowed()) return
      const consented = identityAttributes(attributes)
      const emit = () =>
        internals?.analyticsLogs(eventName, consented, early?.timeMs)
      if (internals && !internals.currentTrace() && analyticsPageContext)
        internals.runInTrace(analyticsPageContext as SpanContext, emit)
      else emit()
    }

    const logAnalytics = (
      eventName: string,
      attributes: Record<string, OtlpAttrValue>,
    ) => {
      if (!allowed()) return
      const limit = Object.hasOwn(eventsByName, eventName)
        ? eventsByName[eventName]!
        : eventsPerMin
      if (limit !== 0) {
        const now = Date.now()
        const sentAt = eventWindows.get(eventName) ?? []
        pruneRateWindow(sentAt, now)
        if (sentAt.length >= limit) {
          if (internals) {
            internals.rateLimitDrops.count++
            internals.invalidateStats()
          }
          eventWindows.set(eventName, sentAt)
          return
        }
        sentAt.push(now)
        eventWindows.set(eventName, sentAt)
      }
      logOnPageTrace(eventName, attributes)
    }

    const sample = (id: string) => {
      const ratio = otel().sampling?.ratio
      return sampleSessionRatio(
        id,
        typeof ratio === 'number' && Number.isFinite(ratio) ? ratio : 1,
      )
    }
    const expired = (session: StoredSession, now: number) =>
      shouldRotateIdle(session.lastActivity, now, sessionTimeout) ||
      now - session.startedAt >= sessionMaxLifetime ||
      shouldRotateMidnight(session.startedAt, now, rotateAtMidnight)

    const mintSession = (
      now: number,
      campaign: string,
      previousId?: string,
    ): StoredSession => {
      const id = mintIdentityId()
      return {
        id,
        sampled: sample(id),
        startedAt: now,
        lastActivity: now,
        previousId,
        campaign,
        pageViews: 0,
        events: 0,
        engagedMs: 0,
      }
    }

    let lastSync = -Infinity
    const syncInterval = Math.min(5000, sessionTimeout / 2, sessionMaxLifetime)
    const syncIdentity = action(
      (input: { inbound: boolean; pageView?: boolean }) => {
        if (!allowed()) return
        const now = early?.timeMs ?? Date.now()
        lastSync = now
        if (!hasWindow()) return
        const url = currentUrl()
        const nextFingerprint = campaignFingerprint(url, attributionParams)
        const nextCampaign = readCampaign(url, attributionParams)
        const inbound =
          input.inbound && !isSameOriginReferrer(document.referrer, url.origin)

        let visitorState = visitorStateAtom()
        if (persistVisitor && !visitorState) {
          const storedVisitor = readStorageJson<unknown>(
            webStorage('local'),
            visitorKey,
          )
          if (isStoredVisitor(storedVisitor)) visitorState = storedVisitor
        }
        if (visitorState && shouldExpireVisitor(visitorState.createdAt, now)) {
          visitorState = undefined
        }
        if (!visitorState) {
          visitorState = {
            id: mintIdentityId(),
            createdAt: now,
            lastSeen: now,
            firstTouch: nextCampaign,
            lastTouch: nextCampaign,
          }
        } else {
          let lastTouch = visitorState.lastTouch
          const lastFingerprint = fingerprintFromAttribution(
            lastTouch,
            attributionParams,
          )
          if (shouldRotateCampaign(inbound, lastFingerprint, nextFingerprint)) {
            lastTouch = nextCampaign
          } else if (inbound && hasAttributionValues(nextCampaign)) {
            lastTouch = {
              ...lastTouch,
              ...nextCampaign,
            }
          }
          visitorState = {
            ...visitorState,
            lastSeen: now,
            lastTouch,
          }
        }

        let sessionState = sessionStateAtom()
        if (!sessionState && persistSession) {
          const storedSession = readStorageJson<unknown>(
            webStorage(perTab ? 'session' : 'local'),
            sessionKey,
          )
          if (isStoredSession(storedSession)) sessionState = storedSession
        }

        const sessionIsNew =
          !sessionState ||
          expired(sessionState, now) ||
          shouldRotateCampaign(inbound, sessionState.campaign, nextFingerprint)
        if (!sessionState || sessionIsNew) {
          sessionState = mintSession(now, nextFingerprint, sessionState?.id)
        } else {
          sessionState = { ...sessionState, lastActivity: now }
          if (typeof sessionState.sampled !== 'boolean')
            sessionState.sampled = sample(sessionState.id)
        }
        if (input.pageView) sessionState.pageViews++
        visitorStateAtom.set(visitorState)
        sessionStateAtom.set(sessionState)
        if (allowed()) {
          if (persistVisitor) {
            writeStorageJson(webStorage('local'), visitorKey, visitorState)
          }
          if (persistSession) {
            writeStorageJson(
              webStorage(perTab ? 'session' : 'local'),
              sessionKey,
              sessionState,
            )
          }
        }
        if (sessionIsNew) {
          const attributes = attributionPairAttributes(
            visitorState.firstTouch,
            visitorState.lastTouch,
          )
          if (sessionState.previousId) {
            attributes['session.previous_id'] = sessionState.previousId
          }
          logAnalytics('session.start', attributes)
        }
      },
      `${prefix}.syncIdentity`,
    )

    const touch = () => {
      if (Date.now() - lastSync >= syncInterval)
        syncIdentity({ inbound: documentInbound })
    }

    const track = (
      name: string,
      attributes: Record<string, OtlpAttrValue> = {},
    ) => {
      if (!hasWindow() || analyticsDisposed || !allowed() || !name.trim())
        return
      touch()
      logAnalytics(name, attributes)
    }

    const flushExceptionSummaries = () => {
      if (!allowed()) return
      for (const bucket of errorWindows.values()) {
        if (bucket.dropped === 0) continue
        logOnPageTrace(EXCEPTION_SUPPRESSED_EVENT, {
          'exception.type': bucket.type,
          'app.exception.count': bucket.dropped + bucket.sent,
        })
        bucket.dropped = 0
        bucket.sent = 0
      }
    }

    const captureWindowException = (event?: Event) => {
      if ((!early && hasStandaloneBrowserErrors(otel)) || !allowed()) return
      const error = event && errorFromWindowEvent(event)
      if (
        typeof error === 'object' &&
        error !== null &&
        recordedExceptions?.has(error)
      ) {
        return
      }
      touch()
      if (errorSampleRatio < 1 && Math.random() >= errorSampleRatio) return

      const type = exceptionType(error)
      const includeDetails = options.captureErrorDetails === true
      const errorObject = error instanceof Error ? error : undefined
      const scrubbedMessage =
        includeDetails && typeof errorObject?.message === 'string'
          ? scrubAnalyticsText(errorObject.message)
          : ''
      const stack =
        includeDetails && typeof errorObject?.stack === 'string'
          ? scrubAnalyticsText(errorObject.stack)
          : undefined
      const frame = firstStackFrame(stack)
      const signature = early
        ? early.name
        : `${type}\0${scrubbedMessage}\0${frame}`
      const now = Date.now()
      const bucket = errorWindows.get(signature) ?? {
        type,
        sentAt: [],
        sent: 0,
        dropped: 0,
      }
      pruneRateWindow(bucket.sentAt, now)
      if (errorsPerMin !== 0 && bucket.sentAt.length >= errorsPerMin) {
        bucket.dropped++
        if (internals) {
          internals.rateLimitDrops.count++
          internals.invalidateStats()
        }
        errorWindows.set(signature, bucket)
        return
      }
      if (!markBrowserErrorReported(otel, error, now)) return
      bucket.sentAt.push(now)
      bucket.sent++
      errorWindows.set(signature, bucket)

      if (early) {
        logOnPageTrace(early.name, early.attributes)
        return
      }
      const attributes: Record<string, OtlpAttrValue> = {
        'exception.type': type,
        'exception.source':
          event?.type === 'error' ? 'window.error' : 'unhandledrejection',
      }
      if (scrubbedMessage)
        attributes['exception.message'] = sanitizeErrorText(
          otel,
          scrubbedMessage,
        ) as string
      if (stack)
        attributes['exception.stacktrace'] = sanitizeErrorText(
          otel,
          stack,
        ) as string
      logOnPageTrace(EXCEPTION_EVENT, attributes)
    }

    let fullUrl: string | undefined
    const emitConsentedPageView = (
      attributes?: Record<string, OtlpAttrValue>,
    ) => {
      if (!allowed()) return
      const page = pageAtom()
      if (!page.id) pageAtom.set({ ...page, id: mintIdentityId() })
      syncIdentity({ inbound: documentInbound, pageView: true })
      documentInbound = false
      if (!internals?.currentTrace() && !otel.pageTrace()) {
        const path = page.path ?? '/'
        otel.traceVar.set(otel.createTrace({ name: `page_view ${path}` }))
      }
      analyticsPageContext = internals?.currentTrace() ?? otel.pageTrace()
      const isFirstConsentedView = consentedPageViews === 0
      const url = currentUrl()
      logAnalytics('app.page_view', {
        ...lastTouchPageAttributes(visitorStateAtom()?.lastTouch),
        'url.path': page.path!,
        'url.full': fullUrl ?? page.url!,
        ...lastTouchPageAttributes(readCampaign(url, attributionParams)),
        ...attributes,
      })
      consentedPageViews++
      publishView(pageAtom().id)
      if (isFirstConsentedView && startedWithoutAnalyticsConsent) {
        flushPageEngagement('consent')
      }
    }

    const pageView = action((attributes?: Record<string, OtlpAttrValue>) => {
      if (analyticsDisposed || !hasWindow()) return
      const rawUrl = currentUrl()
      const next = sanitizeUrl(otel, rawUrl, 'page')
      const currentPath = next?.pathname
      const page: AnalyticsPage = {
        path: currentPath,
        url: next === rawUrl ? next.origin + next.pathname : next?.href,
        name: pageAtom().name,
      }
      if (openedPageViews > 0) {
        if (!early) finish('navigation')
        else flushExceptionSummaries()
        if (pageAtom().path !== currentPath) {
          errorWindows.clear()
          eventWindows.clear()
        }
      }
      fullUrl = options.captureQuery && !early ? next?.href : undefined
      skipped = !next || early?.name === 'skip'
      // Re-enabling this collector on its current page resumes the same
      // view. Independent instances never share a view ID or suppress visits.
      const resume =
        openedPageViews === 0 &&
        currentPath === pageAtom().path &&
        pageAtom().id
      if (skipped || (early && options.autoPageViews === false) || resume) {
        if (!skipped && resume) page.id = resume
        pageAtom.set(page)
        publishView(allowed() ? page.id : undefined)
        openedPageViews++
        consentedPageViews++
        analyticsPageContext = internals?.currentTrace() ?? otel.pageTrace()
        return
      }
      openedPageViews++
      pageAtom.set(page)
      emitConsentedPageView(attributes)
    }, `${prefix}.pageView`)

    const dispose = action(cleanup, `${prefix}.dispose`)

    const rotateSession = action((expectedId?: string) => {
      if (analyticsDisposed || !allowed()) return
      const previous = sessionStateAtom()
      if (expectedId !== undefined && previous?.id !== expectedId) return
      const next = mintSession(
        Date.now(),
        previous?.campaign ?? '',
        previous?.id,
      )
      sessionStateAtom.set(next)
      if (persistSession)
        writeStorageJson(
          webStorage(perTab ? 'session' : 'local'),
          sessionKey,
          next,
        )
      analyticsPageContext = undefined
      logAnalytics(
        'session.start',
        previous ? { 'session.previous_id': previous.id } : {},
      )
    }, `${prefix}.rotateSession`)

    const setView = action((name?: string) => {
      if (analyticsDisposed) return
      const next = name?.slice(0, 256) || undefined
      const previous = pageAtom().name
      if (previous === next) return
      pageAtom.set((page) => ({ ...page, name: next }))
      if (!allowed()) return
      syncIdentity({ inbound: false })
      logAnalytics('app.view_change', {
        fromView: previous ?? '',
        toView: next ?? '',
      })
    }, `${prefix}.setView`)

    const model = { track, pageView, rotateSession, setView, dispose }

    if (!hasWindow()) {
      if (isDevelopment()) {
        console.warn(OTEL + 'no window')
      }
      return model
    }

    if (!allowed() && !sessionStateAtom()?.id && !memorySessionAtom().id) {
      memorySessionAtom.set({
        id: mintIdentityId(),
        start: Date.now(),
      })
    }

    const hasRoutes = Object.keys(urlAtom.routes).length > 0
    const navigation =
      options.navigation ??
      (hasRoutes
        ? 'urlAtom'
        : readNavigationTarget()
          ? 'navigation-api'
          : 'popstate')
    if (
      navigation === 'urlAtom' &&
      urlAtom.catchLinks() &&
      !hasRoutes &&
      isDevelopment()
    ) {
      console.warn(OTEL + 'urlAtom navigation without routes')
    }

    const addElapsedEngagement = (now = Date.now()) => {
      if (runningSince === undefined) return
      visibleTime += Math.max(0, now - runningSince)
      activeTime += Math.max(
        0,
        Math.min(now, lastInput + ACTIVE_IDLE_MS) -
          Math.max(runningSince, lastInput),
      )
      runningSince = undefined
    }

    const startEngagementClock = (now = Date.now()) => {
      if (runningSince !== undefined) return
      if (
        hidden ||
        document.visibilityState !== 'visible' ||
        !readDocumentHasFocus()
      ) {
        return
      }
      runningSince = now
    }

    const resetRamEngagement = () => {
      addElapsedEngagement()
      visibleTime = 0
      activeTime = 0
      startEngagementClock()
    }

    const flushPageEngagement = (reason: 'hide' | 'navigation' | 'consent') => {
      addElapsedEngagement()
      if (!allowed()) {
        if (reason === 'navigation') resetRamEngagement()
        return
      }
      const visibleMs = visibleTime
      const activeMs = activeTime
      visibleTime = 0
      activeTime = 0
      if (reason !== 'hide') startEngagementClock()
      if (visibleMs === 0 && activeMs === 0) return
      const attributes: Record<string, OtlpAttrValue> = {
        [VISIBLE_MS_ATTR]: visibleMs,
        [ACTIVE_MS_ATTR]: activeMs,
      }
      for (const hooks of lifecycle) hooks.engagement?.(attributes)
      logAnalytics(ENGAGEMENT_EVENT, attributes)
    }

    let hidden = false
    const finish = (reason: 'hide' | 'navigation') => {
      if (reason === 'hide' && hidden) return
      hidden = reason === 'hide'
      if (allowed()) {
        for (const hooks of lifecycle) hooks.flush?.(reason)
      }
      flushPageEngagement(reason)
      flushExceptionSummaries()
      // A background transition is not an interaction. Do not start a
      // new session just to close a page after a long idle period.
      const session = sessionStateAtom()
      if (hidden && session && !expired(session, Date.now()))
        syncIdentity({ inbound: false })
    }

    analyticsAbort = abortVar.createAndRun(() => {
      analyticsAbort = abortVar.require()

      focusAtom.set(readDocumentHasFocus())
      startEngagementClock()

      if (allowed()) attachIdentityStorage()
      const consentAtom = resolvedConsent.atom
      if (consentAtom) {
        let granted = !startedWithoutAnalyticsConsent
        const update = (allowed: boolean) => {
          if (allowed === granted || analyticsDisposed) return
          granted = allowed
          internals?.analyticsChanged(allowed)
          if (!allowed) {
            publishView()
            errorWindows.clear()
            eventWindows.clear()
            resetRamEngagement()
            return
          }
          attachIdentityStorage()
          if (openedPageViews > 0 && consentedPageViews === 0) {
            emitConsentedPageView()
            return
          }
          publishView(pageAtom().id)
          resetRamEngagement()
          if (consentedPageViews === 0)
            syncIdentity({ inbound: documentInbound })
        }
        // A subscriber alone misses a withdrawal followed by a grant in
        // the same transaction. Observe direct writes in the owning store.
        if (isAtom(consentAtom)) {
          const owner = top().root
          const listeners = listenersFor(consentAtom)
          const onWrite = (value: unknown) => {
            if (top().root === owner) update(value === true)
          }
          listeners.add(onWrite)
          stops.push(() => listeners.delete(onWrite))
        }
        stops.push(consentAtom.subscribe(update))
      }

      stops.push(visibilityAtom.subscribe())
      stops.push(
        onEvent(document, 'visibilitychange', () => {
          if (document.visibilityState === 'hidden') {
            finish('hide')
            return
          }
          hidden = false
          syncIdentity({ inbound: false })
          addElapsedEngagement()
          startEngagementClock()
        }),
      )

      stops.push(
        onEvent(window, 'focus', () => {
          addElapsedEngagement()
          syncIdentity({ inbound: false })
          lastInput = Date.now()
          focusAtom.set(true)
          startEngagementClock()
        }),
      )
      stops.push(
        onEvent(window, 'blur', () => {
          addElapsedEngagement()
          focusAtom.set(false)
        }),
      )

      const markEngagementInput = () => {
        touch()
        addElapsedEngagement()
        lastInput = Date.now()
        startEngagementClock()
      }
      for (const type of INPUT_EVENT_TYPES) {
        stops.push(
          onEvent(window, type, markEngagementInput, {
            capture: true,
            passive: true,
          }),
        )
      }

      options.early?.(readConsent, (record) => {
        if (!readConsent()) return
        early = record
        try {
          if (record.name === 'view' || record.name === 'skip')
            pageView(record.attributes)
          else if (options.errors !== false) captureWindowException()
        } finally {
          early = undefined
        }
      })
      if (navigation === 'urlAtom') {
        stops.push(
          urlAtom.subscribe(() => {
            if (consentListenersReady || !openedPageViews) pageView()
          }),
        )
      } else if (navigation !== 'manual') {
        const pop = navigation === 'popstate'
        const target = pop ? window : readNavigationTarget()
        const event = pop ? 'popstate' : 'currententrychange'
        const change = wrap(() => pageView())
        target?.addEventListener(event, change)
        stops.push(() => target?.removeEventListener(event, change))
      }

      if (options.errors !== false) {
        stops.push(onEvent(window, 'error', captureWindowException))
        stops.push(
          onEvent(window, 'unhandledrejection', captureWindowException),
        )
      }

      const hide = wrap(() => finish('hide'))
      if (internals)
        stops.push(
          internals.beforeUnload((manual?: boolean) => {
            if (!manual) hide()
          }),
        )
      stops.push(onEvent(window, 'pagehide', hide, { capture: true }))
      stops.push(
        onEvent(window, 'pageshow', () => {
          hidden = false
          startEngagementClock()
        }),
      )

      if (options.autoPageViews !== false && openedPageViews === 0) pageView()
      consentListenersReady = true

      return abortVar.require()
    })

    return model
  } catch (error) {
    try {
      cleanup()
    } catch {
      /* Preserve the original setup failure. */
    }
    throw error
  }
}

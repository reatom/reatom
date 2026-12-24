import type { requestTimings } from './requestTimings.ts'
import type { BrowserCapture, CaptureSnapshot } from '../browserCapture.ts'
import type { SpanEventInput } from '../buildSpan.ts'
import type { BrowserTelemetry } from '../captureEngine.ts'
import { internalsOf } from '../instanceInternals.ts'

type Span = NonNullable<ReturnType<BrowserCapture['span']>>
type Input = Parameters<BrowserCapture['span']>[0] & {
  snapshot: CaptureSnapshot
}
type End = Parameters<Span['finish']>[0] & { aborted?: boolean }
type Sample = {
  offset: number
  duration: number
  status: number
  aborted: boolean
}

// At capacity, prefer a failed request over an abort, then a slow success.
// Status zero represents a network failure when the application did not abort.
const priority = (s: Sample) =>
  s.aborted ? 1 : !s.status || s.status >= 400 ? 2 : 0

type Initiator = 'fetch' | 'xmlhttprequest'
type Timing = {
  start: number
  until: number
  end?: number
  ambiguousUntil: number
}

// Resource Timing has no request ID. Partition starts across all groups of this
// installation, including groups still waiting for the response body.
function trackTransfers(summary?: ReturnType<typeof requestTimings>) {
  const latest = new Map<string, Timing>()
  return () => {
    const requests = new Map<string, Timing[]>()
    function add(url: URL, initiator: Initiator) {
      const key = initiator + url.href.split('#', 1)[0]
      const start = performance.now()
      const previous = latest.get(key)
      if (previous) previous.until = start
      const timing: Timing = {
        start,
        until: Infinity,
        // Coarse clocks may make two dispatches indistinguishable.
        ambiguousUntil:
          previous?.start === start
            ? Infinity
            : previous && (previous.end ?? Infinity) >= start
              ? start
              : -Infinity,
      }
      latest.set(key, timing)
      const list = requests.get(key) ?? []
      list.push(timing)
      requests.set(key, list)
      return timing
    }
    function collect(read: boolean, durations: number[]) {
      const entries: PerformanceResourceTiming[] = []
      let matched = 0,
        bytes = 0
      try {
        if (read) {
          const candidates = new Map<
            Timing,
            PerformanceResourceTiming | undefined
          >()
          for (const entry of performance.getEntriesByType(
            'resource',
          ) as PerformanceResourceTiming[]) {
            if (
              entry.initiatorType !== 'fetch' &&
              entry.initiatorType !== 'xmlhttprequest'
            )
              continue
            const list = requests.get(entry.initiatorType + entry.name)
            if (!list) continue
            const time = entry.startTime
            const request = list.findLast((item) => item.start <= time)
            if (
              !request ||
              request.end === undefined ||
              time > request.end ||
              time >= request.until ||
              time <= request.ambiguousUntil
            )
              continue
            // A hidden cross-origin transfer also reads as zero. Only accept
            // zero when the browser exposes evidence of a cached response.
            const size = entry.transferSize
            candidates.set(
              request,
              !candidates.has(request) &&
                Number.isFinite(size) &&
                (size > 0 || (size === 0 && entry.decodedBodySize > 0))
                ? entry
                : undefined,
            )
          }
          for (const entry of candidates.values()) {
            if (!entry) continue
            if (summary) entries.push(entry)
            matched++
            bytes += entry.transferSize
          }
        }
      } catch {
        // Resource Timing may be restricted or unavailable.
      } finally {
        for (const [key, list] of requests)
          if (latest.get(key) === list.at(-1)) latest.delete(key)
        requests.clear()
      }
      return {
        ...(read && summary?.(entries, durations)),
        'http.response.transfer_size.count': matched,
        ...(matched && { 'http.response.transfer_size': bytes }),
      }
    }
    return { add, collect }
  }
}

/**
 * Share a CLIENT span (including its propagated ID) across overlapping requests
 * to the same sanitized route. Each installation owns its own groups. After
 * timeoutMs (default 30s), unfinished requests count as pending and their
 * eventual completions are ignored. All durations are in milliseconds.
 *
 * `transferSize` gives multi-request groups up to 250ms after completion for
 * Resource Timing to arrive. http.response.transfer_size is the byte sum for
 * http.response.transfer_size.count matches only, omitted without matches. Slow
 * bodies, buffer eviction, timing restrictions and ambiguous starts can reduce
 * coverage. Uninstrumented requests to the same URL can interfere.
 *
 * Enable 'anomalies' to replace the errors/slowest samples with span events for
 * failures, aborts and requests lasting at least slowMs (default 1000). 'all'
 * considers every completed request. Both modes retain up to maxEvents per
 * group (default 8, capped at 32 for the 16 KiB record budget). Errors take
 * precedence, followed by aborts, then the longest successes. The OTLP
 * droppedEventsCount includes only eligible samples displaced by this limit.
 * Event timestamps are request starts. Pending requests remain summary-only.
 * Return false from filter(sanitizedUrl, method) to use individual spans.
 */
export const aggregateRequests =
  ({
    timeoutMs = 30_000,
    timings: summary,
    transferSize = false,
    events = false,
    maxEvents = 8,
    slowMs = 1000,
    filter,
  }: {
    timeoutMs?: number
    timings?: ReturnType<typeof requestTimings>
    transferSize?: boolean
    events?: 'anomalies' | 'all' | false
    maxEvents?: number
    slowMs?: number
    filter?: (url: URL, method: string) => boolean
  } = {}) =>
  (otel: BrowserTelemetry, capture: BrowserCapture) => {
    const limit = Math.max(0, Math.min(32, Math.floor(maxEvents) || 0))
    const groups = new Map<string, ReturnType<typeof create>>()
    const transfers =
      (summary || transferSize) &&
      typeof globalThis.performance?.getEntriesByType === 'function'
        ? trackTransfers(summary)
        : undefined
    const waiting = new Set<ReturnType<typeof create>>()
    function create(key: string, span: Span, start: number) {
      let count = 0,
        pending = 0,
        peak = 0,
        errors = 0,
        aborted = 0
      const durations: number[] = []
      const failures: Sample[] = [],
        samples: Sample[] = []
      let droppedEventsCount = 0
      const timings = transfers?.()
      let grace: ReturnType<typeof setTimeout> | undefined
      let completed: End | undefined
      const timer = setTimeout(() => close(), timeoutMs)
      function close(last?: End, cancel = false) {
        if (!waiting.delete(group)) {
          if (groups.get(key) !== group) return
          groups.delete(key)
        }
        clearTimeout(timer)
        clearTimeout(grace)
        last ??= completed
        const sizes = timings?.collect(
          !cancel && !span.finished && count > 1,
          durations,
        )
        if (cancel) return span.cancel()
        if (span.finished) return
        if (count === 1 && last) return span.finish(last)
        const endTimeMs = last?.endTimeMs ?? Date.now()
        durations.sort((a, b) => a - b)
        const percentile = (p: number) =>
          durations[Math.ceil(durations.length * p) - 1]!
        span.finish({
          endTimeMs,
          error: errors > 0,
          ...(events && {
            events: samples
              .sort((a, b) => a.offset - b.offset)
              .map((sample): SpanEventInput => ({
                name: 'http.request',
                timeMs: start + sample.offset,
                attributes: {
                  'http.request.duration': sample.duration,
                  'http.response.status_code': sample.status,
                  'http.request.aborted': sample.aborted,
                },
              })),
            droppedEventsCount,
          }),
          attributes: {
            ...((summary || transferSize) &&
              (sizes ?? { 'http.response.transfer_size.count': 0 })),
            'http.request.count': count,
            'http.request.success': durations.length - errors - aborted,
            'http.request.error': errors,
            'http.request.aborted': aborted,
            'http.request.pending': pending,
            'http.request.duration': endTimeMs - start,
            'http.request.max_concurrency': peak,
            ...(durations.length && {
              'http.request.duration.min': durations[0]!,
              'http.request.duration.max': durations.at(-1)!,
              'http.request.duration.p50': percentile(0.5),
              'http.request.duration.p95': percentile(0.95),
            }),
            ...(!events && {
              'http.request.errors': failures,
              'http.request.slowest': samples,
            }),
          },
        })
      }
      const group = {
        span,
        close,
        get full() {
          return count >= 1024
        },
        join(url?: URL, initiator?: Initiator) {
          count++
          peak = Math.max(peak, ++pending)
          if (url && initiator) return timings?.add(url, initiator)
          return undefined
        },
        finish(time: number, end: End) {
          const duration = end.endTimeMs - time
          const sample = {
            offset: time - start,
            duration,
            status: Number(end.attributes?.['http.response.status_code'] ?? 0),
            aborted: !!end.aborted,
          }
          durations.push(duration)
          if (end.aborted) aborted++
          else if (end.error) {
            errors++
            if (!events && failures.length < 3) failures.push(sample)
          }
          if (!events) {
            samples.push(sample)
            samples.sort((a, b) => b.duration - a.duration)
            if (samples.length > 3) samples.pop()
          } else if (
            events === 'all' ||
            end.error ||
            end.aborted ||
            duration >= slowMs
          ) {
            samples.push(sample)
            if (samples.length > limit) {
              samples.sort(
                (a, b) => priority(b) - priority(a) || b.duration - a.duration,
              )
              samples.pop()
              droppedEventsCount++
            }
          }
          if (--pending) return
          if (!timings || count === 1) return close(end)
          groups.delete(key)
          completed = end
          if (waiting.size >= 64) waiting.values().next().value!.close()
          waiting.add(group)
          grace = setTimeout(() => close(), 250)
        },
      }
      return group
    }
    // A stalled native request must not retain a closed group's samples or snapshot.
    function handle(
      key: string,
      traceparent: string,
      time: number,
      timing?: Timing,
    ) {
      const finish = (end: End) => {
        const group = groups.get(key)
        if (group?.span.traceparent === traceparent) {
          if (timing) timing.end = performance.now()
          group.finish(time, end)
        }
      }
      return {
        traceparent,
        finish,
        cancel: () =>
          finish({ endTimeMs: Date.now(), aborted: true, error: true }),
      }
    }
    const detach = internalsOf(otel)?.beforeUnload((_, checkpoint) => {
      if (checkpoint) return
      for (const group of [...groups.values(), ...waiting]) group.close()
    })
    return {
      filter,
      start(
        input: Input,
        origin: string,
        path: string,
        url?: URL,
        initiator?: Initiator,
      ) {
        const { traceId, spanId } = input.snapshot.context
        const key = JSON.stringify([
          traceId,
          spanId,
          origin,
          input.name,
          path,
          input.attributes?.['action.id'],
          input.snapshot.attributes['session.id'],
          input.attributes?.['view.id'] ?? input.snapshot.attributes['view.id'],
          input.attributes?.['interaction.id'] ??
            input.snapshot.attributes['interaction.id'],
        ])
        let group = groups.get(key)
        if (group?.full || group?.span.finished) {
          group.close()
          group = undefined
        }
        if (!group) {
          if (groups.size >= 64) groups.values().next().value!.close()
          const span = capture.span(input)
          if (!span) return
          group = create(key, span, input.startTimeMs)
          groups.set(key, group)
        }
        const timing = group.join(url, initiator)
        return handle(key, group.span.traceparent, input.startTimeMs, timing)
      },
      dispose() {
        detach?.()
        for (const group of [...groups.values(), ...waiting])
          group.close(undefined, true)
      },
    }
  }

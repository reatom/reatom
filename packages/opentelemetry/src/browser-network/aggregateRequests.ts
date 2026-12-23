import type { BrowserCapture, CaptureSnapshot } from '../browserCapture.ts'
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

type Initiator = 'fetch' | 'xmlhttprequest'
type Timing = {
  start: number
  until: number
  end?: number
  ambiguousUntil: number
}

// Resource Timing has no request ID. Partition starts across all groups of this
// installation, including groups still waiting for the response body.
function trackTransfers() {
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
    function collect(read: boolean) {
      let matched = 0,
        bytes = 0
      try {
        if (read) {
          const candidates = new Map<Timing, number | undefined>()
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
                ? size
                : undefined,
            )
          }
          for (const size of candidates.values()) {
            if (size === undefined) continue
            matched++
            bytes += size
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
 */
export const aggregateRequests =
  ({
    timeoutMs = 30_000,
    transferSize = false,
  }: { timeoutMs?: number; transferSize?: boolean } = {}) =>
  (otel: BrowserTelemetry, capture: BrowserCapture) => {
    const groups = new Map<string, ReturnType<typeof create>>()
    const transfers =
      transferSize &&
      typeof globalThis.performance?.getEntriesByType === 'function'
        ? trackTransfers()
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
        slowest: Sample[] = []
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
        const sizes = timings?.collect(!cancel && !span.finished && count > 1)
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
          attributes: {
            ...(transferSize &&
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
            'http.request.errors': failures,
            'http.request.slowest': slowest,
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
            if (failures.length < 3) failures.push(sample)
          }
          slowest.push(sample)
          slowest.sort((a, b) => b.duration - a.duration)
          if (slowest.length > 3) slowest.pop()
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
    const detach = internalsOf(otel)?.beforeUnload(() => {
      for (const group of [...groups.values(), ...waiting]) group.close()
    })
    return {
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

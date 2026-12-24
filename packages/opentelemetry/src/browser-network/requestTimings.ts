import type { OtlpAttrValue } from '../toOtlpValue.ts'

// Fixed millisecond buckets can be added across groups. The final bucket is +Inf.
const bounds = [50, 100, 250, 500, 1000, 2000, 5000]
const counts = (times: number[]) => {
  const bins: number[] = Array(bounds.length + 1).fill(0)
  for (const ms of times) {
    let i = 0
    while (i < bounds.length && ms > bounds[i]!) i++
    bins[i]!++
  }
  return bins
}

/**
 * Optional Resource Timing summaries for aggregateRequests. No raw entry leaves
 * the browser.
 */
export const requestTimings =
  () =>
  (
    entries: PerformanceResourceTiming[],
    durations: number[],
  ): Record<string, OtlpAttrValue> => {
    const data: Record<string, OtlpAttrValue> = {
      'http.request.duration.bounds': [...bounds],
      'http.request.duration.buckets': counts(durations),
    }
    const timed = entries.filter(
      (e) =>
        e.requestStart > 0 &&
        e.responseStart >= e.requestStart &&
        e.responseEnd >= e.responseStart,
    )
    data['network.timing.count'] = timed.length
    if (!timed.length) return data
    const ttfb = timed
      .map((e) => e.responseStart - e.requestStart)
      .sort((a, b) => a - b)
    data['network.ttfb.buckets'] = counts(ttfb)
    data['network.ttfb.p50'] = ttfb[Math.ceil(ttfb.length / 2) - 1]!
    data['network.ttfb.p95'] = ttfb[Math.ceil(ttfb.length * 0.95) - 1]!
    // These are sums across requests, not wall time. TLS is part of connect.
    const sum = (fn: (e: PerformanceResourceTiming) => number) =>
      Math.round(
        timed.reduce((total, e) => total + Math.max(0, fn(e) || 0), 0) * 100,
      ) / 100
    data['network.dns.sum'] = sum(
      (e) => e.domainLookupEnd - e.domainLookupStart,
    )
    data['network.connect.sum'] = sum((e) => e.connectEnd - e.connectStart)
    data['network.tls.sum'] = sum((e) =>
      e.secureConnectionStart ? e.connectEnd - e.secureConnectionStart : 0,
    )
    data['network.before_request.sum'] = sum(
      (e) => e.requestStart - e.startTime,
    )
    data['network.download.sum'] = sum((e) => e.responseEnd - e.responseStart)
    data['http.response.encoded_body_size'] = sum((e) => e.encodedBodySize)
    data['http.response.decoded_body_size'] = sum((e) => e.decodedBodySize)
    data['network.cache_hits'] = sum((e) =>
      Number(e.transferSize === 0 && e.decodedBodySize > 0),
    )
    const protocols = new Set(timed.map((e) => e.nextHopProtocol))
    data['network.protocol'] =
      protocols.size > 1 ? 'mixed' : timed[0]!.nextHopProtocol || 'unknown'
    return data
  }

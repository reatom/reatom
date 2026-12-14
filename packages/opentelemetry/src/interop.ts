import type { BrowserTelemetry, TraceContext } from './captureEngine.ts'
import { internalsOf } from './instanceInternals.ts'
import { observe } from './observation.ts'
import { normalizeParent } from './traceContext.ts'
import { formatTraceparent } from './traceparent.ts'

type ExternalSpanContext = TraceContext & {
  traceFlags: number
  isRemote?: boolean
}

/** Run in the scope of an existing OpenTelemetry span without requiring an SDK. */
export const runWithSpanContext = <Result>(
  otel: BrowserTelemetry,
  context: ExternalSpanContext | undefined,
  fn: () => Result,
): Result => {
  if (!context) return fn()
  const parent = observe(() => {
    const pair = normalizeParent(context)
    const { traceFlags, isRemote } = context
    if (
      !pair ||
      !Number.isInteger(traceFlags) ||
      traceFlags < 0 ||
      traceFlags > 255 ||
      (isRemote !== undefined && typeof isRemote !== 'boolean')
    )
      return
    const sampled = (traceFlags & 1) === 1
    if (isRemote) return otel.parseTraceparent(formatTraceparent(pair, sampled))
    internalsOf(otel)?.registerLocalTrace(pair.traceId, sampled)
    return pair
  })
  return parent ? otel.traceVar.run(parent, fn) : fn()
}

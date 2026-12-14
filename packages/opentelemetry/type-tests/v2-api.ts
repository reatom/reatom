/** Required construction fields and trace-context narrowing remain stable. */
import { reatomOpentelemetry, runWithSpanContext } from '../src/index.ts'

export function v2Construction() {
  return reatomOpentelemetry({
    name: 'shop',
    serviceName: 'shop-web',
  })
}

export function localCaptureWithoutEndpoint() {
  reatomOpentelemetry({ name: 'shop', serviceName: 'shop-web' })
}

export function missingNameKey() {
  // @ts-expect-error missing name key
  reatomOpentelemetry({
    serviceName: 'shop-web',
  })
}

export function misspelledSpanKind() {
  const otel = reatomOpentelemetry({
    name: 'shop',
    serviceName: 'shop-web',
  })
  // @ts-expect-error kind does not include the misspelling 'clinet'
  otel.withOTel({ kind: 'clinet' })
}

export function unguardedTraceparent(header: string | null) {
  const otel = v2Construction()
  // @ts-expect-error parseTraceparent result needs a guard before traceVar.set
  otel.traceVar.set(otel.parseTraceparent(header))
}

export function guardedTraceparent(header: string | null) {
  const otel = v2Construction()
  const remote = otel.parseTraceparent(header)
  if (remote) otel.traceVar.set(remote)
}

export function externalTracing(
  parent:
    | {
        traceId: string
        spanId: string
        traceFlags: number
        isRemote?: boolean
      }
    | undefined,
) {
  const otel = reatomOpentelemetry({
    name: 'widget',
    serviceName: 'shop-web',
    instrumentation: 'root',
    onDuplicate: 'throw',
  })
  const result: Promise<number> = runWithSpanContext(
    otel,
    parent,
    async () => 42,
  )
  // @ts-expect-error A trace ID alone cannot identify a parent span.
  runWithSpanContext(otel, { traceId: 'abc' }, () => 42)
  return result
}

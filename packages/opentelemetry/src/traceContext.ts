import { hexFromBytes } from './hexFromBytes.ts'

type Brand<T, B extends string> = T & { readonly __brand: B }

export type SpanId = Brand<string, 'SpanId'>
export type TraceId = Brand<string, 'TraceId'>

export type SpanContext = Readonly<{ traceId: TraceId; spanId: SpanId }>

const newTraceId = (): TraceId =>
  hexFromBytes(crypto.getRandomValues(new Uint8Array(16))) as TraceId

const newSpanId = (): SpanId =>
  hexFromBytes(crypto.getRandomValues(new Uint8Array(8))) as SpanId

export const createChildContext = (
  parent?: { traceId: string; spanId: string } | SpanContext,
): SpanContext =>
  Object.freeze({
    traceId: parent ? (parent.traceId as TraceId) : newTraceId(),
    spanId: newSpanId(),
  })

/** Read external IDs once, before recording or crossing an async boundary. */
export const normalizeParent = ({
  traceId,
  spanId,
}: {
  traceId: string
  spanId: string
}): SpanContext | undefined => {
  if (
    typeof traceId !== 'string' ||
    typeof spanId !== 'string' ||
    !/^[a-f0-9]{32}$/i.test(traceId) ||
    !/^[a-f0-9]{16}$/i.test(spanId) ||
    /^0+$/.test(traceId) ||
    /^0+$/.test(spanId)
  )
    return
  return Object.freeze({
    traceId: traceId.toLowerCase() as TraceId,
    spanId: spanId.toLowerCase() as SpanId,
  })
}

import { mintTracePart } from './ids.ts'

type Brand<T, B extends string> = T & { readonly __brand: B }

export type SpanId = Brand<string, 'SpanId'>
export type TraceId = Brand<string, 'TraceId'>

export type SpanContext = Readonly<{ traceId: TraceId; spanId: SpanId }>

export const createChildContext = (
  parent?: { traceId: string; spanId: string } | SpanContext,
): SpanContext =>
  Object.freeze({
    traceId: (parent ? parent.traceId : mintTracePart(16)) as TraceId,
    spanId: mintTracePart(8) as SpanId,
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

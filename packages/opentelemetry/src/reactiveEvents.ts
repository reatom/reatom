import type { Ext } from '@reatom/core'
import type { BrowserTelemetry, TraceContext } from './captureEngine.ts'
import type { SpanEventInput } from './buildSpan.ts'

type Buffer = { events: SpanEventInput[]; droppedEventsCount: number }
export const actionEvents = new WeakMap<
  object,
  {
    start(ctx: TraceContext): { buffer: Buffer; close(): void }
    update(ctx: TraceContext, kind: string, name: string): void
  }
>()

/**
 * Mirror causal updates into open action spans. Values never enter event
 * attributes. Use spanEvent with static names for domain milestones, e.g.
 * validation.success. Logs stay independent so Loki analytics and consent do
 * not depend on sampling.
 */
export const withReactiveSpanEvents =
  ({ maxEvents = 16 }: { maxEvents?: number } = {}): Ext<
    BrowserTelemetry,
    { spanEvent(name: string): boolean }
  > =>
  (otel) => {
    const limit = Math.min(32, Math.max(0, Math.floor(maxEvents) || 0))
    const active = new Map<string, Buffer>()
    const key = (ctx: TraceContext) => ctx.traceId + ctx.spanId
    const add = (
      ctx: TraceContext | undefined,
      name: string,
      model?: string,
    ) => {
      const buffer = ctx && active.get(key(ctx))
      if (!buffer) return false
      if (
        buffer.events.length >= limit ||
        !name ||
        name.length > 128 ||
        (model && model.length > 128)
      ) {
        buffer.droppedEventsCount++
        return false
      }
      buffer.events.push({
        name,
        timeMs: Date.now(),
        ...(model && { attributes: { 'reatom.name': model } }),
      })
      return true
    }
    actionEvents.set(otel.traceVar, {
      start(ctx) {
        const id = key(ctx)
        const buffer: Buffer = { events: [], droppedEventsCount: 0 }
        active.set(id, buffer)
        return {
          buffer,
          close() {
            active.delete(id)
          },
        }
      },
      update(ctx, kind, name) {
        add(ctx, 'reatom.' + kind + '.update', name)
      },
    })
    return {
      spanEvent(name) {
        return add(otel.traceVar.get(), name)
      },
    }
  }

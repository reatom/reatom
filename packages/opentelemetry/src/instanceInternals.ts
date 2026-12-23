import type { BrowserTelemetry, TraceContext } from './captureEngine.ts'
import type { OtlpAttrValue } from './toOtlpValue.ts'
export type InstanceInternals = {
  analyticsChanged(granted: boolean): void
  beforeUnload(callback: (manual?: boolean) => void): () => void
  analyticsLogs(
    name: string,
    attributes: Record<string, OtlpAttrValue>,
    timeMs?: number,
  ): void
  registerLocalTrace(traceId: string, sampled: boolean): void
  recordedExceptions: WeakSet<object>
  rateLimitDrops: { count: number }
  invalidateStats(): void
  currentTrace(): TraceContext | undefined
  runInTrace<Result>(
    context: TraceContext | undefined,
    callback: () => Result,
  ): Result
}
export const internalsByInstance = new WeakMap<
  BrowserTelemetry,
  InstanceInternals
>()
export const internalsOf = (instance: BrowserTelemetry) =>
  internalsByInstance.get(instance)

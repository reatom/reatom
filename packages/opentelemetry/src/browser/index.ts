import type {
  BrowserTelemetry,
  OtelOptions,
  ReatomOpentelemetryInput,
} from '../captureEngine.ts'
import { createCaptureEngine } from '../captureEngine.ts'

export type BrowserTelemetryOptions = Omit<
  OtelOptions,
  | 'filter'
  | 'roots'
  | 'route'
  | 'warnContextLoss'
  | 'maxSpansPerTrace'
  | 'maxTraceMs'
>
export type BrowserTelemetryInput = Omit<
  ReatomOpentelemetryInput,
  | 'filter'
  | 'roots'
  | 'route'
  | 'warnContextLoss'
  | 'maxSpansPerTrace'
  | 'maxTraceMs'
  | 'extend'
  | 'skipGlobalExtension'
  | 'instrumentation'
>
export type { CaptureSnapshot } from '../browserCapture.ts'
export type { SpanKind } from '../buildSpan.ts'
export type {
  BrowserTelemetry,
  ManualSpan,
  StartSpanOptions,
  TraceContext,
} from '../captureEngine.ts'
export type { LocalValues, LocalValuesMode } from '../localValues.ts'
export type {
  CapturedLog,
  CapturedRecord,
  CapturedSpan,
  CaptureStats,
} from '../records.ts'
export type { OtlpAttrValue } from '../toOtlpValue.ts'

/**
 * Local capture and explicit spans, with opt-in browser collectors and
 * transport.
 */
export const reatomOpentelemetry = (
  input: BrowserTelemetryInput,
): BrowserTelemetry => createCaptureEngine(input)

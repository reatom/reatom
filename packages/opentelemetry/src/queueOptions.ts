export interface QueuePriority<T> {
  /**
   * Higher finite scores win at capacity and during unload. Ties keep FIFO
   * admission.
   */
  priority?: (record: T) => number
}

export interface QueueOptions {
  /** Delay between automatic batch flushes, milliseconds. */
  batchInterval: number
  /** Maximum records per export batch. Positive safe integer. */
  maxBatchSize: number
  /**
   * Maximum queued and in-flight records combined. Normally active reservations
   * also count against this limit. With priority, up to maxQueueSize active
   * reservations can compete for queued slots until their outcome is known.
   */
  maxQueueSize: number
  /** Separate time budgets for each batch and each flush caller. */
  exportTimeoutMs: number
}

// Native (setInterval/setTimeout) delay upper bound.
const MAX_TIMER_MS = 2147483647

const DEFAULTS: Readonly<QueueOptions> = {
  batchInterval: 3000,
  maxBatchSize: 100,
  maxQueueSize: 1000,
  exportTimeoutMs: 30000,
}

/** Positive safe integer: 1, 2, 3… — no zero, negatives, fractions, NaN/±∞. */
const isPositiveSafeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0

/** Positive finite duration within the native timer range; fractions allowed. */
const isValidDurationMs = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value > 0 &&
  value <= MAX_TIMER_MS

const resolveOption = (
  supplied: unknown,
  name: keyof QueueOptions,
  valid: (value: unknown) => value is number,
): number => {
  if (supplied === undefined) return DEFAULTS[name]
  if (!valid(supplied)) {
    throw new RangeError(`Invalid queue option ${name}: ${String(supplied)}`)
  }
  return supplied
}

/**
 * Validates caller-supplied queue options against their defaults. Explicit
 * `null` and wrong runtime types are rejected (untyped callers), not silently
 * defaulted; only `undefined` falls back to the default.
 */
export const resolveQueueOptions = (
  input: Partial<QueueOptions> = {},
): QueueOptions => ({
  batchInterval: resolveOption(
    input.batchInterval,
    'batchInterval',
    isValidDurationMs,
  ),
  maxBatchSize: resolveOption(
    input.maxBatchSize,
    'maxBatchSize',
    isPositiveSafeInteger,
  ),
  maxQueueSize: resolveOption(
    input.maxQueueSize,
    'maxQueueSize',
    isPositiveSafeInteger,
  ),
  exportTimeoutMs: resolveOption(
    input.exportTimeoutMs,
    'exportTimeoutMs',
    isValidDurationMs,
  ),
})

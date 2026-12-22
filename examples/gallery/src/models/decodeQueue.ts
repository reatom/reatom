type Lease = {
  start(): void
  release(): void
}

export type DecodeJob<P> = {
  readonly priority: P
  readonly cost: number
  cancel(reason: unknown): void
  grant(): void
}

function abortError(reason: unknown) {
  if (reason instanceof Error) return reason
  return new DOMException(String(reason), 'AbortError')
}

// All lanes share the handoff from a cancellable wait to a native decode.
// Once started, native work holds its slot until the caller's finally block.
export function createDecodeQueue<P = void>(
  name: string,
  limit: number,
  next: (
    takeFirst: () => DecodeJob<P> | undefined,
    waiting: ReadonlySet<DecodeJob<P>>,
    used: number,
  ) => DecodeJob<P> | undefined = (takeFirst) => takeFirst(),
) {
  const waiting = new Set<DecodeJob<P>>()
  let active = 0
  let used = 0

  // Keep the live iterator while draining. Restarting at each grant revisits
  // all deleted slots in a long queue of background metadata reads.
  let fifo: SetIterator<DecodeJob<P>> | undefined
  const takeFirst = () => (fifo ??= waiting.values()).next().value

  function drain() {
    while (active < limit && waiting.size) {
      const job = next(takeFirst, waiting, used)
      if (!job) break
      job.grant()
    }
  }

  // The pending job doubles as its AbortSignal listener. Allocate the two
  // lease callbacks only for jobs that actually reach a decoder.
  class Job implements DecodeJob<P> {
    released = false

    constructor(
      readonly signal: AbortSignal,
      readonly priority: P,
      readonly cost: number,
      readonly candidates: Set<DecodeJob<P>> | undefined,
      readonly resolve: (lease: Lease) => void,
      readonly reject: (error: Error) => void,
    ) {}

    handleEvent() {
      if (waiting.has(this)) this.cancel(this.signal.reason)
      else this.release()
    }

    remove() {
      this.candidates?.delete(this)
      const pending = waiting.delete(this)
      if (!waiting.size) fifo = undefined
      return pending
    }

    cancel(reason: unknown) {
      if (!this.remove()) return
      this.detach()
      this.reject(abortError(reason))
    }

    grant() {
      if (!this.remove()) return
      active++
      used += this.cost
      this.resolve({
        start: () => this.detach(),
        release: () => this.release(),
      })
    }

    detach() {
      this.signal.removeEventListener('abort', this)
    }

    release() {
      if (this.released) return
      this.released = true
      this.detach()
      active--
      used = active ? Math.max(0, used - this.cost) : 0
      drain()
    }
  }

  function acquire(
    signal: AbortSignal,
    priority: P,
    cost = 0,
    candidates?: Set<DecodeJob<P>>,
  ): Promise<Lease> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(abortError(signal.reason))
      const job = new Job(signal, priority, cost, candidates, resolve, reject)
      signal.addEventListener('abort', job, { once: true })
      waiting.add(job)
      candidates?.add(job)
      drain()
    })
  }

  function shutdown() {
    for (const job of waiting) job.cancel(`${name} queue shut down`)
  }

  return { acquire, shutdown, waiting }
}

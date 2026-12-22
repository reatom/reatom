import type {
  RawPreviewScanRange,
  RawPreviewScanRequest,
  RawPreviewScanResponse,
} from './rawPreviewScan.types'
import RawPreviewScanWorker from './rawPreviewScan.worker?worker'

type RawPreviewScanJob = {
  worker?: Worker
  id: number
  cleanup: () => void
  buffer: ArrayBuffer
  resolve: (ranges: RawPreviewScanRange[]) => void
  reject: (error: Error) => void
}

const MAX_RAW_PREVIEW_SCAN_WORKERS = Math.max(
  1,
  Math.min(2, (globalThis.navigator?.hardwareConcurrency ?? 4) - 2),
)

const pendingJobs = new Set<RawPreviewScanJob>()
let queue: SetIterator<RawPreviewScanJob> | undefined
const idleWorkers: Worker[] = []
const activeJobsByWorker = new Map<Worker, RawPreviewScanJob>()

let workerCount = 0
let nextRequestId = 1

export function canScanRawPreviewInWorker(): boolean {
  return typeof globalThis.Worker === 'function'
}

export function scanRawPreviewRangesInWorker(
  buffer: ArrayBuffer,
  signal?: AbortSignal,
): Promise<RawPreviewScanRange[]> {
  if (signal?.aborted)
    return Promise.reject(
      signal.reason ??
        new DOMException('Raw preview scan aborted', 'AbortError'),
    )
  if (!canScanRawPreviewInWorker()) {
    return Promise.reject(new Error('Raw preview workers are not available'))
  }

  return new Promise((resolve, reject) => {
    const job: RawPreviewScanJob = {
      id: nextRequestId++,
      buffer,
      resolve,
      reject,
      cleanup: () => signal?.removeEventListener('abort', abort),
    }
    const abort = () => {
      const { worker } = job
      if (worker && activeJobsByWorker.get(worker) === job) {
        activeJobsByWorker.delete(worker)
        terminateRawPreviewScanWorker(worker)
      } else if (!pendingJobs.delete(job)) return
      if (!pendingJobs.size) queue = undefined
      job.cleanup()
      reject(
        signal?.reason ??
          new DOMException('Raw preview scan aborted', 'AbortError'),
      )
      scheduleRawPreviewScanJobs()
    }
    signal?.addEventListener('abort', abort, { once: true })
    pendingJobs.add(job)
    scheduleRawPreviewScanJobs()
  })
}

function scheduleRawPreviewScanJobs(): void {
  while (pendingJobs.size) {
    const worker = takeRawPreviewScanWorker()
    if (!worker) return

    const job = (queue ??= pendingJobs.values()).next().value!
    pendingJobs.delete(job)
    if (!pendingJobs.size) queue = undefined
    job.worker = worker
    const request: RawPreviewScanRequest = { id: job.id, buffer: job.buffer }
    activeJobsByWorker.set(worker, job)

    try {
      worker.postMessage(request, [job.buffer])
    } catch (error) {
      activeJobsByWorker.delete(worker)
      terminateRawPreviewScanWorker(worker)
      job.cleanup()
      job.reject(error instanceof Error ? error : new Error(String(error)))
      scheduleRawPreviewScanJobs()
    }
  }
}

function takeRawPreviewScanWorker(): Worker | null {
  const worker = idleWorkers.pop()
  if (worker) return worker

  if (workerCount >= MAX_RAW_PREVIEW_SCAN_WORKERS) return null

  return createRawPreviewScanWorker()
}

function createRawPreviewScanWorker(): Worker {
  const worker = new RawPreviewScanWorker()
  workerCount++

  worker.addEventListener(
    'message',
    (event: MessageEvent<RawPreviewScanResponse>) => {
      handleRawPreviewScanMessage(worker, event.data)
    },
  )
  worker.addEventListener('error', (event) => {
    handleRawPreviewScanError(worker, event)
  })

  return worker
}

function handleRawPreviewScanMessage(
  worker: Worker,
  response: RawPreviewScanResponse,
): void {
  const job = activeJobsByWorker.get(worker)
  if (!job || job.id !== response.id) return

  activeJobsByWorker.delete(worker)
  idleWorkers.push(worker)
  job.cleanup()

  if ('error' in response) {
    job.reject(new Error(response.error))
  } else {
    job.resolve(response.ranges)
  }

  scheduleRawPreviewScanJobs()
}

function handleRawPreviewScanError(worker: Worker, event: ErrorEvent): void {
  const job = activeJobsByWorker.get(worker)
  if (!job && !idleWorkers.includes(worker)) return
  activeJobsByWorker.delete(worker)
  terminateRawPreviewScanWorker(worker)

  if (job) {
    job.cleanup()
    job.reject(new Error(event.message || 'Raw preview worker failed'))
  }

  scheduleRawPreviewScanJobs()
}

function terminateRawPreviewScanWorker(worker: Worker): void {
  const idleIndex = idleWorkers.indexOf(worker)
  if (idleIndex >= 0) idleWorkers.splice(idleIndex, 1)

  worker.terminate()
  workerCount--
}

const shutdownError = new Error('Raw preview scan pool shut down')

export function shutdownRawPreviewScanPool(): void {
  for (const job of pendingJobs) {
    job.cleanup()
    job.reject(shutdownError)
  }
  pendingJobs.clear()
  queue = undefined

  for (const worker of [...idleWorkers]) {
    terminateRawPreviewScanWorker(worker)
  }

  for (const [worker, job] of activeJobsByWorker) {
    job.cleanup()
    job.reject(shutdownError)
    terminateRawPreviewScanWorker(worker)
  }

  activeJobsByWorker.clear()
}

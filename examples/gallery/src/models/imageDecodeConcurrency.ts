import { createDecodeQueue } from './decodeQueue'

// Chrome can reject concurrent full-size img.decode() calls with EncodingError
// when the frames do not fit its cache. A 50 MP photo takes about 200 MB.
const originals = createDecodeQueue('Image decode', 1)

export const acquireImageDecodeSlot = (signal: AbortSignal) =>
  originals.acquire(signal)
export const shutdownImageDecodeQueue = originals.shutdown

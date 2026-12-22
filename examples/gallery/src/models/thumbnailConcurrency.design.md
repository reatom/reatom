# Decoder admission

The three queues share [one lease implementation](./decodeQueue.ts). Each pending
job is its own abort listener and its own key in an insertion-ordered Set.
Cancelling a queued request removes the job immediately. A grant reserves
capacity before the caller resumes, so aborting before `start()` returns it.
Once the caller starts native work, only `release()` can return that capacity.
Shutdown cancels waiters and leaves running decodes alone.

The browser's decoder limits apply across gallery contexts. Each caller passes
its Reatom abort signal into the shared queue. Closing one gallery cancels its
own work and leaves the other gallery's leases intact.

- [Thumbnails](./thumbnailConcurrency.ts) sample priority at admission. A bound
  reader keeps the image's Reatom context when native completion releases a
  slot. Fixed background metadata reads skip the foreground candidates Set.
  The FIFO iterator advances across grants so each metadata read can take the
  next slot without revisiting the deleted prefix.
- [Originals](./imageDecodeConcurrency.ts) decode one at a time in FIFO order.
- [Sized bitmaps](./bitmapDecodeLane.ts) admit up to two jobs totalling 32 MP.
  One pass chooses the oldest fitting request at the highest priority. New
  current-image demand cancels queued zoom upgrades and preloads.

The [thumbnail](./thumbnailConcurrency.test.ts),
[original](./imageDecodeConcurrency.test.ts) and
[bitmap](./bitmapDecodeLane.test.ts) tests cover ordering, cancellation, and
capacity. The [image tests](../reatomImage.test.ts) cover priority promotion
after an external timer releases a lease, deferred file IO, and late artifact
disposal.

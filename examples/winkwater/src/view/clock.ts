/**
 * True in exactly one frame: when a clock goes over a time. The small shift
 * keeps the comparison away from round numbers. There, `time - dt` can be a
 * tiny bit larger than the time of the last frame, and the moment is lost.
 */
export const passes = (time: number, dt: number, at: number) =>
  time > at + 1e-6 && time - dt <= at + 1e-6

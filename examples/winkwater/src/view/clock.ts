/**
 * True in exactly one frame: when a clock goes over a time. The small shift
 * keeps the comparison away from round numbers. There, `time - dt` can be a
 * tiny bit larger than the time of the last frame, and the moment is lost.
 */
export const passes = (time: number, dt: number, at: number) =>
  time > at + 1e-6 && time - dt <= at + 1e-6

/**
 * A spring without a bounce: a soft start and a soft end. This is the exact
 * solution, so the length of a frame does not matter. `pace` is how fast it
 * is.
 */
export const spring = (
  [at, speed]: readonly [number, number],
  to: number,
  pace: number,
  dt: number,
): [at: number, speed: number] => {
  const off = at - to
  const push = (speed + pace * off) * dt
  const fade = Math.exp(-pace * dt)
  return [to + (off + push) * fade, (speed - pace * push) * fade]
}

/**
 * A timed part of the final bloom. Sampling by time keeps a dropped frame from
 * delaying the petals or the sunrise that follows them.
 */
export const unfold = (seconds: number, start: number, duration: number) => {
  const t = Math.max(0, Math.min(1, (seconds - start) / duration))
  return t * t * (3 - 2 * t)
}

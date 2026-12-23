/**
 * Notches for a pull of `way` notches that went `swipe` pixels. A short pull
 * means one notch. Nobody has to finish the whole turn.
 */
export const notchesOf = (way: number, swipe: number) =>
  Math.abs(way) < 1
    ? Math.sign(way) * Number(Math.abs(way) > (swipe > 26 ? 0.05 : 0.2))
    : Math.round(way)

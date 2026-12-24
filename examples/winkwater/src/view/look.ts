/**
 * Two ways to draw the same gardens. `calm` has quiet surfaces, few colours,
 * soft gradients and much air. The rules do not know which one is used. `#calm`
 * at the end of the address chooses it.
 */
export const isCalm =
  typeof location !== 'undefined' && location.hash === '#calm'

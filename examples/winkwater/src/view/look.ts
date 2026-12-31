/**
 * Two ways to draw the same gardens. `calm` has quiet surfaces, few colours,
 * soft gradients and much air. The rules do not know which one is used. `#calm`
 * at the end of the address chooses it.
 */
export const isCalm =
  typeof location !== 'undefined' && location.hash === '#calm'

const COLOURS = ['#f5406f', '#ff7a3d', '#ffb52e', '#9a7bea', '#3fa9e8']
export const gardenColour = (index: number) => COLOURS[index % COLOURS.length]

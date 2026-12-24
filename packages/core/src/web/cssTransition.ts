/** CSS declarations for the parts of one native view transition. */
export interface CssTransitionStyles {
  /** Position and size, from the old box to the new one. */
  group?: string
  /** The snapshot of the old view. */
  old?: string
  /** The live new view. */
  new?: string
}

/**
 * Generates CSS for a native View Transition, and turns its animation off for
 * users who prefer reduced motion.
 *
 * @example
 *   const css = cssTransition('gallery', {
 *     group:
 *       'animation-duration: 180ms; animation-timing-function: ease-out;',
 *   })
 *   // put `css` in a stylesheet and `view-transition-name: gallery` on an element
 *
 * @param name - The `view-transition-name` of an element, or `root` for the
 *   default transition of the whole document
 * @param styles - Declarations for the `group`, `old` and `new` parts
 * @see {@link withCssTransition} For starting the transition
 */
export let cssTransition = (
  name: string,
  styles: CssTransitionStyles,
): string => {
  let parts = ['group', 'old', 'new'] as const
  let selector = (part: string) => `::view-transition-${part}(${name})`

  let rules = parts
    .filter((part) => styles[part])
    .map((part) => `${selector(part)} { ${styles[part]} }`)

  return [
    ...rules,
    `@media (prefers-reduced-motion: reduce) { ${parts.map(selector).join(', ')} { animation: none; } }`,
  ].join('\n')
}

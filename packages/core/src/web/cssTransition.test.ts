import { expect, test } from 'test'

import { cssTransition } from './cssTransition'

test('generates the supplied rules and a named reduced-motion rule', () => {
  expect(
    cssTransition('gallery', {
      group: 'animation-duration: 180ms; animation-timing-function: ease-out;',
      old: 'mix-blend-mode: normal;',
      new: 'mix-blend-mode: normal;',
    }),
  ).toBe(
    [
      '::view-transition-group(gallery) { animation-duration: 180ms; animation-timing-function: ease-out; }',
      '::view-transition-old(gallery) { mix-blend-mode: normal; }',
      '::view-transition-new(gallery) { mix-blend-mode: normal; }',
      '@media (prefers-reduced-motion: reduce) { ::view-transition-group(gallery), ::view-transition-old(gallery), ::view-transition-new(gallery) { animation: none; } }',
    ].join('\n'),
  )
})

test('omits unspecified rules and supports the root name', () => {
  expect(cssTransition('root', { new: 'animation-duration: 1s;' })).toBe(
    [
      '::view-transition-new(root) { animation-duration: 1s; }',
      '@media (prefers-reduced-motion: reduce) { ::view-transition-group(root), ::view-transition-old(root), ::view-transition-new(root) { animation: none; } }',
    ].join('\n'),
  )
})

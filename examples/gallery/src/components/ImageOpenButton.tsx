import type { GalleryImageModel } from '../model'

/** The card shows the focus ring. Themes with their own ring style it too. */
export const cardFocusCss = `
  &:has(> [data-card-open]:focus-visible) {
    outline: 3px solid var(--focus-ring);
    outline-offset: 2px;
  }
`

/**
 * Names and focuses a card as a sibling of its other controls, because a button
 * cannot contain buttons. The card opens the photo on click: pointer clicks
 * pass through to it, and keyboard and assistive presses bubble up. The caller
 * stretches the button over the card.
 */
export const ImageOpenButton = ({
  image,
  css,
  onFocus,
  onBlur,
}: {
  image: GalleryImageModel
  css: string
  onFocus?: (event: FocusEvent & { currentTarget: HTMLElement }) => void
  onBlur?: () => void
}) => (
  <button
    type="button"
    data-card-open=""
    aria-label={`Open ${image.source.name}`}
    on:focus={onFocus}
    on:blur={onBlur}
    css={`
      ${css}
      padding: 0;
      border: 0;
      outline: none;
      background: none;
      pointer-events: none;
    `}
  />
)

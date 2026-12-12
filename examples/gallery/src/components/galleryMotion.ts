export const galleryCardMotionCss = `
  transition:
    border-color 180ms ease-out,
    box-shadow 180ms ease-out,
    transform 180ms ease-out;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

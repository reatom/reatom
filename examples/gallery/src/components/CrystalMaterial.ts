/** The backdrop bends below the content. Light follows the outside contour. */
export const crystalSurfaceCss = `
  border: 1px solid var(--glass-rim);
  background: var(--glass-specular), var(--liquid-fill);
  box-shadow: var(--glass-lens-shadow);
  -webkit-backdrop-filter: var(--panel-backdrop-filter);
  backdrop-filter: var(--panel-backdrop-filter);
`

export const crystalChipCss = `
  background: var(--liquid-control);
  box-shadow: var(--liquid-chip-shadow);
  color: var(--text-primary);
`

export const crystalRimCss = `
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(155deg,
    var(--glass-rim-strong), transparent 32%, transparent 62%, var(--glass-rim-strong));
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
  pointer-events: none;
  z-index: 2;
`

import type { ThemeVariables } from '../design-system/themeTypes'
import type { ResolvedThemeMode } from '../types'

const common = {
  '--font-ui':
    '-apple-system, BlinkMacSystemFont, "Inter Variable", "Segoe UI", system-ui, sans-serif',
  '--surface-glass': 'var(--bg-primary)',
  '--surface-strong': 'var(--bg-elevated)',
  '--accent-contrast': '#ffffff',
  '--card-bg': 'transparent',
  '--card-border': 'var(--border)',
  '--toolbar-bg': 'var(--bg-secondary)',
  '--panel-bg': 'var(--bg-elevated)',
  '--focus-ring': 'var(--accent)',
  '--radius-xs': '4px',
  '--radius-sm': '6px',
  '--radius-md': '8px',
  '--radius-lg': '10px',
  '--radius-xl': '16px',
  '--radius-round': '999px',
  '--hero-glow-1': 'transparent',
  '--hero-glow-2': 'transparent',
  '--overlay-control': 'rgba(20, 20, 20, 0.72)',
  '--overlay-control-hover': 'rgba(20, 20, 20, 0.92)',
  '--viewer-fg': '#f5f5f5',
  '--viewer-bg': 'rgba(255, 255, 255, 0.06)',
  '--viewer-bg-hover': 'rgba(255, 255, 255, 0.14)',
  '--viewer-border': 'transparent',
  '--image-overlay': 'rgba(0, 0, 0, 0.6)',
  '--overlay-bg': 'rgba(10, 10, 10, 0.96)',
  '--app-bg-image': 'none',
  '--surface-bg-image': 'none',
  '--card-bg-image': 'none',
  '--bg-size': 'auto',
  '--surface-bg-size': 'auto',
  '--border-width': '1px',
  '--border-style': 'solid',
  '--control-border-style': 'solid',
  '--card-frame-width': '0px',
  '--card-padding': '0px',
  '--card-hover-transform': 'none',
  '--card-hover-shadow': 'none',
  '--selected-shadow': '0 0 0 2px var(--bg-primary), 0 0 0 4px var(--accent)',
  '--glow': 'none',
  '--toolbar-backdrop-filter': 'none',
  '--panel-backdrop-filter': 'none',
  '--surface-clip-path': 'none',
  '--control-transform': 'none',
}

export const workbenchTheme = {
  light: {
    ...common,
    '--bg-primary': '#fcfcfc',
    '--bg-secondary': '#f7f7f8',
    '--bg-tertiary': '#ececef',
    '--bg-elevated': '#ffffff',
    '--accent': '#1b4ed8',
    '--accent-hover': '#3160db',
    '--accent-soft': '#1b4ed81a',
    '--text-primary': '#27272a',
    '--text-secondary': '#52525b',
    '--text-muted': '#6b6b75',
    '--border': '#e4e4e7',
    '--border-strong': '#d4d4d8',
    '--input-bg': '#ffffff',
    '--input-border': '#dcdce0',
    '--hover-bg': '#ececef',
    '--active-bg': '#e4e4e7',
    '--scrollbar-thumb': '#d4d4d8',
    '--shadow': 'rgba(24, 24, 27, 0.06)',
    '--shadow-strong': 'rgba(24, 24, 27, 0.14)',
  },
  dark: {
    ...common,
    '--bg-primary': '#111111',
    '--bg-secondary': '#0a0a0a',
    '--bg-tertiary': '#222222',
    '--bg-elevated': '#161616',
    '--accent': '#346bf1',
    '--accent-hover': '#3061d9',
    '--accent-soft': '#346bf133',
    '--text-primary': '#f5f5f5',
    '--text-secondary': '#b4b4b4',
    '--text-muted': '#8f8f8f',
    '--border': '#232323',
    '--border-strong': '#343434',
    '--input-bg': '#161616',
    '--input-border': '#2a2a2a',
    '--hover-bg': '#1c1c1c',
    '--active-bg': '#262626',
    '--scrollbar-thumb': '#3a3a3a',
    '--shadow': 'rgba(0, 0, 0, 0.3)',
    '--shadow-strong': 'rgba(0, 0, 0, 0.5)',
  },
} satisfies Record<ResolvedThemeMode, ThemeVariables>

/** A workbench: recessed chrome, one raised work surface, and a composer. */
export const workbenchDetailsCss = `
  &[data-theme-pack='workbench'] {
    --header-inline-pad: 16px;
    --folder-header-rail-height: 48px;
    --folder-toggle-bg: transparent;
    --overlay-control-radius: 7px;
    background: var(--bg-secondary);

    #gallery-toolbar {
      min-height: 52px;
      padding-block: 9px;
      border: 0;
      box-shadow: none;
    }
    #gallery-brand { margin-right: 6px; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
    #gallery-brand > span:first-child {
      width: 24px; height: 24px;
      font-size: 15px;
      color: var(--bg-elevated);
      background: var(--text-primary);
      border-radius: 6px;
      box-shadow: none;
    }
    #gallery-toolbar input { width: 220px; border-radius: 8px; }
    input:focus-visible { box-shadow: 0 0 0 3px var(--accent-soft); }

    #gallery-folder-sidebar {
      padding: 14px 8px;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    #gallery-folder-divider { display: none; }
    [role='treeitem'] { min-height: 32px; border-radius: 8px; font-weight: 500; }
    [role='treeitem'][aria-selected='true'] {
      color: var(--text-primary);
      background: var(--bg-elevated);
      box-shadow: 0 0 0 1px var(--border), 0 1px 2px var(--shadow);
    }

    /* The gallery is the one raised sheet; everything around it recedes. */
    #gallery-workspace { padding: 0 8px 8px; }
    #gallery-workspace > div:last-child {
      background: var(--bg-primary);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: 0 1px 3px var(--shadow);
    }
    #gallery-pathbar { min-height: 48px; background: transparent; }
    main { padding: 16px; background: transparent; }

    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      overflow: visible;
      border: 0;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      border-radius: 8px;
    }
    /* A hairline keeps pale photographs from dissolving into the sheet. */
    [data-gap]:not([data-gap='none']) > div:first-of-type::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text-primary) 10%, transparent);
      transition: box-shadow 150ms ease-out;
    }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) > div:first-of-type::after { box-shadow: inset 0 0 0 2px var(--accent); }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      padding: 8px 2px 10px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-primary); font-size: 12.5px; font-weight: 500; }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); font-size: 11.5px; font-weight: 400; }

    aside[role='dialog'][data-open='true'] { box-shadow: -16px 0 48px var(--shadow-strong); }
    aside[role='dialog'] h3 { color: var(--text-muted); font-weight: 500; }

    /* Heading above, composer below: the description is the prompt. */
    #gallery-empty [role='region'] {
      width: min(640px, 100%);
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      padding: 0 0 6vh;
      overflow: visible;
      background: none;
      border: 0;
      box-shadow: none;
    }
    #gallery-empty [role='region']::before {
      content: '';
      grid-area: 3 / 1 / 5 / 2;
      place-self: stretch;
      background: var(--bg-elevated);
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      box-shadow: 0 1px 2px var(--shadow), 0 16px 40px -16px var(--shadow-strong);
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title {
      grid-area: 1 / 1;
      margin-bottom: 26px;
      font-size: clamp(26px, 4.6vw, 34px);
      font-weight: 600;
      letter-spacing: -.03em;
    }
    #empty-gallery-browser-support { grid-area: 2 / 1; margin-bottom: 16px; }
    #empty-gallery-description {
      grid-area: 3 / 1;
      justify-self: start;
      max-width: 500px;
      padding: 18px 20px 26px;
      font-size: 15px;
      text-align: left;
      color: var(--text-muted);
    }
    #gallery-empty button { grid-area: 4 / 1; justify-self: end; margin: 0 12px 12px; min-height: 38px; padding: 8px 18px; font-size: 14px; }

    #gallery-lightbox { background: #0a0a0a; }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip) { background: #0a0a0a; border-color: #232323; }
    #gallery-lightbox :is(#slideshow-controls, #lightbox-scrubber) {
      color: #f5f5f5;
      background: #161616;
      border: 1px solid #2a2a2a;
      border-radius: 12px;
    }

    @media (max-width: 760px) {
      --header-inline-pad: 12px;
      #gallery-folder-sidebar { background: var(--bg-secondary); border-right: 1px solid var(--border); }
      main { padding: 12px; }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-gap] > div:first-of-type::after { transition: none; }
    }
  }
`

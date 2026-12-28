import bangersFont from '../assets/Bangers-Regular.ttf?url'
import type { ThemeVariables } from '../design-system/themeTypes'
import type { ResolvedThemeMode } from '../types'

// Bundled with its OFL license so the comic lettering also works offline.
export const cartoonFontCss = `
  @font-face {
    font-family: 'Gallery Bangers';
    src: url('${bangersFont}') format('truetype');
    font-style: normal;
    font-weight: 400;
    font-display: swap;
  }
`

const common = {
  '--font-ui':
    '"Avenir Next", "Nunito Sans", "Segoe UI", system-ui, sans-serif',
  '--accent': '#d43a26',
  '--accent-hover': '#b32d1b',
  '--accent-soft': '#d43a2624',
  '--accent-contrast': '#ffffff',
  '--surface-glass': 'var(--bg-secondary)',
  '--surface-strong': 'var(--bg-secondary)',
  '--card-bg': 'var(--bg-secondary)',
  '--card-border': 'var(--cartoon-ink)',
  '--border': 'var(--cartoon-ink)',
  '--border-strong': 'var(--cartoon-ink)',
  '--toolbar-bg': 'var(--bg-secondary)',
  '--panel-bg': 'var(--bg-secondary)',
  '--input-bg': 'var(--bg-secondary)',
  '--input-border': 'var(--cartoon-ink)',
  '--scrollbar-thumb': 'var(--text-muted)',
  '--shadow': '#07070b26',
  '--shadow-strong': '#07070b40',
  '--focus-ring': 'var(--text-primary)',
  '--radius-xs': '4px',
  '--radius-sm': '8px',
  '--radius-md': '10px',
  '--radius-lg': '14px',
  '--radius-xl': '18px',
  '--radius-round': '999px',
  '--hero-glow-1': 'transparent',
  '--hero-glow-2': 'transparent',
  '--overlay-bg': '#14141cf5',
  '--overlay-control': '#333333',
  '--overlay-control-hover': '#555555',
  '--viewer-fg': '#ffffff',
  '--viewer-bg': 'var(--overlay-control)',
  '--viewer-bg-hover': 'var(--overlay-control-hover)',
  '--viewer-border': 'rgba(255, 255, 255, 0.12)',
  '--image-overlay': '#00000000',
  '--app-bg-image': 'none',
  '--surface-bg-image': 'none',
  '--card-bg-image': 'none',
  '--bg-size': 'auto',
  '--surface-bg-size': 'auto',
  '--border-width': '2px',
  '--border-style': 'solid',
  '--control-border-style': 'solid',
  '--card-frame-width': '0px',
  '--card-padding': '0px',
  '--card-hover-transform': 'translateY(-2px)',
  '--card-hover-shadow': '4px 6px 0 var(--cartoon-ink)',
  '--selected-shadow':
    '0 0 0 3px var(--cartoon-spot), 0 0 0 5px var(--cartoon-ink)',
  '--glow': '2px 2px 0 var(--cartoon-ink)',
  '--toolbar-backdrop-filter': 'none',
  '--panel-backdrop-filter': 'none',
  '--surface-clip-path': 'none',
  '--control-transform': 'none',
}

export const cartoonTheme = {
  light: {
    ...common,
    '--bg-primary': '#f1e6cf',
    '--bg-secondary': '#fffaf0',
    '--bg-tertiary': '#eadcbf',
    '--bg-elevated': '#fffaf0',
    '--text-primary': '#17130f',
    '--text-secondary': '#3e372f',
    '--text-muted': '#6a6155',
    '--hover-bg': '#ffefc2',
    '--active-bg': '#ffe08a',
  },
  dark: {
    ...common,
    '--bg-primary': '#1b1c2a',
    '--bg-secondary': '#2b2c40',
    '--bg-tertiary': '#3d3e57',
    '--bg-elevated': '#2b2c40',
    '--input-bg': '#1b1c2a',
    '--text-primary': '#f8f1e1',
    '--text-secondary': '#d8d0c0',
    '--text-muted': '#b0a99d',
    '--hover-bg': '#3a3b54',
    '--active-bg': '#484a68',
  },
} satisfies Record<ResolvedThemeMode, ThemeVariables>

export const cartoonDetailsCss = `
  &[data-theme-pack='cartoon'] {
    --cartoon-ink: #17130f;
    --cartoon-spot: #ffd02e;
    --cartoon-display: 'Gallery Bangers', Impact, sans-serif;
    --folder-header-rail-height: 52px;
    --folder-toggle-inset: 22px;
    &[data-theme-mode='dark'] { --cartoon-ink: #07070b; }
    padding: 10px;
    gap: 10px;

    input:focus-visible, [tabindex='0']:focus-visible {
      outline: 2px dashed var(--text-primary);
      outline-offset: 4px;
    }
    svg { stroke-width: 2.2; flex-shrink: 0; }

    #gallery-toolbar {
      min-height: 64px;
      padding: 10px 18px;
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: 3px 4px 0 var(--cartoon-ink);
    }
    #gallery-brand {
      margin-right: 4px;
      font: 400 30px/1 var(--cartoon-display);
      letter-spacing: .02em;
      gap: 10px;
    }
    #gallery-brand > span:first-child {
      width: 32px; height: 32px;
      font-size: 20px;
      color: var(--cartoon-ink);
      background: var(--cartoon-spot);
      border: 2px solid var(--cartoon-ink);
      border-radius: 9px;
      box-shadow: 2px 2px 0 var(--cartoon-ink);
    }
    #gallery-toolbar input { width: 210px; }
    #gallery-workspace { gap: 12px; padding: 0 3px 4px 0; }
    #gallery-workspace > div:last-child {
      position: relative;
      isolation: isolate;
      background: var(--bg-secondary);
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: 3px 4px 0 var(--cartoon-ink);
    }
    /* A dot screen in one corner; photographs stay untouched. */
    #gallery-workspace > div:last-child::before {
      content: '';
      position: absolute;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      border-radius: inherit;
      background: radial-gradient(circle, var(--cartoon-dots, #d43a26) 1.6px, transparent 1.9px) 0 0 / 8px 8px;
      opacity: .28;
      mask-image: linear-gradient(145deg, transparent 58%, #000);
    }
    &[data-theme-mode='dark'] { --cartoon-dots: #8b8fd6; }
    #gallery-pathbar {
      min-height: 52px;
      padding: 6px 16px;
      background: transparent;
      border: 0;
    }
    #gallery-pathbar nav { font: 400 22px/1 var(--cartoon-display); letter-spacing: .03em; }
    #gallery-pathbar nav span { font-weight: 400; }
    main { background: transparent; padding: 6px 16px 20px; }
    #gallery-folder-sidebar {
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: 3px 4px 0 var(--cartoon-ink);
      padding: 12px 10px;
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 36px;
      font-weight: 600;
      border: 2px solid transparent;
    }
    #gallery-folder-sidebar [aria-selected='true'] {
      border-color: var(--cartoon-ink);
      box-shadow: 2px 2px 0 var(--cartoon-ink);
      color: #17130f;
      background: var(--cartoon-spot);
    }
    #gallery-folder-sidebar [aria-selected='true'] > :is(button, span:last-child) { color: #17130f; }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']):hover { border-color: var(--cartoon-ink); box-shadow: var(--card-hover-shadow); }
    [data-gap][data-selected='true'] { box-shadow: var(--selected-shadow); }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      border-radius: 0;
    }
    /* Narration boxes sit under the picture instead of lettering over it. */
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative;
      margin: 0;
      padding: 8px 10px;
      border-top: 2px solid var(--cartoon-ink);
      border-radius: 0;
      background: var(--card-bg);
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-primary); font-weight: 600; }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); font-weight: 500; }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within, [data-selected='true']) [data-caption] { background: var(--cartoon-spot); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within, [data-selected='true']) [data-caption] > div { color: #17130f; }

    #gallery-empty [role='region'] {
      width: min(540px, 100%);
      background: var(--bg-secondary);
      border: 3px solid var(--cartoon-ink);
      box-shadow: 7px 9px 0 var(--cartoon-ink);
    }
    #empty-gallery-mark {
      color: #17130f;
      background: var(--cartoon-spot);
      border: 3px solid var(--cartoon-ink);
      box-shadow: 4px 5px 0 var(--cartoon-ink);
      transform: rotate(-4deg);
    }
    #empty-gallery-title { font: 400 clamp(36px, 6vw, 50px)/1 var(--cartoon-display); letter-spacing: .02em; }
    --panel-end-gap: 6px;
    aside[role='dialog'] {
      top: 6px;
      right: 6px;
      bottom: 6px;
      height: auto;
      border: 2px solid var(--cartoon-ink);
      border-radius: 16px;
      box-shadow: none;
      max-width: calc(100vw - 12px);
      &[data-open='true'] { box-shadow: 3px 4px 0 var(--cartoon-ink); }
      h2 { font: 400 28px/1 var(--cartoon-display); letter-spacing: .03em; }
      h3 { margin-top: 22px; margin-bottom: 12px; }
    }
    #gallery-lightbox {
      #lightbox-toolbar > span { font: 400 20px var(--cartoon-display); }
    }
    @media (max-width: 700px) {
      padding: 6px;
      gap: 8px;
      #gallery-toolbar { padding: 8px 12px; min-height: 58px; }
      #gallery-workspace { gap: 8px; padding: 0 3px 4px 0; }
      #gallery-pathbar { flex-wrap: wrap; padding: 8px 12px; }
      main { padding: 4px 8px 14px; }
    }
    @media (prefers-reduced-motion: reduce) {
      [data-gap] { transition: none; }
      [data-gap]:hover { transform: none; }
    }
    [data-selected]:has(> [data-card-open]:focus-visible) {
      outline: 2px dashed var(--text-primary);
      outline-offset: 4px;
    }
  }
`

/** A quiet terminal: one typeface, one accent, and a text-mode grid. */
export const terminalDetailsCss = `
  &[data-theme-pack='terminal'] {
    --header-inline-pad: 20px;
    --folder-header-rail-height: 44px;
    --folder-toggle-bg: transparent;
    font-variant-ligatures: none;

    [data-terminal-bracket='true'] {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: .4em;
    }
    [data-terminal-bracket='true']::before { content: '['; opacity: .5; }
    [data-terminal-bracket='true']::after { content: ']'; opacity: .5; }

    #gallery-toolbar { min-height: 56px; box-shadow: none; }
    #gallery-brand {
      margin-right: 8px;
      font-size: 14px;
      font-weight: 600;
      letter-spacing: 0;
      text-transform: lowercase;
    }
    #gallery-brand::before { content: '❯'; color: var(--accent); }
    #gallery-brand::after {
      content: '';
      width: 8px; height: 16px;
      margin-left: -4px;
      background: var(--accent);
    }
    #gallery-brand > span:first-child { display: none; }
    #gallery-toolbar input { font-size: 12px; border-radius: 0; }
    #gallery-pathbar { min-height: 44px; }
    #gallery-pathbar nav { font-size: 13px; }

    #gallery-folder-sidebar { padding: 14px 10px; box-shadow: none; }
    [role='treeitem'] { font-size: 12px; border-radius: 0; }
    [role='treeitem'] > span:has(> svg) { display: none; }
    [role='treeitem'][aria-selected='true'] {
      color: var(--accent);
      background: var(--active-bg);
      box-shadow: inset 2px 0 var(--accent);
    }

    main { padding: 20px; background: var(--bg-primary); }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      border: 0;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      outline: 1px solid var(--border);
      outline-offset: -1px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      padding: 7px 8px 8px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-secondary);
      font-size: 11px;
      font-weight: 400;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) [data-caption] { background: var(--hover-bg); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) [data-caption] > div:first-child { color: var(--accent); }
    [data-gap]:not([data-gap='none'])[data-selected='true'] [data-caption] { background: var(--accent); }
    [data-gap]:not([data-gap='none'])[data-selected='true'] [data-caption] > div { color: var(--accent-contrast); }

    aside[role='dialog'][data-open='true'] { box-shadow: none; border-left-color: var(--border-strong); }
    aside[role='dialog'] h2 { font-size: 14px; }

    aside[role='dialog'] [data-terminal-bracket='true'] { gap: 0; }

    #gallery-empty [role='region'] {
      width: min(620px, 100%);
      justify-items: start;
      gap: 18px;
      padding: 36px 32px;
      border: 1px solid var(--border-strong);
      box-shadow: none;
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title {
      font-size: clamp(22px, 4vw, 28px);
      font-weight: 600;
      letter-spacing: -.02em;
      text-align: left;
    }
    #empty-gallery-description { font-size: 13px; line-height: 1.7; text-align: left; }
    #empty-gallery-browser-support { text-align: left; }
    #gallery-empty button { min-height: 38px; font-size: 13px; }

    #gallery-lightbox { background: var(--overlay-bg); }
  }
`

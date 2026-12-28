/** Warm, practical catalogue styling with small primary-color accents. */
export const paperDetailsCss = `
  &[data-theme-pack='paper'] {
    --paper-blush: #e8b4bc;
    --header-inline-pad: 24px;
    #gallery-toolbar {
      min-height: 64px;
      padding: 12px var(--header-inline-pad);
      gap: 12px;
      overflow: visible;
      border-bottom: 1px solid var(--border);
      box-shadow: none;
    }
    #gallery-brand {
      gap: 10px;
      color: var(--text-primary);
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -.03em;
    }
    #gallery-brand > span:first-child {
      width: 28px; height: 28px;
      background: var(--accent);
      color: var(--accent-contrast);
      border: 0;
      border-radius: 50%;
      box-shadow: none;
    }
    #gallery-toolbar input {
      box-shadow: none;
      border-radius: var(--radius-sm);
    }
    --folder-header-rail-height: 48px;
    #gallery-pathbar {
      min-height: 48px;
      background: var(--bg-primary);
      border-bottom: 1px solid var(--border);
      box-shadow: none;
    }
    main { background: var(--bg-primary); padding: 24px; }
    #gallery-folder-sidebar {
      padding: 16px 8px;
      background: var(--panel-bg);
      border-right: 1px solid var(--border);
      box-shadow: none;
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 32px;
      padding: 6px 8px;
      border-radius: var(--radius-sm);
      gap: 4px;
      font-weight: 500;
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: var(--active-bg);
      color: var(--text-primary);
      box-shadow: inset 3px 0 var(--paper-blush);
      font-weight: 600;
    }
    #gallery-folder-divider { margin: 4px 8px 6px; }
    #gallery-folder-sidebar [role='treeitem'] > span:has(> svg) {
      display: inline-flex;
    }
    #gallery-folder-sidebar [role='treeitem'] > span:last-child { font-variant-numeric: tabular-nums; }
    [data-gap] {
      border-radius: 0;
      border-color: transparent;
      background: var(--card-bg);
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      padding: 0;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      border-radius: 2px;
      outline: 1px solid color-mix(in srgb, var(--text-primary) 10%, transparent);
      outline-offset: -1px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      margin: 0;
      min-height: 0;
      padding: 8px 2px 0;
      color: var(--text-primary);
      background: var(--card-bg);
      text-shadow: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      color: var(--text-secondary);
      font-size: 12px;
      font-weight: 500;
      letter-spacing: normal;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div {
      margin-top: 2px;
      font-size: 11px;
      color: var(--text-muted);
    }
    [data-view-mode='grid'] { row-gap: calc(var(--gap) + 16px); }
    [data-gap][data-selected='true'] {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
      box-shadow: none;
    }
    aside[role='dialog'][data-open='true'] { box-shadow: -12px 0 40px var(--shadow); }
    aside[role='dialog'] h2 { font-weight: 800; letter-spacing: -.04em; }
    /* An editorial opening page: the heading leads, the rest hangs below it. */
    #gallery-empty [role='region'] {
      width: min(760px, 100%);
      justify-items: start;
      gap: 0;
      padding: 0 0 4vh;
      background: none;
      border: 0;
      box-shadow: none;
    }
    #empty-gallery-mark {
      width: 44px; height: 44px;
      margin-bottom: 28px;
      border-radius: 50%;
      font-size: 22px;
    }
    #empty-gallery-title {
      font-size: clamp(38px, 7vw, 72px);
      line-height: 1;
      letter-spacing: -.05em;
      text-align: left;
    }
    #empty-gallery-description {
      margin: 28px 0 30px;
      padding-top: 18px;
      border-top: 3px solid var(--paper-blush);
      text-align: left;
    }
    #empty-gallery-browser-support { margin-bottom: 24px; text-align: left; }
    #gallery-lightbox {
      background: #161a1d;
      #lightbox-toolbar { background: transparent; }
      #lightbox-toolbar > span { font-family: var(--font-ui); font-weight: 700; }
      #lightbox-filmstrip { background: #161a1d; }
      #slideshow-controls { bottom: 82px; box-shadow: none; }
      #lightbox-scrubber { bottom: 82px; box-shadow: none; }
      @container viewer (max-width: 1000px) { #lightbox-scrubber { bottom: 138px; } }
    }
    @media (max-width: 600px) {
      --header-inline-pad: 12px;
      #gallery-toolbar { padding: 12px var(--header-inline-pad); }
      main { padding: 16px; }
    }
  }
`

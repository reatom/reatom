/** Corner ticks, as on a trimmed drawing sheet. */
const cropMark = 'linear-gradient(var(--crop-mark, var(--border-strong)) 0 0)'
const cropMarks = ['0 0', '0 100%', '100% 0', '100% 100%']
  .flatMap((corner) => [
    `${cropMark} ${corner} / var(--crop-length, 10px) 1px no-repeat,`,
    `${cropMark} ${corner} / 1px var(--crop-length, 10px) no-repeat,`,
  ])
  .join(' ')

export const blueprintDetailsCss = `
  &[data-theme-pack='blueprint'] {
    --folder-header-rail-height: 50px;
    #gallery-toolbar {
      min-height: 76px;
      padding: 16px 26px;
      border-bottom: 1px solid var(--border-strong);
      box-shadow: none;
      gap: 16px;
      background-image: none;
    }
    #gallery-brand {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -1px;
      gap: 12px;
      margin-right: 12px;
    }
    #gallery-brand > span:first-child {
      width: 28px; height: 28px;
      background: transparent;
      color: var(--text-primary);
      border: 1px solid var(--border-strong);
      box-shadow: none;
    }
    #gallery-toolbar button, #gallery-toolbar input {
      min-height: 34px;
      font-family: inherit;
      font-size: 11px;
      letter-spacing: .04em;
    }
    #gallery-toolbar input { width: 210px; }
    #gallery-toolbar [aria-label='View mode'] {
      gap: 0;
    }
    #gallery-workspace { min-height: 0; }
    #gallery-pathbar {
      min-height: 50px; padding: 9px 26px;
      background: var(--toolbar-bg);
      border-bottom: 1px solid var(--border);
    }
    #gallery-pathbar button { font-family: inherit; font-size: 11px; letter-spacing: .02em; }
    #gallery-folder-sidebar {
      padding: 18px 16px;
      background: var(--panel-bg);
      box-shadow: none;
      border-right: 1px solid var(--border-strong);
      display: flex; flex-direction: column;
    }
    #gallery-folder-sidebar [role='tree'] { flex-shrink: 0; }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 39px;
      font-size: 11px;
      padding-top: 10px; padding-bottom: 10px;
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: var(--active-bg);
      color: var(--text-primary);
      box-shadow: inset 3px 0 var(--accent);
    }
    main {
      padding: 26px 36px 36px;
      background-color: var(--bg-primary);
      background-image: var(--app-bg-image);
      background-size: var(--bg-size);
    }
    [data-gap] {
      background: var(--card-bg);
      box-shadow: none;
    }
    [data-gap]:not([data-gap='none']) {
      aspect-ratio: auto;
      padding: var(--card-padding);
      display: flex; flex-direction: column;
    }
    :is([data-density='comfortable'], [data-density='compact']) [data-gap]:not([data-gap='none']) {
      --card-padding: 9px;
      border-color: transparent;
      background: ${cropMarks} var(--card-bg);
    }
    :is([data-density='comfortable'], [data-density='compact']) [data-gap]:not([data-gap='none']):is(:hover, :focus-within),
    :is([data-density='comfortable'], [data-density='compact']) [data-gap][data-selected='true'] { --crop-mark: var(--accent); }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto;
      aspect-ratio: 1.15;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; inset: auto; margin: 0;
      padding: 10px 0 0;
      min-height: 26px;
      background: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: var(--text-primary);
      font-size: 11px; letter-spacing: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { color: var(--text-muted); }
    [data-density]:not([data-density='tiny']):not([data-density='micro']) [data-gap]:not([data-gap='none']) > div:nth-of-type(2) > button { top: 17px; }
    [data-density]:not([data-density='tiny']):not([data-density='micro']) [data-gap]:not([data-gap='none']) > div:nth-of-type(2) > button:first-child { left: 17px; }
    [data-density]:not([data-density='tiny']):not([data-density='micro']) [data-gap]:not([data-gap='none']) > div:nth-of-type(2) > button:last-child { right: 17px; }
    aside[role='dialog'] {
      background: var(--panel-bg);
      background-image: none;
      border-left: 1px solid var(--border-strong);
    }
    aside[role='dialog'][data-open='true'] {
      box-shadow: -12px 0 40px #10234c20;
    }
    #gallery-empty [role='region'] {
      padding: 56px 48px;
      border: 1px solid var(--border);
      background: ${cropMarks} var(--bg-elevated);
      background-origin: border-box;
      --crop-length: 22px;
      --crop-mark: var(--accent);
      box-shadow: none;
    }
    #empty-gallery-mark {
      background: none;
      color: var(--text-primary);
      border: 1px solid var(--border-strong);
      box-shadow: none;
    }
    #empty-gallery-title { font: 700 clamp(30px, 5vw, 42px)/1.05 'Helvetica Neue', Helvetica, Arial, sans-serif; letter-spacing: -.04em; }
    #empty-gallery-description { font-size: 13px; line-height: 1.7; }
    #gallery-empty button { font-size: 13px; }
    #gallery-lightbox {
      background: var(--overlay-bg);
      color: var(--text-primary);
      -webkit-backdrop-filter: blur(8px);
      backdrop-filter: blur(8px);
    }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) {
      background: var(--blueprint-viewer-surface);
      border: 1px solid var(--border-strong);
      border-radius: 0; color: var(--text-primary);
      box-shadow: none;
    }
    &[data-theme-mode='light'] #gallery-lightbox {
      --image-overlay: var(--blueprint-viewer-surface);
      #lightbox-toolbar > span {
        color: var(--text-primary);
      }
    }
    @media (max-width: 1200px) {
      #gallery-toolbar { gap: 10px; padding-inline: 18px; }
      #gallery-brand { font-size: 20px; margin-right: 0; }
      #gallery-toolbar input { width: 160px; }
    }
    @media (max-width: 800px) {
      main { padding: 20px; }
      #gallery-pathbar { overflow-x: auto; gap: 8px; padding-inline: 16px; }
      #gallery-pathbar > div:last-child { flex-wrap: nowrap; }
    }
    @media (max-width: 520px) {
      #gallery-toolbar { flex-wrap: wrap; gap: 8px; padding: 12px 16px; overflow: visible; }
      #gallery-toolbar > div:first-child { width: 100%; }
      #gallery-toolbar > div:nth-child(2), #gallery-toolbar > div:nth-child(4),
      #gallery-toolbar > div:nth-child(6), #gallery-toolbar > div:nth-child(8) { display: none; }
      #gallery-toolbar > div:nth-child(7) { order: 2; width: 100%; }
      #gallery-toolbar > div:nth-child(7) > div { flex: 1; }
      #gallery-toolbar input { width: 100%; }
      #gallery-toolbar > div:last-child { margin-left: auto; }
      #gallery-toolbar button { min-height: 32px; }
      --sidebar-width: 166px;
      --folder-toggle-size: 26px;
      --folder-header-rail-height: 36px;
      [data-view-mode='grid'] { grid-template-columns: repeat(auto-fill, minmax(min(145px, 100%), 1fr)); }
      #gallery-folder-sidebar { padding-inline: 10px; }
      main { padding: 16px 12px; }
      [data-gap]:not([data-gap='none']) { padding: var(--card-padding); }
    }
    @media (prefers-reduced-transparency: reduce) {
      #gallery-lightbox {
        background: var(--bg-primary);
        -webkit-backdrop-filter: none;
        backdrop-filter: none;
      }
      #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) { background: var(--bg-secondary); }
    }
    @media (prefers-reduced-motion: reduce) {
      &, *, *::before, *::after { transition: none; }
    }
  }
`

/** Mineral surfaces and Gothic details, isolated from all other theme packs. */
export const obsidianCss = `
  &[data-theme-pack='obsidian'] {
    --obsidian-serif: 'Baskerville', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif;
    #gallery-workspace { min-height: 0; }
    button, input, select { border-radius: 2px; clip-path: none; }
    input:focus-visible, [tabindex='0']:focus-visible,
    [data-selected]:has(> [data-card-open]:focus-visible) {
      outline: 2px solid var(--accent); outline-offset: 3px;
    }
    --header-inline-pad: 26px;
    #gallery-toolbar {
      min-height: 68px; padding: 14px var(--header-inline-pad); gap: 16px;
      border-bottom: 1px solid var(--border); box-shadow: none;
      overflow: visible;
    }
    #gallery-brand {
      font-family: var(--obsidian-serif); font-size: 24px;
      font-weight: 400; letter-spacing: .015em; gap: 12px;
    }
    #gallery-brand > span:first-child {
      width: 18px; height: 26px; border-radius: 0;
      background: conic-gradient(from 20deg at 47% 42%, #ddd7ea 0 17%, #8f87a1 0 36%, #3b3648 0 57%, #1d1a26 0 73%, #6d657c 0 88%, #b5adc6 0);
      clip-path: polygon(53% 0, 94% 27%, 100% 67%, 54% 100%, 8% 76%, 0 33%);
      box-shadow: none;
    }
    #gallery-brand svg { display: none; }
    #gallery-toolbar [data-ui='button'], #gallery-toolbar input {
      min-height: 34px; font-size: 12px; font-weight: 500; letter-spacing: .01em;
    }
    #gallery-toolbar [aria-label='View mode'] { gap: 3px; }
    #gallery-folder-sidebar {
      background: linear-gradient(170deg, #9f8fb00a, transparent 42%), var(--panel-bg);
      border-right: 1px solid var(--border); box-shadow: none;
      padding: 20px 14px; display: flex; flex-direction: column;
    }
    #gallery-folder-sidebar [role='tree'] { flex-shrink: 0; }
    #gallery-folder-sidebar [role='treeitem'] { font-size: 13px; min-height: 36px; border-radius: 0; }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: linear-gradient(90deg, var(--active-bg), transparent);
      color: var(--accent); box-shadow: inset 1px 0 var(--accent);
    }
    #gallery-folder-sidebar [role='tree'] { margin-bottom: 24px; }
    --folder-header-rail-height: 50px;
    #gallery-pathbar { min-height: 50px; padding: 8px var(--header-inline-pad); background: var(--bg-secondary); border-bottom: 1px solid var(--border); }
    #gallery-pathbar button { font-size: 12px; letter-spacing: .01em; font-weight: 500; min-height: 28px; }
    main { padding: 28px 32px 40px; background: var(--bg-primary); }
    [data-gap]:not([data-gap='none']) {
      aspect-ratio: auto; display: flex; flex-direction: column;
      padding: 7px; border: 1px solid var(--border); border-radius: 1px;
      background: var(--card-bg);
      box-shadow: none; transition: border-color 180ms, box-shadow 180ms;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto; aspect-ratio: 1; flex-shrink: 0;
      border-radius: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; margin: 0; padding: 11px 4px 6px;
      background: none; min-height: 34px;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div { color: var(--text-secondary); font-size: 11px; letter-spacing: 0; }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child { color: var(--text-primary); font: 15px/1.2 var(--obsidian-serif); }
    [data-gap]:not([data-gap='none']):is(:hover, :focus-within) { border-color: var(--accent); box-shadow: var(--card-hover-shadow); }
    aside[role='dialog'] { border-left: 1px solid var(--border-strong); }
    aside[role='dialog'][data-open='true'] { box-shadow: -20px 0 50px #00000040; }
    aside[role='dialog'] h2 { font: 30px var(--obsidian-serif); letter-spacing: -.02em; }
    aside[role='dialog'] h3 { border-top: 1px solid var(--border); padding-top: 20px; font-size: 12px; font-weight: 500; letter-spacing: .02em; }
    aside[role='dialog'] [data-ui='button'][data-ui-role='choice'] { padding: 8px 12px; }
    input[type='range'] { accent-color: var(--accent); }
    #gallery-lightbox { background: #08090df7; }
    #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) { border-radius: 2px; backdrop-filter: none; box-shadow: none; }
    #gallery-lightbox #lightbox-toolbar { background: #101117ef; border-bottom: 1px solid #47404f; }
    #gallery-lightbox #lightbox-filmstrip { background: #101117ef; border-top: 1px solid #47404f; }
    #gallery-empty { min-height: 500px; padding: 28px; }
    /* No frame: the title is cut straight into the dark. */
    #gallery-empty [role='region'] {
      width: min(980px, 100%);
      gap: 26px;
      padding: 0 0 4vh;
      background: none;
      border: 0;
      box-shadow: none;
      overflow: visible;
    }
    #gallery-empty #empty-gallery-mark {
      width: 48px; height: 66px; border-radius: 0;
      background: conic-gradient(from 20deg at 47% 42%, #ddd7ea 0 17%, #8f87a1 0 36%, #3b3648 0 57%, #1d1a26 0 73%, #6d657c 0 88%, #b5adc6 0);
      clip-path: polygon(50% 0, 91% 29%, 100% 64%, 57% 100%, 8% 77%, 0 30%); box-shadow: none;
    }
    #empty-gallery-mark svg { opacity: 0; }
    #empty-gallery-title { font: 400 clamp(42px, 7.6vw, 96px)/1 var(--obsidian-serif); letter-spacing: -.025em; max-width: none; }
    #empty-gallery-description { max-width: 400px; line-height: 1.7; font-size: 14px; }
    #gallery-empty button { padding: 14px 26px; font-size: 13px; }
    @media (max-width: 1100px) {
      --header-inline-pad: 18px;
      #gallery-toolbar { flex-wrap: wrap; gap: 10px; padding: 12px var(--header-inline-pad); }
      #gallery-pathbar { flex-wrap: wrap; gap: 6px; padding: 10px var(--header-inline-pad); }
    }
    @media (max-width: 700px) {
      --header-inline-pad: 12px;
      #gallery-toolbar { gap: 8px; padding: 12px var(--header-inline-pad); }
      #gallery-toolbar > div:first-child { gap: 8px; }
      #gallery-brand > span:first-child { width: 18px; height: 28px; }
      #gallery-folder-sidebar { position: absolute; inset: 0 auto 0 0; z-index: 90; }
      #gallery-folder-sidebar ~ [data-ui] { z-index: 91; }
      #gallery-toolbar > div:has(input) { order: 2; flex: 1 0 100%; }
      #gallery-toolbar > div:has(input) > div { width: 100%; }
      #gallery-toolbar input { width: 100%; }
      #gallery-toolbar > div:empty { display: none; }
      #gallery-brand { font-size: 22px; gap: 8px; }
      #gallery-pathbar { padding: 8px var(--header-inline-pad); }
      main { padding: 18px 16px; }
      [data-view-mode='grid'] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      [data-gap]:not([data-gap='none']) { padding: 4px; }
      [data-gap]:not([data-gap='none']) [data-caption] { padding: 10px 2px 6px; }
      [data-gap]:not([data-gap='none']) [data-caption] > div { font-size: 11px; }
      #gallery-empty { padding: 8px; min-height: 450px; }
    }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition: none !important; } }
  }
`

/** A late-90s photo workstation: enamel desktop, silver chrome, inset panes. */
export const retroDetailsCss = `
  &[data-theme-pack='retroOs'] {
    --retro-face: #d4d0c8;
    --retro-paper: #fffef8;
    --retro-ink: #252723;
    --retro-muted: #64665e;
    --retro-light: #fffff5;
    --retro-edge: #777970;
    --retro-desktop: #397c7a;
    --retro-title: linear-gradient(90deg, #183a69, #50798f);
    --retro-raised: inset 1px 1px var(--retro-light), inset -1px -1px var(--retro-edge);
    --retro-inset: inset 1px 1px #55594f, inset -1px -1px var(--retro-light);

    --header-inline-pad: 12px;
    &[data-theme-mode='dark'] {
      --folder-header-rail-height: 46px;
      --retro-face: #182a60;
      --retro-paper: #12204f;
      --retro-ink: #9fe3ea;
      --retro-muted: #8fb4c4;
      --retro-light: #5fa0b4;
      --retro-edge: #3a5f94;
      --retro-desktop: #12204f;
      --retro-title: linear-gradient(90deg, #0a4a9c, #2a8ad4);
      --retro-raised: none;
      --retro-inset: none;
    }

    #gallery-toolbar, #gallery-pathbar, #gallery-folder-sidebar,
    aside[role='dialog'] {
      --text-primary: var(--retro-ink);
      --text-secondary: var(--retro-ink);
      --text-muted: var(--retro-muted);
      --input-bg: var(--retro-face);
      --input-border: var(--retro-edge);
      --accent: #234e7a;
      --accent-contrast: #fff;
      --surface-bg-image: none;
      color: var(--retro-ink);
      background: var(--retro-face);
      font-family: Tahoma, 'MS Sans Serif', sans-serif;
    }
    #gallery-toolbar {
      position: relative;
      min-height: 92px;
      padding: 40px var(--header-inline-pad) 10px;
      gap: 10px;
      overflow: visible;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
    }
    #gallery-toolbar::before {
      content: '';
      position: absolute;
      inset: 3px 3px auto;
      height: 28px;
      background: var(--retro-title);
      pointer-events: none;
    }
    #gallery-brand {
      position: absolute;
      top: 3px; left: 9px;
      height: 28px;
      gap: 7px;
      color: #fff;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0;
    }
    #gallery-brand > span:first-child {
      width: 18px; height: 18px;
      font-size: 12px;
      border: 1px solid #314a58;
      border-radius: 0;
      background: linear-gradient(135deg, #a8d7cc, #437aa1);
      color: #fff;
      box-shadow: inset 1px 1px #e2f2d9, 1px 1px var(--retro-edge);
    }
    #gallery-toolbar [data-ui='button'], #gallery-pathbar [data-ui='button'] {
      font-size: 12px;
      font-weight: 400;
    }
    &[data-theme-mode='dark'] #gallery-pathbar { --accent: #bdd9ee; }
    #gallery-toolbar input {
      color: var(--retro-ink);
      background: var(--retro-paper);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-inset);
    }
    #gallery-toolbar input::placeholder { color: var(--retro-muted); }
    --folder-header-rail-height: 42px;
    #gallery-pathbar {
      min-height: 42px;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
    }
    main {
      background-color: var(--retro-desktop);
      background-image:
        linear-gradient(160deg, #4b8d88, #2f6c70);
      background-size: auto;
      box-shadow: inset 2px 2px 0 #193a3c80;
    }
    #gallery-folder-sidebar {
      padding: 12px 10px;
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-raised);
      background-image: none;
    }
    #gallery-folder-sidebar [role='tree'] {
      min-height: 240px;
      padding: 10px 6px 18px;
      background: var(--retro-paper);
      border: 1px solid var(--retro-edge);
      box-shadow: var(--retro-inset);
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 32px;
      padding: 6px;
      border: 1px solid transparent;
      border-radius: 0;
      color: var(--retro-ink);
      font-size: 12px;
      gap: 5px;
      transition: none;
    }
    #gallery-folder-sidebar [role='treeitem'] svg {
      color: #9b711c;
      fill: #ebc764;
      filter: drop-shadow(1px 1px 0 #0002);
    }
    #gallery-folder-sidebar [role='treeitem'] button svg { fill: none; color: var(--retro-muted); }
    #gallery-folder-sidebar [role='treeitem']:hover { background: var(--retro-face); }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: #234e7a;
      color: #fff;
      border: 1px dotted #e7eff4;
      box-shadow: none;
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] > span:last-child { color: #fff; }
    #gallery-folder-sidebar [role='treeitem'] > span:nth-child(3) {
      white-space: normal;
      overflow-wrap: anywhere;
      line-height: 1.4;
    }
    [data-gap] {
      background: var(--retro-face);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-raised), 3px 4px 0 #15343466;
      transition: none;
    }
    [data-gap]:not([data-gap='none']) {
      display: flex; flex-direction: column; aspect-ratio: auto;
      padding: 3px;
    }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative; inset: auto; aspect-ratio: 1; order: 2;
      margin-top: 3px;
      border: 1px solid var(--retro-edge);
      border-radius: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: relative; order: 1; margin: 0; padding: 6px 8px;
      background: var(--retro-title);
      text-shadow: none;
      border: 0;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div {
      color: #fff; font: 11px Tahoma, sans-serif;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div { opacity: .75; margin-top: 3px; }
    [data-gap][data-selected='true'] {
      outline: 2px solid #f2d476;
      outline-offset: 2px;
      box-shadow: var(--retro-raised), 3px 4px 0 #15343466;
    }
    aside[role='dialog'] {
      border: 2px solid var(--retro-edge);
    }
    aside[role='dialog'][data-open='true'] {
      box-shadow: var(--retro-raised), -4px 0 0 #0003;
    }
    aside[role='dialog'] h2 {
      padding: 6px 10px;
      background: var(--retro-title);
      color: #fff;
      font: bold 14px Tahoma, sans-serif;
      letter-spacing: 0;
    }
    [data-gap]:not([data-gap='none']) {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto;
    }
    [data-gap]:not([data-gap='none']) [data-caption] { grid-area: 1 / 1; }
    [data-gap]:not([data-gap='none']) > div:first-of-type { grid-area: 2 / 1; }
    [data-gap] > div:nth-of-type(2) { z-index: 2; }
    [data-gap]:not([data-gap='none']) > div:nth-of-type(2) {
      position: relative;
      inset: auto;
      grid-area: 2 / 1;
      align-self: stretch;
      min-height: 0;
    }
    &[data-theme-mode='light'] {
      [role='treeitem']:focus-visible {
        outline: 1px dotted #252723;
        outline-offset: -4px;
      }
      aside[role='dialog'] {
        background: var(--retro-face);
        border: 2px solid var(--retro-edge);
        box-shadow: var(--retro-raised);
        backdrop-filter: none;
      }
      aside[role='dialog'] h2 { background: transparent; margin: 0; padding: 3px 6px; }
      aside[role='dialog'] input[type='range'] {
        appearance: none;
        height: 5px;
        background: var(--retro-face);
        border: 1px solid var(--retro-edge);
        box-shadow: var(--retro-inset);
        border-radius: 0;
      }
      aside[role='dialog'] input[type='range']::-webkit-slider-thumb {
        appearance: none;
        width: 12px; height: 22px;
        border: 1px solid var(--retro-edge);
        border-radius: 0;
        background: var(--retro-face);
        box-shadow: var(--retro-raised);
      }
      aside[role='dialog'] input[type='range']::-moz-range-thumb {
        width: 12px; height: 22px;
        border: 1px solid var(--retro-edge);
        border-radius: 0;
        background: var(--retro-face);
        box-shadow: var(--retro-raised);
      }
    }
    /* FAR-inspired console palette, with actual gallery controls and labels. */
    &[data-theme-mode='dark'] {
      --far-font: ui-monospace, Menlo, 'Cascadia Mono', 'Lucida Console', Consolas, monospace;
      #gallery-toolbar, #gallery-pathbar, #gallery-folder-sidebar,
      main, aside[role='dialog'], button, input {
        font-family: var(--far-font);
        text-shadow: none;
      }
      #gallery-toolbar {
        min-height: 86px;
        padding-top: 34px;
        border: 1px solid #3a5f94;
        box-shadow: none;
      }
      #gallery-toolbar::before {
        background: #1f5f74;
        height: 24px;
      }
      #gallery-brand { height: 24px; color: #f2dd7c; font: bold 13px var(--far-font); }
      #gallery-brand > span:first-child {
        background: #12204f;
        border: 1px solid #9fe3ea;
        color: #9fe3ea;
        box-shadow: none;
      }
      #gallery-toolbar [data-ui='button'], #gallery-pathbar [data-ui='button'] {
        font-family: var(--far-font);
      }
      #gallery-toolbar input {
        color: #f2dd7c;
        background: #12204f;
        border: 1px solid #3a5f94;
        box-shadow: none;
      }
      #gallery-pathbar {
        --accent: #9fe3ea;
        background: #12204f;
        border: 1px solid #3a5f94;
        box-shadow: none;
      }
      main {
        background: #0a1330;
        border: 1px solid #3a5f94;
        border-top: 0;
        box-shadow: none;
      }
      #gallery-folder-sidebar {
        border: 1px solid #3a5f94;
        padding: 10px 6px;
        background: #12204f;
        box-shadow: none;
      }
      #gallery-folder-sidebar [role='tree'] {
        min-height: 0;
        padding: 0;
        border: 0;
        background: #12204f;
        box-shadow: none;
      }
      #gallery-folder-sidebar [role='treeitem'] {
        min-height: 28px;
        padding: 4px 3px;
        font: 13px var(--far-font);
        color: #9fe3ea;
      }
      #gallery-folder-sidebar [role='treeitem'] svg,
      #gallery-folder-sidebar [role='treeitem'] button svg {
        color: #9fe3ea;
        fill: none;
        filter: none;
      }
      #gallery-folder-sidebar [role='treeitem']:hover { background: #22377a; }
      #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
        background: #1f5f74;
        border: 1px solid transparent;
        color: #fff;
        box-shadow: none;
      }
      [data-gap], [data-gap][data-selected='true'] {
        border: 1px solid #3a5f94;
        background: #12204f;
        box-shadow: none;
      }
      [data-gap]:not([data-gap='none']) [data-caption] {
        background: #12204f;
        padding: 5px 6px;
      }
      [data-gap]:not([data-gap='none']) [data-caption] > div {
        color: #9fe3ea;
        font: 12px var(--far-font);
      }
      [data-gap][data-selected='true'] { outline: 1px solid #f2dd7c; }
      [data-gap][data-selected='true'] [data-caption] { background: #1f5f74; }
      [data-gap][data-selected='true'] [data-caption] > div { color: #f2dd7c; }
      aside[role='dialog'] {
        background: #182a60;
        color: #e6f3f5;
        --text-primary: #e6f3f5;
        --text-secondary: #bcd9e0;
        --text-muted: #8fb4c4;
        border: 1px solid #5fa0b4;
        box-shadow: none;
        backdrop-filter: none;
      }
      aside[role='dialog'] h2 {
        background: none;
        text-align: center;
        font: 16px var(--far-font);
      }
      #gallery-lightbox {
        background: #12204f;
        #lightbox-toolbar {
          border: 1px solid #5fa0b4;
          background: #12204f;
          box-shadow: none;
        }
        #lightbox-toolbar > span { color: #f2dd7c; font: 14px var(--far-font); }
        #lightbox-print { box-shadow: 0 0 0 1px #9fe3ea, 0 0 0 3px #12204f, 0 0 0 4px #3a5f94; }
        #lightbox-filmstrip { background: #12204f; border-top: 1px solid #3a5f94; }
        #slideshow-controls, #lightbox-scrubber {
          background: #1f5f74;
          color: #fff;
          border: 1px solid #5fa0b4;
          box-shadow: none;
          font-family: var(--far-font);
        }
      }
    }
    #gallery-empty [role='region'] {
      width: min(500px, 100%);
      padding: 0 32px 32px;
      gap: 16px;
      background: var(--retro-face);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-raised), 6px 8px 0 #0003;
    }
    #gallery-empty [role='region']::before {
      content: '';
      justify-self: stretch;
      margin: 3px -29px 16px;
      height: 24px;
      background: var(--retro-title);
    }
    #empty-gallery-mark {
      width: 56px; height: 56px;
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      background: var(--retro-paper);
      color: var(--accent);
      font-size: 30px;
      box-shadow: var(--retro-inset);
    }
    #empty-gallery-title { font-size: 22px; letter-spacing: -.01em; }
    #empty-gallery-description { font-size: 13px; }
    #gallery-empty button { min-height: 36px; padding: 8px 24px; font-size: 13px; }
    @media (max-width: 600px) {
      --header-inline-pad: 8px;
      #gallery-toolbar { padding: 38px var(--header-inline-pad) 8px; }
    }
  }
`

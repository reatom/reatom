/** Contact-sheet and photographer's desk art direction for Polaroid. */
export const polaroidDetailsCss = `
  &[data-theme-pack='polaroid'] {
    --polaroid-hand: 'Bradley Hand', 'Segoe Print', 'Ink Free', cursive;
    --polaroid-ink: #31261c;
    --polaroid-coral: #c8443a;
    --polaroid-blue: #426f97;
    --polaroid-paper: #fffaf2;
    --polaroid-tape: rgba(235, 202, 139, 0.9);
    --polaroid-desk: radial-gradient(ellipse at 50% 0%, #f3ecdf, transparent 70%), #e3dacb;
    --polaroid-spectrum: linear-gradient(90deg, #4a86ad 0 20%, #5f9b7d 0 40%, #e2b045 0 60%, #dc7f3e 0 80%, #c8443a 0);

    &[data-theme-mode='dark'] {
      --polaroid-desk: radial-gradient(ellipse at 50% 0%, #2b2621, transparent 70%), #1d1a17;

      /* Only the photo prints use ivory stock behind their captions. */
      :is([data-view-mode='list'], [data-view-mode='table']) {
        --card-bg: var(--bg-secondary);
        --card-bg-image: none;
      }
    }

    #gallery-workspace { background: var(--polaroid-desk); }
    main { background: none; }

    #gallery-toolbar {
      min-height: 60px;
      padding-top: 10px;
      padding-bottom: 10px;
      overflow: visible;
      box-shadow: none;
      position: relative;
    }
    #gallery-toolbar::after {
      content: '';
      position: absolute;
      bottom: -2px;
      left: 18px;
      width: 116px;
      height: 3px;
      background: var(--polaroid-spectrum);
      pointer-events: none;
    }
    #gallery-brand {
      color: var(--text-primary);
      font-family: 'Helvetica Neue', Arial, sans-serif;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.05em;
      text-transform: none;
    }
    #gallery-brand > span:first-child {
      width: 34px;
      height: 34px;
      border-radius: 0;
      background: none;
      box-shadow: none;
    }
    #gallery-toolbar input {
      border-color: var(--input-border);
      border-radius: 2px;
      box-shadow: none;
    }
    #gallery-toolbar input:focus { border-color: var(--polaroid-coral); }

    [data-gap] {
      border-color: var(--card-border);
      box-shadow: 0 1px 2px var(--shadow), 0 8px 18px -4px var(--shadow);
      isolation: isolate;
      transition: transform 220ms cubic-bezier(.2, .8, .2, 1), box-shadow 220ms ease;
    }
    [data-gap]:not([data-gap='none']) {
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
      background-color: var(--polaroid-paper);
      background-image: linear-gradient(100deg, rgba(255,255,255,.48), transparent 48%);
    }
    [data-gap]:not([data-gap='none']):hover,
    [data-gap]:not([data-gap='none']):focus-within { box-shadow: 0 18px 32px var(--shadow-strong); }
    [data-gap]:not([data-gap='none'])[data-selected='true'] {
      box-shadow: 0 0 0 2px var(--polaroid-coral), 0 18px 32px var(--shadow-strong);
    }
    [data-gap][data-gap='none']::before,
    [data-gap][data-gap='none']::after { display: none; }
    [data-gap]:not([data-gap='none']) > div:first-of-type {
      position: relative;
      inset: auto;
      aspect-ratio: 1;
      flex-shrink: 0;
      border-radius: 1px;
      box-shadow: inset 0 0 0 1px rgba(49, 38, 28, 0.08);
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      min-height: 44px;
      margin: 0;
      z-index: 2;
      padding: 10px 6px 2px;
      background: transparent;
      color: var(--polaroid-ink);
      text-align: center;
      text-shadow: none;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      color: var(--polaroid-ink);
      font-family: var(--polaroid-hand);
      font-size: 15px;
      font-weight: 400;
      letter-spacing: 0;
      line-height: 1.25;
    }
    [data-gap]:not([data-gap='none']) [data-caption] > div + div {
      color: rgba(49, 38, 28, 0.58);
      font-family: var(--font-ui);
      font-size: 11px;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0;
      margin-top: 2px;
    }
    [data-density='compact'] [data-gap]:not([data-gap='none']) {
      --card-padding: clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(6px, calc(var(--item-size, 220px) * 0.2), 24px);
    }
    [data-density='compact'] [data-gap]:not([data-gap='none']) [data-caption] {
      min-height: 0;
      padding: 5px 4px 1px;
    }
    [data-density='compact'] [data-gap]:not([data-gap='none']) [data-caption] > div:first-child {
      font-size: 13px;
    }
    [data-density='tiny'] [data-gap]:not([data-gap='none']),
    [data-density='micro'] [data-gap]:not([data-gap='none']) {
      --card-padding: clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(2px, calc(var(--item-size, 220px) * 0.055), 9px)
        clamp(6px, calc(var(--item-size, 220px) * 0.2), 24px);
      --card-hover-transform: translateY(-1px);
    }
    [data-density='tiny'] [data-gap] { box-shadow: 0 3px 6px var(--shadow); }
    [data-density='micro'] [data-gap] { box-shadow: 0 1px 3px var(--shadow); }
    [data-density='tiny'] [data-gap]:hover,
    [data-density='tiny'] [data-gap]:focus-within { box-shadow: 0 6px 10px var(--shadow-strong); }
    [data-density='micro'] [data-gap]:hover,
    [data-density='micro'] [data-gap]:focus-within { box-shadow: 0 3px 6px var(--shadow-strong); }
    [data-density='tiny'] [data-gap][data-selected='true'] {
      box-shadow: 0 0 0 2px var(--polaroid-coral), 0 6px 10px var(--shadow-strong);
    }
    [data-density='micro'] [data-gap][data-selected='true'] {
      box-shadow: 0 0 0 2px var(--polaroid-coral), 0 3px 6px var(--shadow-strong);
    }
    #gallery-folder-sidebar {
      padding: 20px 12px;
      background: none;
      backdrop-filter: none;
      box-shadow: none;
    }
    #gallery-folder-sidebar [role='treeitem'] {
      min-height: 34px;
      border-radius: 2px;
    }
    /* The open album is a paper label resting on the desk. */
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] {
      background: var(--polaroid-paper);
      color: var(--polaroid-ink);
      font-weight: 600;
      box-shadow: inset 3px 0 var(--polaroid-coral), 0 1px 2px var(--shadow), 0 6px 14px -6px var(--shadow-strong);
    }
    #gallery-folder-sidebar [role='treeitem'][aria-selected='true'] > :is(button, span:last-child) { color: #7d6a58; }
    aside[role='dialog'] { border-left-color: var(--border); }
    aside[role='dialog'] h2 { font: 26px/1.2 var(--polaroid-hand); }
    aside[role='dialog'] input[type='range'] { accent-color: var(--polaroid-blue); }
    #gallery-pathbar [role='group'][aria-label='Sort by'] {
      gap: 0;

      & > [data-ui='button'] {
        position: relative;
        border-radius: 0;
      }
      & > [data-ui='button'] + [data-ui='button'] {
        margin-left: -1px;
      }
      & > [data-ui='button']:first-child {
        border-radius: 3px 0 0 3px;
      }
      & > [data-ui='button']:last-child {
        border-radius: 0 3px 3px 0;
      }
      & > [data-ui='button']:hover,
      & > [data-ui='button']:focus-visible,
      & > [data-ui='button'][aria-pressed='true'] {
        z-index: 1;
      }
    }

    /* The welcome card is itself a fresh print, with a sunset still developing. */
    #gallery-empty [role='region'] {
      --text-primary: var(--polaroid-ink);
      --text-secondary: #655240;
      width: min(440px, 100%);
      gap: 14px;
      padding: 18px 18px 32px;
      border: 0;
      background: var(--polaroid-paper);
      box-shadow: 0 1px 3px var(--shadow), 0 28px 60px -12px var(--shadow-strong);
      transform: rotate(-.8deg);
    }
    #empty-gallery-mark {
      width: 100%;
      height: clamp(150px, 26vh, 230px);
      margin-bottom: 8px;
      border-radius: 1px;
      background:
        radial-gradient(120% 90% at 18% 122%, #33424d 60%, transparent 60.4%),
        radial-gradient(130% 84% at 88% 124%, #4f6673 60%, transparent 60.4%),
        radial-gradient(circle at 62% 52%, #fff0c9 0 8%, #ffdf9e66 8.6%, transparent 34%),
        linear-gradient(#5d8ba8, #a9b9ae 34%, #efc58c 58%, #dd8a5b 78%);
      box-shadow: inset 0 0 0 1px #31261c1f, inset 0 0 40px #31261c30;
    }
    #empty-gallery-mark svg { display: none; }
    #empty-gallery-title { font: 400 clamp(26px, 5vw, 32px)/1.15 var(--polaroid-hand); letter-spacing: 0; }
    #empty-gallery-description { font-size: 14px; max-width: 340px; }

    #gallery-loupe {
      padding: 10px 10px 24px;
      border: 0;
      border-radius: 2px;
      background-color: var(--polaroid-paper);
      background-image: linear-gradient(100deg, rgba(255,255,255,.48), transparent 48%);
      box-shadow: 0 2px 6px var(--shadow), 0 18px 32px var(--shadow-strong);
      --loupe-tilt: -1deg;

      &[data-placement='below'] { --loupe-tilt: 0.8deg; }
      [data-loupe-image] {
        border-radius: 1px;
        background-color: var(--polaroid-paper);
        box-shadow: inset 0 0 0 1px rgba(49, 38, 28, 0.08);
      }
      [data-loupe-name] {
        color: var(--polaroid-ink);
        font-family: var(--polaroid-hand);
        font-size: 16px;
        font-weight: 400;
        line-height: 1.25;
        text-align: center;
      }
      [data-loupe-meta] {
        color: rgba(49, 38, 28, 0.58);
        font-family: var(--font-ui);
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        text-align: center;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      [data-gap] { transition: none; }
      [data-gap]:hover,
      [data-gap]:focus-within { transform: none !important; }
    }
    @media (max-width: 600px) {
      #gallery-toolbar::after { left: 12px; }
    }
  }
`

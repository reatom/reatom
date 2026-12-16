import {
  crystalChipCss,
  crystalRimCss,
  crystalSurfaceCss,
} from './CrystalMaterial'

const surfaces = `:where(#gallery-toolbar, #gallery-folder-sidebar, #gallery-empty > [role='region'], aside[role='dialog'])`

export const glassDetailsCss = `
  &[data-theme-pack='glass'] {
    color-scheme: light;
    position: relative;
    isolation: isolate;
    --liquid-fill: #f7fbff52;
    --liquid-control: #ffffffcf;
    --liquid-chip-shadow: inset 0 1px 1px #fff, 0 1px 4px #16346629;
    --liquid-solid: #edf4ff;
    --folder-toggle-bg: var(--liquid-control);
    --chrome-end-inset: 12px;
    --header-inline-pad: 18px;
    --panel-end-gap: 12px;
    &[data-theme-mode='dark'] {
      color-scheme: dark;
      --liquid-fill: #0c193c70;
      --liquid-control: #c1e0ff36;
      --liquid-chip-shadow: inset 0 1px 1px #edfbff4d, 0 2px 5px #05153540;
      --liquid-solid: #17233c;
    }

    ${surfaces} {
      ${crystalSurfaceCss}
      &::after { ${crystalRimCss} }
    }
    &[data-glass-refraction='true'] ${surfaces} {
      backdrop-filter: blur(var(--frost, 5px)) saturate(1.25) var(--glass-optics, blur(12px));
    }

    #gallery-toolbar {
      position: relative;
      margin: 12px 12px 0;
      padding: 10px var(--header-inline-pad);
      min-height: 66px;
      border-radius: 32px;
      flex-wrap: wrap;
      gap: 8px;
      overflow: visible;
      input {
        border-radius: 999px;
        min-height: 36px;
        width: clamp(155px, 16vw, 260px);
        padding-left: 34px;
        font-weight: 500;
        box-shadow: inset 0 1px 3px #10275112;
      }
      [data-ui='button'] { min-height: 36px; }
      [data-ui-size='icon'] { width: 36px; height: 36px; }
    }
    #gallery-brand {
      font-size: 20px; font-weight: 650; letter-spacing: -.6px; gap: 7px;
      > span:first-child {
        background: transparent; color: var(--text-primary); box-shadow: none;
        width: 24px; height: 24px; font-size: 25px;
      }
    }
    #gallery-toolbar [role='group'], #gallery-pathbar [role='group'] {
      padding: 3px; gap: 2px; border-radius: 24px;
      background: var(--input-bg);
      box-shadow: inset 0 1px 3px #0e25451a;
    }
    #gallery-workspace {
      position: relative;
      gap: 8px;
      margin: 12px;
      overflow: visible;
      min-height: 0;
    }
    #gallery-loupe {
      -webkit-backdrop-filter: var(--panel-backdrop-filter);
      backdrop-filter: var(--panel-backdrop-filter);
    }
    #gallery-folder-sidebar {
      border-radius: 26px;
      padding: 12px;
      [role='treeitem'] {
        padding: 10px 12px;
        border-radius: 18px;
        &[data-selected='true'] { ${crystalChipCss} }
        svg { color: var(--accent); }
      }
    }
    #gallery-pathbar {
      padding: 0 6px 8px 18px;
      border: 0;
      background: none;
      gap: 6px;
      flex-wrap: wrap;
      > div:last-child { flex-wrap: nowrap; }
      [data-ui='button'] { min-height: 28px; padding: 5px 10px; }
    }
    #gallery-main {
      padding: 4px 4px 8px;
      background: transparent;
      /* Keep alpha in thumbnails independent of the wallpaper. */
      --input-bg: light-dark(#eeeef0, #262629);
    }

    #gallery-empty {
      height: auto;
      min-height: 100%;
      padding: 24px 8px;
      &::before, &::after { display: none; }
    }
    #gallery-empty > [role='region'] {
      --frost: 10px;
      width: min(510px, 100%);
      padding: clamp(24px, 5vw, 46px) clamp(20px, 4vw, 40px);
      gap: 16px;
      &::before { display: none; }
    }
    #empty-gallery-mark {
      width: 76px; height: 76px;
      border-radius: 22px;
      color: white;
      background: radial-gradient(ellipse at 12% 0%, #59e1fa, transparent 64%),
        linear-gradient(145deg, #0089ff, #235ce3 65%, #8752f3);
      box-shadow: inset 0 2px 3px #ffffff80, inset 0 -2px 4px #1e2d9e33, 0 10px 22px -6px #0041be59;
      margin-bottom: 6px;
    }
    #empty-gallery-title { font-size: clamp(26px, 4vw, 32px); font-weight: 650; letter-spacing: -.035em; }
    #empty-gallery-description { font-size: 16px; max-width: 370px; line-height: 1.5; text-wrap: balance; margin-bottom: 8px; }

    [data-gap] {
      border-radius: clamp(4px, calc(var(--item-size, 220px) * 0.073), 16px);
      padding: 0; border: 0;
    }
    [data-gap][data-gap='none'] { border-radius: 0; }
    [data-gap] > div:first-of-type { border-radius: inherit; }
    [data-gap] [data-caption] {
      padding: 28px 12px 10px;
      border-radius: 0;
      background: linear-gradient(transparent, #030c21b8);
    }
    [data-gap] [data-caption] > div { color: #fff; text-shadow: 0 1px 3px #0008; }

    aside[role='dialog'] {
      --frost: 16px;
      position: fixed;
      top: 12px; right: 12px; bottom: 12px; height: auto;
      max-width: calc(100vw - 24px);
      border-radius: 30px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      padding: 10px;
      box-shadow: var(--glass-lens-shadow);
      --liquid-fill: color-mix(in srgb, var(--liquid-solid) 76%, transparent);
    }
    aside[role='dialog']:not([data-open='true']) { box-shadow: none; }
    input:is([type='search'], [type='number']):focus {
      border-color: var(--focus-ring);
      outline: 2px solid var(--focus-ring);
      outline-offset: 2px;
    }
    aside[aria-label='Filters'] {
      border-radius: 26px;
      bottom: auto;
      max-height: calc(100dvh - 24px);
    }
    aside[aria-label='Filters'] input:is([type='search'], [type='number']) {
      min-width: 0;
      min-height: 36px;
      border-radius: 12px;
    }
    aside[aria-label='Filters'] input[type='checkbox'] { accent-color: var(--accent); }

    @media (1080px < width <= 1370px) {
      &:has(aside[data-open='true']) #gallery-toolbar {
        padding-inline: 12px;
        gap: 6px;
        > div:empty { display: none; }
        > div:has(input) { margin-left: auto; }
        input { width: 155px; }
      }
    }
    /* On narrow screens the panel floats over the workspace. */
    @media (max-width: 1080px) {
      --header-inline-pad: 12px;
      #gallery-toolbar > div:empty { display: none; }
      #gallery-toolbar { justify-content: space-between; gap: 6px; }
      #gallery-toolbar, #gallery-workspace { margin-right: 12px !important; }
    }
    @media (max-width: 760px) {
      #gallery-toolbar {
        border-radius: 24px;
        > div:has(input) { order: 2; flex: 1 0 100%; }
        > div:has(input) > div, input { width: 100%; }
      }
      #gallery-workspace { flex-direction: column; }
      #gallery-workspace > div:has(> #gallery-folder-sidebar) {
        height: auto;
        max-height: 24%;
        flex-shrink: 0;
        --sidebar-width: 100%;
      }
      #gallery-folder-sidebar {
        padding: 6px;
        border-radius: 22px;
        &:not([data-open='true']) { display: none; }
        [role='treeitem'] { padding: 8px 12px; }
        ~ [data-ui] { left: 4px; top: calc(100% + 8px); }
      }
      #gallery-pathbar {
        padding-right: 0;
        > div:last-child { margin-left: -18px; gap: 2px; }
        [role='group'] { flex-wrap: nowrap; }
        [data-ui='button'] { padding-inline: clamp(4px, 2vw, 10px); }
      }
    }
    @media (max-width: 480px) {
      #gallery-toolbar [data-ui-size='icon'] { width: 32px; height: 32px; min-height: 32px; }
      #gallery-toolbar > div { flex-wrap: wrap; max-width: 100%; }
      #gallery-toolbar > [role='group'], #gallery-toolbar > div:last-child { order: 1; }
      #gallery-brand { font-size: 18px; }
    }
    @media (max-width: 375px) {
      #gallery-toolbar > div:first-child { gap: 4px; }
      #gallery-toolbar [data-ui-size='md'] { padding-inline: 8px; }
      #gallery-brand { gap: 4px; font-size: 16px; }
      #gallery-brand > span:first-child { width: 20px; font-size: 20px; }
    }
    @media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
      &, &[data-theme-mode='dark'] {
        background-image: none;
        --liquid-fill: var(--liquid-solid);
        --liquid-control: var(--bg-tertiary);
      }
      #gallery-loupe,
      ${surfaces} {
        background: var(--liquid-solid);
        -webkit-backdrop-filter: none; backdrop-filter: none !important;
        &::after { display: none; }
      }
      [data-gap] [data-caption] { background: #17233c; }
    }
    @media (prefers-contrast: more), (forced-colors: active) {
      &, &[data-theme-mode='dark'] {
        --liquid-chip-shadow: inset 0 0 0 2px var(--text-primary);
      }
      ${surfaces}, [data-gap] [data-caption] {
        background: Canvas; color: CanvasText; border-color: CanvasText;
      }
      [data-gap] [data-caption] > div { color: CanvasText; text-shadow: none; }
      input:focus-visible, input:is([type='search'], [type='number']):focus {
        outline: 2px solid Highlight;
        outline-offset: 3px;
      }
    }
    @supports not (backdrop-filter: blur(1px)) {
      ${surfaces} { background: var(--liquid-solid); }
      [data-gap] [data-caption] { background: #17233c; }
    }
  }
`

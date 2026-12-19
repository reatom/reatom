import { crystalRimCss, crystalSurfaceCss } from './CrystalMaterial'

/** Carry each theme's materials into the full-size image viewer. */
export const themeViewerCss = `
  &[data-theme-pack='glass'] #gallery-lightbox {
    background: light-dark(#e1e3e6, #191b1f);
    /* The photo stage narrows for Details, but its backdrop spans the window. */
    &::before {
      content: '';
      position: absolute;
      inset: 0 calc(-1 * var(--lightbox-aside)) 0 100%;
      background: inherit;
      z-index: -1;
    }
    --liquid-fill: color-mix(in srgb, var(--liquid-solid) 68%, transparent);
    /* Filter the host's backdrop before its own border/shadow are painted.
       A filtered pseudo-element can sample the host's rim at opacity: 1;
       ancestor opacity during fading then changes that backdrop root. */
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber) {
      ${crystalSurfaceCss}
      border-radius: 28px;
      color: var(--text-primary);
    }
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber)::after { ${crystalRimCss} }
    #lightbox-toolbar {
      inset: 16px 20px auto;
      padding: 8px 12px 8px 20px;
      gap: 8px;
      > span { color: inherit; font: 600 13px var(--font-ui); font-variant-numeric: tabular-nums; white-space: nowrap; }
      > div { flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
    }
    :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber, #gallery-lightbox > [data-ui]) input:focus-visible {
      outline: 2px solid #0867d5;
      outline-offset: 2px;
      box-shadow: 0 0 0 2px #fff;
    }
    > [data-ui] {
      border-radius: 50%;
      width: 60px; height: 60px;
    }
    #lightbox-filmstrip {
      left: 50%; right: auto; bottom: 12px;
      justify-content: safe center;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      padding: 8px 16px;
      &::-webkit-scrollbar-track { margin-inline: 24px; }
      &::-webkit-scrollbar-thumb {
        border-block: 2px solid transparent;
        background-clip: padding-box;
      }
    }
    #lightbox-stage { padding-bottom: 172px; }
    #slideshow-controls { bottom: 92px; padding: 10px 16px; }
    #lightbox-scrubber { bottom: 92px; padding: 14px 20px; gap: 8px; }
    @container viewer (max-width: 1000px) {
      #lightbox-stage { padding-bottom: 240px; }
      #lightbox-scrubber { bottom: 160px; min-width: 180px; }
    }
  }
  &[data-theme-pack='glass'][data-glass-refraction='true'] #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber, #gallery-lightbox > [data-ui]) {
    backdrop-filter: blur(8px) saturate(1.3) var(--glass-optics, blur(4px));
  }
  @media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
    &[data-theme-pack='glass'] #gallery-lightbox :is(#lightbox-toolbar, #lightbox-filmstrip, #slideshow-controls, #lightbox-scrubber, #gallery-lightbox > [data-ui]) {
      background: var(--liquid-solid);
      -webkit-backdrop-filter: none; backdrop-filter: none !important;
      &::after { display: none; }
    }
  }
  &[data-theme-pack='polaroid'] #gallery-lightbox {
    background: radial-gradient(ellipse at 50% 38%, #514b40, #242521 78%);
    #lightbox-stage { padding: 100px 80px 208px; }
    #lightbox-print {
      position: relative;
      flex-shrink: 0;
      isolation: isolate;
    }
    #lightbox-print::before {
      content: '';
      position: absolute;
      inset: -12px -12px -46px;
      z-index: -1;
      background: linear-gradient(115deg, #fffdf7, #eee6d7);
      border-radius: 2px;
      box-shadow: 0 24px 60px #0008, 0 3px 6px #0005;
      pointer-events: none;
    }
    #lightbox-print::after {
      content: attr(data-caption);
      position: absolute;
      top: 100%; left: 0; right: 0;
      padding-top: 13px;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      color: #534a3c;
      text-align: center;
      font: 16px 'Bradley Hand', 'Segoe Print', cursive;
      pointer-events: none;
    }
    #lightbox-toolbar {
      inset: 16px 20px auto;
      padding: 0;
      background: none;
      border: 0;
    }
    #lightbox-toolbar > span {
      padding: 10px 18px;
      background: #f4ebd8;
      color: #534a3c;
      box-shadow: 2px 3px 8px #0003;
      transform: rotate(-2deg);
      font: 20px 'Bradley Hand', 'Segoe Print', cursive;
    }
    #lightbox-toolbar > div {
      padding: 6px;
      background: #272823;
      border: 1px solid #eee6d733;
      border-radius: 8px;
      box-shadow: 0 4px 12px #0003;
    }
    > [data-ui='button'] {
      border-radius: 50%;
    }
    #lightbox-filmstrip {
      left: 50%; right: auto; bottom: 10px;
      transform: translateX(-50%);
      max-width: calc(100% - 32px);
      justify-content: flex-start;
      gap: 12px; padding: 10px 14px;
      background: transparent;
    }
    #lightbox-filmstrip [data-ui='button'] {
      padding: 4px 4px 12px;
      border-radius: 1px;
    }
    #slideshow-controls, #lightbox-scrubber {
      bottom: 92px;
      padding: 8px 12px;
      background: #272823;
      color: #f4ebd8;
      border: 1px solid #f4ebd833;
      border-radius: 6px;
      box-shadow: 0 4px 12px #0003;
      backdrop-filter: none;
    }
    #lightbox-scrubber { min-width: 180px; }
    @container viewer (max-width: 1000px) {
      #slideshow-controls { left: 20px; transform: none; }
    }
    @container viewer (max-width: 680px) {
      #lightbox-stage { padding-top: 110px; padding-bottom: 260px; }
      #lightbox-toolbar { inset: 12px 12px auto; align-items: flex-start; gap: 12px; }
      #lightbox-toolbar > span { padding: 8px; font-size: 16px; white-space: nowrap; }
      #lightbox-toolbar > div { flex-wrap: wrap; justify-content: flex-end; gap: 2px; }
      #lightbox-toolbar [data-ui='button'] { width: 30px; height: 32px; }
      #slideshow-controls { left: 50%; transform: translateX(-50%); gap: 2px; padding: 6px; }
      #slideshow-controls [role='progressbar'] { width: 28px; }
      #lightbox-scrubber { bottom: 150px; right: 20px; left: 20px; padding: 6px 12px; }
    }
  }
  &[data-theme-pack='retroOs'] #gallery-lightbox {
    background: radial-gradient(ellipse at 50% 40%, #34595a, #142d30);
    #lightbox-toolbar {
      inset: 8px 8px auto;
      background: var(--retro-title);
      border: 3px solid var(--retro-face);
      box-shadow: var(--retro-raised), 3px 3px 0 #0005;
      padding: 6px 10px;
    }
    #lightbox-toolbar > span { font: bold 14px Tahoma, sans-serif; color: #fff; }
    #lightbox-print { box-shadow: 0 0 0 5px var(--retro-face), 0 0 0 6px var(--retro-edge), 8px 10px 0 #0005; }
    #lightbox-filmstrip {
      background: var(--retro-face);
      border-top: 1px solid var(--retro-light);
      padding: 8px 16px;
    }
    #lightbox-filmstrip [data-ui='button'] { border-radius: 0; }
    #slideshow-controls, #lightbox-scrubber {
      bottom: 80px;
      background: var(--retro-face);
      color: var(--retro-ink);
      border: 1px solid var(--retro-edge);
      border-radius: 0;
      box-shadow: var(--retro-raised), 3px 3px 0 #0004;
      backdrop-filter: none;
    }
    @container viewer (max-width: 1000px) {
      #lightbox-scrubber { bottom: 134px; }
    }
  }
  @container viewer (max-width: 600px) {
    &[data-theme-pack='glass'] #gallery-lightbox {
      #lightbox-toolbar { inset: 8px 8px auto; padding: 8px 10px; }
      #lightbox-toolbar > div { gap: 2px; }
      #lightbox-toolbar [data-ui='button'] { width: 30px; height: 32px; }
      @media (min-height: 501px) {
        #lightbox-stage { padding-inline: 12px; }
        > [data-ui='button'] { top: auto; bottom: 174px; transform: none; }
        #lightbox-scrubber {
          inset-inline: max(68px, (100% - 280px) / 2);
          min-width: 0;
          input { min-width: 0; width: 100%; }
        }
      }
      #slideshow-controls { gap: 2px; padding: 8px; }
      #slideshow-controls [role='progressbar'] { width: 32px; }
      #slideshow-controls [data-ui='button'] { padding-inline: 7px; }
    }
    &[data-theme-pack='glass'] #gallery-lightbox > [data-ui='button'] { width: 44px; height: 44px; }
  }

  /* Short screens have room for a single row of playback controls. */
  @media (max-height: 500px) and (min-width: 500px) {
    &[data-theme-pack] #gallery-lightbox[role='dialog'] {
      #lightbox-toolbar {
        padding: 4px 10px;
        top: 4px;
        > div { gap: 2px; }
        [data-ui='button'] { width: 32px; height: 32px; }
      }
      #lightbox-stage { padding-block: 66px 116px; }
      > [data-ui='button'] { top: calc(50% - 25px); }
      #lightbox-filmstrip {
        bottom: 0;
        padding-block: 4px;
        [data-ui='button'] { padding: 2px; }
        img { width: 48px; height: 32px; }
      }
      #slideshow-controls {
        bottom: 54px;
        left: 12px;
        transform: none;
        gap: 3px;
        padding: 4px 6px;
        [data-ui='button'] { padding-inline: 5px; }
        [role='progressbar'] { width: 32px; }
      }
      #lightbox-scrubber {
        inset: auto 12px 54px auto;
        padding: 4px 10px;
        gap: 2px;
        min-width: 164px;
      }
    }
    &[data-theme-pack='polaroid'] #gallery-lightbox[role='dialog'] {
      #lightbox-stage { padding-block: 76px 156px; }
    }
  }
`

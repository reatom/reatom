// One panoramic cutout. The page supplies the ink so the ridges recede in both modes.
const foothills = encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 300" preserveAspectRatio="none">
    <defs>
      <path id="fir" d="M0 0 -7 25 -4 23 -12 43 -7 41 -17 64 -11 61 -21 83 -3 80 -2 100 2 100 3 80 21 83 11 61 17 64 7 41 12 43 4 23 7 25Z"/>
    </defs>
    <path opacity=".13" d="M0 86 178 114 254 109 367 160 465 137 527 153 614 125 670 141 808 80 855 92 892 84 950 110 984 104 1170 170 1440 50V300H0Z"/>
    <path opacity=".25" d="M0 176 225 112 273 124 369 105 514 174 597 188 738 226 846 174 931 162 1065 102 1107 110 1233 57 1440 145V300H0Z"/>
    <path opacity=".44" d="M0 66Q166 101 287 168T611 247L770 269Q982 181 1066 177T1440 66V300H0Z"/>
    <g opacity=".76">
      <path d="M0 152Q167 157 336 234T746 281Q947 276 1113 224T1440 144V300H0Z"/>
      <use href="#fir" transform="translate(24 61) scale(1.3)"/>
      <use href="#fir" x="68" y="94"/>
      <use href="#fir" transform="translate(111 29) scale(1.8)"/>
      <use href="#fir" x="148" y="100"/>
      <use href="#fir" transform="translate(182 134) scale(.8)"/>
      <use href="#fir" transform="translate(247 162) scale(.6)"/>
      <use href="#fir" transform="translate(1190 167) scale(.6)"/>
      <use href="#fir" x="1284" y="104"/>
      <use href="#fir" transform="translate(1322 67) scale(1.3)"/>
      <use href="#fir" transform="translate(1360 109) scale(.8)"/>
      <use href="#fir" transform="translate(1412 8) scale(1.9)"/>
    </g>
  </svg>`)

export const plumGroveDetailsCss = `
  &[data-theme-pack='plum'], &[data-theme-pack='grove'] {
    accent-color: var(--accent);
    main:has(#empty-gallery-title) { padding: 0; }
    #gallery-brand { margin-right: 6px; }
    [data-gap='none'] > div:first-child { border-radius: 0; }
    header, aside:not([role='dialog']) { box-shadow: none; }
    [data-gap] [data-caption] {
      background: linear-gradient(transparent, #080a0b99 50%, #07060bd9);
      padding-top: 42px;
    }
    [data-caption] [data-caption-size] { color: white; }
    [aria-labelledby='empty-gallery-title'] {
      box-shadow: none;
      border: none;
      background: none;
      padding: 0;
    }
  }

  &[data-theme-pack='plum'] {
    --overlay-control-radius: 50%;
    [role='treeitem'][data-selected='true'] {
      color: var(--accent);
      background: var(--bg-elevated);
    }
    [data-gap]:not([data-gap='none']) {
      padding: 5px;
      display: flex;
      flex-direction: column;
      aspect-ratio: auto;
    }
    [data-gap]:not([data-gap='none']) > div:first-child {
      position: relative;
      aspect-ratio: 1;
    }
    [data-gap]:not([data-gap='none']) [data-caption] {
      position: static;
      background: none;
      padding: 9px 7px 6px;
    }
    :is([data-density='micro'], [data-density='tiny']) [data-gap]:not([data-gap='none']) {
      padding: 2px;
      border-radius: 9px;
    }
    :is([data-density='micro'], [data-density='tiny']) [data-gap]:not([data-gap='none']) > div:first-child {
      border-radius: 6px;
    }
    [data-caption] [data-caption-name] { color: var(--text-primary); font-weight: 600; }
    [data-caption] [data-caption-size] { color: var(--text-muted); }
    [data-gap='none'] [data-caption] > div { color: white; }
    [data-selected='true'][data-gap] { background-color: var(--active-bg); }
    #gallery-brand > span:first-child { border-radius: 9px 9px 9px 2px; }
    #gallery-empty {
      background: radial-gradient(ellipse at 50% 35%, var(--bg-secondary), transparent 68%);
    }
    [aria-labelledby='empty-gallery-title'] { overflow: visible; isolation: isolate; }
    #empty-gallery-mark {
      margin: 24px;
      z-index: auto;
      position: relative;
      border-radius: 23px 23px 23px 6px;
      background: linear-gradient(145deg,#ee6ba6,#ae104c);
      color: white;
      box-shadow: 0 8px 20px #ae104c30, inset 0 1px #ffffff66;
    }
    #empty-gallery-mark::before, #empty-gallery-mark::after {
      content: '';
      position: absolute;
      width: 58px;
      height: 58px;
      border-radius: 18px 18px 5px 18px;
      border: 1px solid var(--border);
      background: radial-gradient(circle, var(--border-strong) 2px, transparent 3px) center / 10px 100% repeat-x,
        var(--bg-elevated);
      z-index: -1;
      box-shadow: 0 5px 12px var(--shadow);
      transform: translate(-52px, 8px) rotate(-13deg);
    }
    #empty-gallery-mark::after {
      background: var(--active-bg);
      transform: translate(51px, -7px) rotate(13deg);
    }
    #empty-gallery-title { letter-spacing: -.05em; }
  }

  &[data-theme-pack='grove'] {
    --grove-serif: Georgia, 'Times New Roman', serif;
    --sidebar-width: 216px;
    --header-inline-pad: 22px;
    #gallery-brand, aside h2, #empty-gallery-title {
      font-family: var(--grove-serif);
      font-weight: 400;
      letter-spacing: -.035em;
    }
    #gallery-brand { font-size: 24px; }
    aside[role='dialog'] h2 { font-size: 22px; }
    [data-view-mode='list'] [data-selected] > div:last-of-type > div:first-child {
      font: 17px var(--grove-serif);
    }
    [role='treeitem'][data-selected='true'] {
      color: var(--accent);
      background: var(--active-bg);
      box-shadow: inset 2px 0 var(--accent);
    }
    [data-density='comfortable'] [data-gap]:not([data-gap='none']) {
      aspect-ratio: 4 / 3;
      border: none;
    }
    [data-caption-name] { font-family: var(--grove-serif); font-size: 15px; }
    #gallery-empty {
      position: relative;
      padding-bottom: max(48px, 14vh);
    }
    #gallery-empty::before {
      content: '';
      position: absolute;
      inset: auto 0 0;
      height: min(34vh, 26vw, 360px);
      background: var(--accent);
      mask: url("data:image/svg+xml,${foothills}") center bottom / 100% 100% no-repeat;
      pointer-events: none;
    }
    &[data-theme-mode='dark'] #gallery-empty::before {
      background: linear-gradient(#70cca2, #35755c);
    }
    #empty-gallery-mark { display: none; }
    #empty-gallery-title { font-size: clamp(36px,5vw,54px); }
  }
`

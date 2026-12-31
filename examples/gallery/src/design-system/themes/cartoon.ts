import type { ControlThemeOverrides } from '../themeTypes'

const dashedFocus = {
  style: 'dashed' as const,
  offset: '4px',
  width: '2px',
  color: 'var(--text-primary)',
}

const viewerInk = {
  rest: {
    foreground: '#17130f',
    background: '#fffaf0',
    border: '#17130f',
    shadow: '2px 3px 0 #07070b',
  },
  hover: {
    foreground: '#17130f',
    background: '#ffefc2',
    border: '#17130f',
    shadow: '2px 3px 0 #07070b',
  },
  press: {
    foreground: '#17130f',
    background: '#ffe08a',
    border: '#17130f',
    shadow: '1px 2px 0 #07070b',
  },
  selected: {
    foreground: '#17130f',
    background: '#ffd02e',
    border: '#17130f',
    shadow: '2px 3px 0 #07070b',
  },
  selectedHover: {
    foreground: '#17130f',
    background: '#ffdf70',
    border: '#17130f',
    shadow: '2px 3px 0 #07070b',
  },
  selectedPress: {
    foreground: '#17130f',
    background: '#efbb0a',
    border: '#17130f',
    shadow: 'none',
  },
  disabled: {
    foreground: '#6a6155',
    background: '#efe3c8',
    border: '#17130f',
    shadow: 'none',
  },
  focus: dashedFocus,
}

const overlayInk = {
  rest: {
    foreground: '#17130f',
    background: '#fffaf0',
    border: '#17130f',
    shadow: '2px 2px 0 #17130f',
  },
  hover: {
    foreground: '#17130f',
    background: '#ffefc2',
    border: '#17130f',
    shadow: '2px 2px 0 #17130f',
  },
  press: {
    foreground: '#17130f',
    background: '#ffe08a',
    border: '#17130f',
    shadow: '1px 1px 0 #17130f',
  },
  selected: viewerInk.selected,
  selectedHover: viewerInk.selectedHover,
  selectedPress: viewerInk.selectedPress,
}

export const cartoonControlOverrides = {
  app: {
    action: { focus: dashedFocus },
    quiet: {
      focus: dashedFocus,
      rest: {
        background: 'transparent',
        border: 'transparent',
      },
      hover: {
        background:
          'color-mix(in srgb, var(--text-primary) 10%, var(--input-bg))',
        border: 'var(--text-primary)',
      },
      selected: viewerInk.selected,
      selectedHover: viewerInk.selectedHover,
      selectedPress: viewerInk.selectedPress,
    },
    choice: {
      focus: dashedFocus,
      selected: viewerInk.selected,
      selectedHover: viewerInk.selectedHover,
      selectedPress: viewerInk.selectedPress,
    },
    switch: {
      focus: dashedFocus,
      selected: viewerInk.selected,
      selectedHover: viewerInk.selectedHover,
      selectedPress: viewerInk.selectedPress,
      switch: { knobChecked: '#17130f' },
      hover: {
        background:
          'color-mix(in srgb, var(--text-primary) 18%, var(--bg-tertiary))',
        border: 'var(--text-primary)',
      },
    },
  },
  viewer: {
    action: viewerInk,
    quiet: viewerInk,
    choice: viewerInk,
    switch: {
      ...viewerInk,
      switch: {
        knob: '#17130f',
        knobChecked: '#17130f',
      },
    },
  },
  overlay: overlayInk,
} satisfies ControlThemeOverrides

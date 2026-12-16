import type { ControlThemeOverrides } from '../themeTypes'

const focus = {
  color: 'var(--focus-ring)',
  width: '2px',
  offset: '2px',
  style: 'solid' as const,
}

const pill = { radius: '999px' }
const smallType = { fontSize: '11px', fontWeight: '500' }
const chip = {
  foreground: 'var(--text-primary)',
  background: 'var(--liquid-control)',
  border: 'transparent',
  shadow: 'var(--liquid-chip-shadow)',
}

const quiet = {
  geometry: pill,
  focus,
  rest: {
    foreground: 'var(--text-primary)',
    background: 'transparent',
    border: 'transparent',
    shadow: 'none',
  },
  hover: { background: 'var(--hover-bg)', border: 'transparent' },
  press: {
    background: 'var(--active-bg)',
    border: 'transparent',
    shadow: 'inset 0 1px 3px #001c4020',
  },
  selected: chip,
  selectedHover: {
    ...chip,
    background: 'color-mix(in srgb, var(--liquid-control) 90%, white)',
  },
  selectedPress: {
    ...chip,
    background: 'var(--active-bg)',
    shadow: 'inset 0 1px 3px #001c4020',
  },
}

const viewer = {
  ...quiet,
  typography: smallType,
  rest: {
    ...quiet.rest,
    background: 'var(--viewer-bg)',
    border: 'var(--viewer-border)',
  },
  hover: { ...quiet.hover, background: 'var(--viewer-bg-hover)' },
  press: { ...quiet.press, foreground: 'var(--text-primary)' },
}

const shine = 'linear-gradient(180deg, #ffffff1a, transparent 70%)'
const raised = 'inset 0 1px 1px #ffffff59, 0 2px 6px #00266926'
const overlay = {
  foreground: '#fff',
  background: '#07162b99',
  border: '#ffffff52',
  shadow: raised,
  image: shine,
}
const checked = { ...overlay, background: '#005bc4' }

export const glassControlOverrides = {
  app: {
    action: {
      focus,
      geometry: pill,
      rest: { shadow: raised, image: shine },
      hover: {
        shadow: 'inset 0 1px 1px #ffffff80, 0 3px 9px #00266940',
        image: shine,
      },
      press: { shadow: 'inset 0 2px 4px #00194040' },
    },
    quiet,
    choice: { ...quiet, typography: smallType },
    switch: {
      focus,
      switch: { knob: '#fff', knobChecked: '#fff' },
      rest: { background: '#7085a459', shadow: 'inset 0 1px 3px #001b3a26' },
      hover: { background: '#7085a480' },
      press: { background: '#7085a49c' },
      selected: { background: '#15834b', border: 'transparent', image: shine },
      selectedHover: {
        background: '#107642',
        border: 'transparent',
        image: shine,
      },
      selectedPress: { background: '#096236', border: 'transparent' },
    },
  },
  viewer: {
    action: viewer,
    quiet: viewer,
    choice: { ...quiet, typography: smallType },
    switch: { focus },
  },
  overlay: {
    rest: overlay,
    hover: { ...overlay, background: '#07162bc4' },
    press: { ...overlay, background: '#07162bd9', shadow: 'none' },
    selected: checked,
    selectedHover: { ...checked, background: '#004ea8' },
    selectedPress: { ...checked, background: '#003c86', shadow: 'none' },
  },
} satisfies ControlThemeOverrides

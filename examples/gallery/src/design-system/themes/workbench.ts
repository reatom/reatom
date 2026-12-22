import type { ControlThemeOverrides } from '../themeTypes'

const ghost = {
  rest: { background: 'transparent', border: 'transparent' },
  hover: { border: 'transparent' },
  press: { border: 'transparent' },
  geometry: { radius: '8px' },
  typography: { fontWeight: '500' },
}

const pressed = {
  foreground: 'var(--text-primary)',
  background: 'var(--active-bg)',
  border: 'transparent',
  shadow: 'none',
}

const segment = {
  ...ghost,
  selected: pressed,
  selectedHover: { ...pressed, background: 'var(--border-strong)' },
  selectedPress: { ...pressed, background: 'var(--border-strong)' },
}

const onPhoto = { foreground: '#ffffff', border: 'transparent' }

export const workbenchControlOverrides = {
  app: {
    action: { geometry: { radius: '8px' }, typography: { fontWeight: '500' } },
    quiet: ghost,
    choice: segment,
    switch: {
      hover: { background: 'var(--border-strong)' },
      press: { background: 'var(--border-strong)' },
    },
  },
  viewer: {
    action: { geometry: { radius: '8px' } },
    quiet: { geometry: { radius: '8px' } },
    choice: { geometry: { radius: '8px' } },
  },
  overlay: { rest: onPhoto, hover: onPhoto, press: onPhoto },
} satisfies ControlThemeOverrides

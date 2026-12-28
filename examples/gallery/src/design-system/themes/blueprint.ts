import type { ControlThemeOverrides } from '../themeTypes'

const line = {
  rest: { background: 'transparent' },
  typography: { fontWeight: '500' },
}

export const blueprintControlOverrides = {
  app: {
    action: { typography: line.typography },
    quiet: line,
    choice: line,
  },
  overlay: {
    rest: {
      background: 'color-mix(in srgb, var(--card-bg) 92%, transparent)',
    },
    hover: {
      background: 'var(--bg-tertiary)',
      border: 'var(--border-strong)',
    },
    press: {
      background: 'var(--card-bg)',
      border: 'var(--border-strong)',
    },
  },
} satisfies ControlThemeOverrides

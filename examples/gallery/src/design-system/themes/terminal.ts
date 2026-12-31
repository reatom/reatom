import type { ControlThemeOverrides } from '../themeTypes'

const plain = {
  rest: { background: 'transparent', border: 'transparent' },
  hover: { border: 'transparent' },
  typography: { fontSize: '12px', fontWeight: '500' },
}

const chip = {
  foreground: 'var(--accent)',
  background: 'var(--bg-primary)',
  border: 'var(--border-strong)',
}

export const terminalControlOverrides = {
  app: {
    action: { typography: plain.typography },
    quiet: plain,
    choice: plain,
  },
  viewer: {
    choice: { typography: plain.typography },
  },
  overlay: {
    rest: chip,
    hover: {
      ...chip,
      background: 'var(--bg-tertiary)',
      border: 'var(--accent)',
    },
    press: {
      ...chip,
      background: 'var(--active-bg)',
      border: 'var(--accent)',
    },
  },
} satisfies ControlThemeOverrides

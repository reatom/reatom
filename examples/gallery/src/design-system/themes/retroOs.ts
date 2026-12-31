import type { ResolvedThemeMode } from '../../types'
import type { ControlThemeOverrides } from '../themeTypes'

const bevelRest = {
  foreground: 'var(--retro-ink, var(--text-primary))',
  background: 'var(--retro-face, var(--input-bg))',
  border: 'var(--retro-edge, var(--border))',
  shadow: 'var(--retro-raised)',
}

const bevelHover = {
  ...bevelRest,
  background:
    'color-mix(in srgb, var(--retro-face, var(--input-bg)) 78%, #ffffff)',
  shadow: 'var(--retro-raised)',
}

const bevelPress = {
  ...bevelRest,
  shadow: 'var(--retro-inset)',
}

const bevelSelected = {
  foreground: '#ffffff',
  background: '#234e7a',
  border: '#234e7a',
  shadow: 'var(--retro-inset)',
}

const bevel = {
  rest: bevelRest,
  hover: bevelHover,
  press: bevelPress,
  selected: bevelSelected,
  selectedHover: {
    ...bevelSelected,
    background: '#1b3d61',
    border: '#1b3d61',
  },
  selectedPress: {
    ...bevelSelected,
    background: '#163250',
    border: '#163250',
    shadow: 'var(--retro-inset)',
  },
  geometry: {
    radius: '0px',
    borderWidth: '1px',
    borderStyle: 'solid',
  },
}

const farRest = {
  foreground: '#d9f1f3',
  background: '#1b2d66',
  border: '#3a5f94',
  shadow: 'none',
}

const farPress = {
  foreground: '#12204f',
  background: '#7fcbd4',
  border: '#7fcbd4',
  shadow: 'none',
}

const farSelected = {
  foreground: '#12204f',
  background: '#9fe3ea',
  border: '#9fe3ea',
  shadow: 'none',
}

const farOverlay = {
  rest: farRest,
  hover: {
    ...farRest,
    background: '#1f6f7a',
    border: '#5fb3bf',
  },
  press: farPress,
  selected: farSelected,
  selectedHover: {
    ...farSelected,
    background: '#c2f0f4',
  },
  selectedPress: farPress,
}

const far = {
  ...farOverlay,
  geometry: {
    radius: '0px',
    borderWidth: '1px',
    borderStyle: 'solid',
  },
}

const bevelOverlay = {
  rest: bevelRest,
  hover: bevelHover,
  press: bevelPress,
  selected: bevelSelected,
  selectedHover: {
    ...bevelSelected,
    background: '#1b3d61',
    border: '#1b3d61',
  },
  selectedPress: {
    ...bevelSelected,
    background: '#163250',
    border: '#163250',
  },
}

export const retroOsControlOverrides = (
  mode: ResolvedThemeMode,
): ControlThemeOverrides => {
  if (mode === 'dark') {
    return {
      app: {
        action: far,
        quiet: far,
        choice: far,
      },
      viewer: {
        action: far,
        quiet: far,
        choice: far,
      },
      overlay: farOverlay,
    }
  }

  return {
    app: {
      action: bevel,
      quiet: bevel,
      choice: bevel,
    },
    viewer: {
      action: bevel,
      quiet: bevel,
      choice: bevel,
    },
    overlay: bevelOverlay,
  }
}

import { getThemeDefinition } from '../../themeDefinitions'
import type { ResolvedThemeMode, ThemePack } from '../../types'
import type {
  ControlTheme,
  ControlThemeOverrides,
  ThemePackMeta,
} from '../themeTypes'
import { bauhausControlOverrides } from './bauhaus'
import { blueprintControlOverrides } from './blueprint'
import { cartoonControlOverrides } from './cartoon'
import { glassControlOverrides } from './glass'
import { minimalControlOverrides } from './minimal'
import { obsidianControlOverrides } from './obsidian'
import { paperControlOverrides } from './paper'
import { polaroidControlOverrides } from './polaroid'
import {
  assertControlTheme,
  controlThemeToCssVars,
  deriveControlTheme,
} from './resolveControlTheme'
import { retroOsControlOverrides } from './retroOs'
import { workbenchControlOverrides } from './workbench'
import { plumControls, groveControls } from './plumGrove'
import { terminalControlOverrides } from './terminal'

export const THEME_PACK_IDS = [
  'blueprint',
  'terminal',
  'paper',
  'polaroid',
  'obsidian',
  'bauhaus',
  'glass',
  'minimal',
  'retroOs',
  'cartoon',
  'workbench',
  'plum',
  'grove',
] as const satisfies readonly ThemePack[]

export const THEME_PACKS: ThemePackMeta[] = [
  {
    value: 'cartoon',
    label: 'Cartoon',
    swatches: ['#ffd02e', '#d43a26', '#17130f'],
  },
  {
    value: 'blueprint',
    label: 'Blueprint',
    swatches: ['#234fa0', '#dbe7fa', '#f4f3ec'],
  },
  {
    value: 'terminal',
    label: 'Terminal',
    swatches: ['#7ee2a0', '#0d1110', '#f6f6f1'],
  },
  {
    value: 'paper',
    label: 'Paper',
    swatches: ['#526f86', '#e8b4bc', '#f7f7f2'],
  },
  {
    value: 'polaroid',
    label: 'Polaroid',
    swatches: ['#d94f45', '#f6ead2', '#5f7ea3'],
  },
  {
    value: 'obsidian',
    label: 'Obsidian',
    swatches: ['#0b0c10', '#51435f', '#c6bfd8'],
  },
  {
    value: 'bauhaus',
    label: 'Bauhaus',
    swatches: ['#c63c2b', '#e8bb35', '#254bbc'],
  },
  {
    value: 'glass',
    label: 'Glass',
    swatches: ['#93deef', '#a698ed', '#16254a'],
  },
  {
    value: 'minimal',
    label: 'Minimal',
    swatches: ['#111111', '#777777', '#f7f7f7'],
  },
  {
    value: 'retroOs',
    label: 'Retro OS',
    swatches: ['#2563eb', '#c7c7c7', '#3f3f46'],
  },
  {
    value: 'workbench',
    label: 'Workbench',
    swatches: ['#346bf1', '#111111', '#fcfcfc'],
  },
  {
    value: 'plum',
    label: 'Plum',
    swatches: ['#bf185e', '#efdff3', '#241e2a'],
  },
  {
    value: 'grove',
    label: 'Grove',
    swatches: ['#146345', '#94dfb4', '#192c25'],
  },
]

type ControlThemeOverrideSource =
  ControlThemeOverrides | ((mode: ResolvedThemeMode) => ControlThemeOverrides)

const controlOverrides: Record<ThemePack, ControlThemeOverrideSource> = {
  cartoon: cartoonControlOverrides,
  blueprint: blueprintControlOverrides,
  terminal: terminalControlOverrides,
  paper: paperControlOverrides,
  polaroid: polaroidControlOverrides,
  obsidian: obsidianControlOverrides,
  bauhaus: bauhausControlOverrides,
  glass: glassControlOverrides,
  minimal: minimalControlOverrides,
  retroOs: retroOsControlOverrides,
  workbench: workbenchControlOverrides,
  plum: plumControls,
  grove: groveControls,
}

const resolveOverrides = (
  source: ControlThemeOverrideSource,
  mode: ResolvedThemeMode,
): ControlThemeOverrides =>
  typeof source === 'function' ? source(mode) : source

export const resolveRegisteredControlTheme = (
  pack: ThemePack,
  mode: ResolvedThemeMode,
): ControlTheme => {
  const theme = deriveControlTheme(
    getThemeDefinition(pack)[mode],
    resolveOverrides(controlOverrides[pack], mode),
  )
  assertControlTheme(theme, `${pack}/${mode}`)
  return theme
}

export const resolveThemeCssVars = (
  pack: ThemePack,
  mode: ResolvedThemeMode,
): Record<string, string> => ({
  ...getThemeDefinition(pack)[mode],
  ...controlThemeToCssVars(resolveRegisteredControlTheme(pack, mode)),
})

export const resolveViewerControlCssVars = (
  pack: ThemePack,
  mode: ResolvedThemeMode,
): Record<`--${string}`, string> =>
  controlThemeToCssVars(resolveRegisteredControlTheme(pack, mode), ['viewer'])

for (const pack of THEME_PACK_IDS) {
  resolveRegisteredControlTheme(pack, 'light')
  resolveRegisteredControlTheme(pack, 'dark')
}

export const isThemePack = (value: unknown): value is ThemePack =>
  THEME_PACK_IDS.some((pack) => pack === value)

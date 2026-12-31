# Prime — size and weight of a prime lens

A `@reatom/jsx` example that estimates the **approximate** size and weight of a prime (fixed focal length) photographic lens from a handful of editable characteristics, and draws an engineering-style cross-section of the result.

Every input lives in the URL (`?f=85&n=1.4&tier=flagship`), so any configuration is a shareable link.

## What it estimates

| Output                       | Basis                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| Front element, filter thread | Entrance pupil (`focal / f-number`) inflated by the vignetting target and angle of view             |
| Barrel diameter, length      | Glass envelope plus wall, focus drive and mount allowances; retrofocus / telephoto track ratios     |
| Element and group count      | Grows with speed, angle of view, design tier and iris asymmetry                                     |
| Iris position                | Pushed back it deepens the entrance pupil (bigger front group); pulled forward the rear group grows |
| Mass breakdown               | Glass volume × density, barrel shell by material, plus iris, focus motor, stabilizer, mount         |
| Angle of view, back focus    | Sensor format and mount flange distance                                                             |

The model is a rough fit to about 30 production lenses (see `referenceLenses` in `src/optics/`). The usual error is about 25%. It describes a plausible size, not a datasheet.

## Inputs

- **Optics** — focal length, aperture (⅓-stop steps), iris position along the train, corner illumination target (vignetting).
- **System** — sensor format (Micro 4/3 → medium format), body type (mirrorless / SLR / rangefinder).
- **Build** — design tier (classic / modern / flagship), barrel material, autofocus, stabilization.

## Structure

```mermaid
flowchart LR
  inputs["input atoms<br/>withSearchParams"] --> spec["spec()"]
  spec --> estimate["estimate()<br/>optics/"]
  estimate --> blueprint["blueprint()<br/>layout/"]
  estimate --> readout["Readout"]
  blueprint --> sheet["Sheet (SVG)"]
  spec --> nearestHint["nearestReference()"]
  spec --> nearestModule["nearestSearchOpen.module"]
  nearestModule --> catalog["ProductionFilters + Reference"]
```

- `src/optics/` — pure estimation model and reference dataset. No Reatom.
- `src/layout/` — turns an estimate into SVG geometry: element profiles, barrel outline, iris unit, axial and corner beams, dimension lines, callouts.
- `src/model/` — input atoms (search-params synced) with relative actions via `.extend`, computed `spec` (reset / presets / isDefault), `estimate`, `blueprint`.
- `src/components/` — `Controls`, `Sheet`, `Readout`, `Header`, article notes.
- `src/nearest-production/` — lazy 2,901-lens catalog. Loaded by `nearestSearchOpen.module` when the readout asks.

## Reatom patterns shown

- `withSearchParams` with custom parse / serialize for numbers, enums and booleans; defaults are omitted from the URL.
- Relative state grouped on the parent: `focal.fromSlider`, `spec.reset`, `nearestSearchOpen.module`.
- Computed chains (`spec → estimate → blueprint`) recomputed only on relevant input changes.
- `computed(async () => await wrap(import(...))).extend(withAsyncData())` for the catalog chunk.
- Reactive SVG built from a computed blueprint: paths, dimension lines and callouts are plain functions of an atom.
- `css` prop with CSS variables for theming, `attr:hidden` for conditional rows, `prop:value` + `on:input` on ranges, `model:checked` on toggles.
- A generic `Segmented<T>` control component typed over an enum atom.
- Native i18n (typed translation objects, one language chunk) with English and Russian, plus autodetection from `navigator.languages`.

## Language

The UI follows the native-JS i18n pattern from [this DEV post](https://dev.to/artalar/building-a-lightning-fast-i18n-alternative-why-i-ditched-i18next-for-native-javascript-2o06): `t.key` on a typed object, dynamic `import()` of `en` or `ru`.

Language resolution:

1. Explicit choice in `localStorage` (`en` or `ru`)
2. First match in `navigator.languages` via `Intl.Locale`
3. English

`Auto` in the header selector clears the stored choice so the browser list is used again. Changing language reloads the page so only the active dictionary is loaded.

## Run

```sh
pnpm install # from the repository root
cd examples/lens-calculator
pnpm --filter "{.}^..." build # local Reatom packages
pnpm dev
```

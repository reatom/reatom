import { computed } from '@reatom/core'

import {
  bindLoupeDismiss,
  gridColumns,
  imageFit,
  imageGrid,
  openFolder,
  showFileSizes,
  showImageNames,
  themePack,
  viewMode,
  visibleIndexMap,
} from '../model'
import { pack } from '../themeVars'
import { FolderImageTree } from './FolderImageTree'
import { GridImage } from './GridImage'
import { GridLoupe } from './GridLoupe'
import { SearchIcon } from './Icons'
import { ImageList } from './ImageList'
import { ImageTable } from './ImageTable'

const gridEntryCss = `
  ${pack.container('bauhaus')} {
      [data-image-slot='visible'] {
        --print-color: var(--bauhaus-red);
        --print-shape: circle(50%);
      }
      :nth-child(3n + 2 of [data-image-slot='visible']) {
        --print-color: var(--bauhaus-blue);
        --print-shape: inset(0);
      }
      :nth-child(3n + 3 of [data-image-slot='visible']) {
        --print-color: var(--bauhaus-yellow);
        --print-shape: polygon(50% 0, 100% 100%, 0 100%);
      }
    }
  ${pack.container('polaroid')} {
      &:not([data-density='tiny']):not([data-density='micro'])
        :nth-child(5n + 2 of [data-image-slot='visible']) > :is([data-gap='medium'], [data-gap='large'], [data-gap='xl']) {
        transform: rotate(-0.55deg);
      }
      &:not([data-density='tiny']):not([data-density='micro'])
        :nth-child(5n + 4 of [data-image-slot='visible']) > :is([data-gap='medium'], [data-gap='large'], [data-gap='xl']) {
        transform: rotate(0.65deg);
      }
      :nth-child(6n + 2 of [data-image-slot='visible']) > [data-gap]::before,
      :nth-child(6n + 5 of [data-image-slot='visible']) > [data-gap]::before {
        content: '';
        position: absolute;
        top: clamp(1px, calc(var(--item-size, 220px) * 0.02), 3px);
        left: 50%;
        width: min(calc(var(--item-size, 220px) * 0.4), 68px);
        height: min(calc(var(--item-size, 220px) * 0.1), 17px);
        background: linear-gradient(105deg, rgba(255,255,255,.25), transparent 42%), var(--polaroid-tape);
        box-shadow: 0 2px 3px rgba(49, 38, 28, 0.18);
        opacity: 0.94;
        pointer-events: none;
        z-index: 3;
      }
      &[data-density='micro'] :nth-child(6n + 2 of [data-image-slot='visible']) > [data-gap]::before,
      &[data-density='micro'] :nth-child(6n + 5 of [data-image-slot='visible']) > [data-gap]::before {
        display: none;
      }
      :nth-child(6n + 2 of [data-image-slot='visible']) > [data-gap]::before {
        transform: translateX(-50%) rotate(-4deg);
      }
      :nth-child(6n + 5 of [data-image-slot='visible']) > [data-gap]::before {
        transform: translateX(-50%) rotate(5deg);
      }
    }
`

const NoImagesMessage = () => (
  <div
    role="status"
    css={`
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 80px 20px;
      color: var(--text-secondary);
      gap: 12px;
    `}
  >
    <div css="font-size: 48px; user-select: none;">
      <SearchIcon />
    </div>
    <p css="font-size: 16px; margin: 0; font-weight: 500;">No images found</p>
    <p css="font-size: 14px; margin: 0; color: var(--text-muted);">
      Try adjusting your search or filter settings.
    </p>
  </div>
)

const hasVisibleImages = computed(
  () => visibleIndexMap().size > 0,
  'gallery.hasVisibleImages',
)

export const ImageGrid = () => (
  <div
    ref={(element) => {
      const unbindGrid = imageGrid.ref(element)
      const unbindDismiss = bindLoupeDismiss()
      return () => {
        unbindGrid()
        unbindDismiss()
      }
    }}
    attr:data-view-mode={viewMode}
    attr:data-density={imageGrid.density}
    attr:data-show-name={showImageNames}
    attr:data-show-size={showFileSizes}
    css:image-fit={imageFit}
    css:columns={() => {
      const mode = viewMode()
      if (mode === 'list' || mode === 'table') return '1, minmax(0, 1fr)'

      if (gridColumns() === 0) return 'auto-fill, minmax(min(200px, 100%), 1fr)'

      return `${imageGrid.columnCount()}, minmax(0, 1fr)`
    }}
    css:gap={() => `${imageGrid.effectiveGap()}px`}
    css:item-size={() => {
      if (viewMode() !== 'grid') return ''
      const theme = themePack()
      return theme === 'glass' || theme === 'polaroid'
        ? `${imageGrid.itemSize()}px`
        : ''
    }}
    css={`
      display: grid;
      grid-template-columns: repeat(var(--columns));
      gap: calc(var(--gap) + var(--shadow-clearance, 0px));
      width: 100%;
      min-width: 0;

      /* Offscreen cards skip layout. Size every row from the rendered
         cards so captions don't change the scroll range as they appear. */
      &[data-view-mode='grid'] {
        grid-auto-rows: 1fr;
      }
      &[data-view-mode='list'] {
        grid-template-columns: minmax(0, 1fr);
      }
      &[data-view-mode='table'] {
        display: flex;
        grid-template-columns: minmax(0, 1fr);
        height: 100%;
        min-height: 0;
      }
      &[data-density='compact'] {
        --overlay-control-size: 24px;
        --overlay-control-inset: 6px;
      }
      &[data-density='tiny'] {
        --overlay-control-size: 20px;
        --overlay-control-inset: 4px;
      }
      &[data-density='micro'] {
        --overlay-control-size: 16px;
        --overlay-control-inset: 2px;
        [data-gap]:not(:hover):not(:focus-within)
          [data-ui-slot='overlay']:is(
            [aria-pressed='false'],
            [role='checkbox'][aria-checked='false']
          ) {
          opacity: 0;
        }
      }
      &[data-density='tiny'] [data-caption],
      &[data-density='micro'] [data-caption],
      &[data-show-name='false'][data-show-size='false'] [data-caption],
      &[data-density='compact'][data-show-name='false'] [data-caption],
      &[data-show-name='false'] [data-caption-name],
      &[data-show-size='false'] [data-caption-size],
      &:not([data-density='comfortable']) [data-caption-size] {
        display: none !important;
      }
      ${gridEntryCss}
    `}
  >
    {() =>
      !hasVisibleImages() && openFolder.pending() === 0 ? (
        <NoImagesMessage />
      ) : null
    }
    {() => {
      if (!hasVisibleImages()) return null

      const mode = viewMode()
      if (mode === 'table') return <ImageTable />

      return (
        <div css="display: contents;">
          {mode === 'list' ? (
            <ImageList />
          ) : (
            <FolderImageTree
              renderImage={(image) => <GridImage image={image} />}
            />
          )}
        </div>
      )
    }}
    <GridLoupe />
  </div>
)

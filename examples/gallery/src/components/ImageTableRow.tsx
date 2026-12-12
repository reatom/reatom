import { computed, type LLNode, type LinkedListSource } from '@reatom/core'

import { focusableRowAttrs } from '../a11y'
import { formatExifDisplayValue } from '../image-engine/exifDisplay'
import { resolveImageOrientationStyle } from '../image-engine/orientation'
import type { ImageModel } from '../model'
import {
  ignoreExifOrientation,
  openLightbox,
  tablePreviewHeight,
  tablePreviewWidth,
  visibleIndexMap,
} from '../model'
import { ImageFavoriteButton, ImageSelectButton } from './ImageControls'

export const tableCellCss = `
  min-width: 0;
  padding: 8px 10px;
  border-bottom: var(--border-width) var(--border-style) var(--card-border);
  color: var(--text-primary);
  font-size: 12px;
  line-height: 1.35;
  vertical-align: top;
  overflow-wrap: anywhere;
`

export const ImageTableRow = ({
  image,
  exifColumns,
}: {
  image: ImageModel
  exifColumns: LinkedListSource<LLNode<{ value: string }>>
}) => {
  const hasThumbnail = computed(
    () => Boolean(image.display.thumbnail()),
    `tableImage.${image.id}.hasThumbnail`,
  )
  const displayThumbnail = () =>
    hasThumbnail() ? (
      <img
        src={() => image.display.thumbnail()?.url ?? ''}
        alt={image.source.name}
        loading="lazy"
        style:image-orientation={() =>
          resolveImageOrientationStyle(
            image.meta.data()?.exif,
            ignoreExifOrientation(),
            image.display.thumbnail()?.orientationBaked ||
              image.display.isRawPipeline(),
          )
        }
      />
    ) : null

  const openLabel = `Open ${image.source.name}`

  return (
    <tr
      {...focusableRowAttrs(openLabel, () => openLightbox(image))}
      aria-rowindex={() => (visibleIndexMap().get(image) ?? 0) + 2}
      attr:data-selected={image.selected}
      css:preview-width={() => `${tablePreviewWidth()}px`}
      css:preview-height={() => `${tablePreviewHeight()}px`}
      on:click={() => openLightbox(image)}
      css={`
        cursor: pointer;

        &:hover {
          background: var(--hover-bg);
        }
        &:focus-visible {
          outline: 3px solid var(--focus-ring);
          outline-offset: -2px;
        }
        &[data-selected='true'] {
          background: var(--accent-soft);
        }
      `}
    >
      <td
        css={`
          ${tableCellCss}
          vertical-align: middle;
        `}
      >
        <ImageSelectButton
          image={image}
          css="width: 24px; height: 24px; margin-inline: auto;"
        />
      </td>
      <td css={tableCellCss}>
        <div
          css={`
            width: min(var(--preview-width), 100%);
            height: var(--preview-height);
            border-radius: var(--radius-sm);
            overflow: hidden;
            background: var(--input-bg);

            > img {
              width: 100%;
              height: 100%;
              object-fit: cover;
              display: block;
            }
          `}
        >
          {displayThumbnail}
        </div>
      </td>
      <td css={tableCellCss}>
        <div css="min-width: 0;">
          <div
            css={`
              font-weight: 650;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `}
          >
            {image.source.name}
          </div>
          <div
            css={`
              margin-top: 4px;
              color: var(--text-muted);
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            `}
          >
            {image.source.relativePath || image.source.path}
          </div>
        </div>
      </td>
      <td css={tableCellCss}>{image.display.sizeLabel}</td>
      <td css={tableCellCss}>{image.display.dimensionsLabel}</td>
      <td css={tableCellCss}>{image.display.lastModifiedLabel}</td>
      <td css={tableCellCss}>{() => image.meta.data()?.format ?? 'unknown'}</td>
      <td css={tableCellCss}>
        {() => (image.meta.data()?.hasExifThumbnail ? 'yes' : 'no')}
      </td>
      {exifColumns.reatomMap(({ value: columnName }) => (
        <td css={tableCellCss}>
          <div css="max-height: var(--preview-height); overflow: auto;">
            {() => {
              const exif = image.meta.data()?.exif
              if (!exif) return ''
              const raw = exif[columnName] ?? ''
              return formatExifDisplayValue(columnName, raw, exif)
            }}
          </div>
        </td>
      ))}
      <td css={tableCellCss}>
        <ImageFavoriteButton image={image} css="width: 30px; height: 30px;" />
      </td>
    </tr>
  )
}

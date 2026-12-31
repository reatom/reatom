import type { GalleryImageModel } from '../model'
import { listPreviewHeight, listPreviewWidth, openLightbox } from '../model'
import { FolderImageTree } from './FolderImageTree'
import { galleryCardMotionCss } from './galleryMotion'
import { ImageFavoriteButton, ImageSelectButton } from './ImageControls'
import { cardFocusCss, ImageOpenButton } from './ImageOpenButton'
import type { ThumbnailRenderer } from './thumbnailRenderer'

const ListImage = ({
  image,
  renderThumbnail,
}: {
  image: GalleryImageModel
  renderThumbnail: ThumbnailRenderer
}) => {
  return (
    <div
      attr:data-selected={() => image.selected()}
      css:preview-width={() => `${listPreviewWidth()}px`}
      css:preview-height={() => `${listPreviewHeight()}px`}
      on:click={() => openLightbox(image)}
      css={`
        display: grid;
        grid-template-columns: 34px var(--preview-width) minmax(0, 1fr) auto;
        align-items: center;
        gap: 14px;
        min-width: 0;
        padding: 10px 12px;
        border: var(--border-width) var(--border-style) var(--card-border);
        border-radius: var(--radius-md);
        background-color: var(--card-bg);
        background-image: var(--card-bg-image);
        background-size: var(--surface-bg-size);
        cursor: pointer;
        @container (max-width: 440px) {
          grid-template-columns:
            26px min(var(--preview-width), 30cqi) minmax(0, 1fr)
            34px;
          gap: 6px;
          padding: 8px 6px;
        }
        ${galleryCardMotionCss}
        ${cardFocusCss}

        &:hover {
          border-color: var(--accent);
          transform: var(--card-hover-transform);
          box-shadow: var(--card-hover-shadow);
        }
        &[data-selected='true'] {
          border-color: var(--accent);
          box-shadow: var(--selected-shadow);
        }
      `}
    >
      {/* Spans the row in its grid. Positioning the row would change how
          hover shadows overlap the next one. */}
      <ImageOpenButton
        image={image}
        css="grid-area: 1 / 1 / auto / -1; align-self: stretch;"
      />
      <ImageSelectButton
        image={image}
        css="grid-area: 1 / 1; width: 26px; height: 26px;"
      />

      <div
        css={`
          grid-area: 1 / 2;
          width: 100%;
          height: var(--preview-height);
          @container (max-width: 440px) {
            height: auto;
            aspect-ratio: 82 / 58;
          }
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
        {renderThumbnail(image)}
      </div>

      <div css="grid-area: 1 / 3; min-width: 0;">
        <div
          css={`
            font-size: 14px;
            font-weight: 650;
            color: var(--text-primary);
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
            font-size: 12px;
            color: var(--text-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          `}
        >
          {image.source.relativePath || image.source.path}
        </div>
        <div
          title={image.media.display.summaryLabel}
          css="margin-top: 5px; font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;"
        >
          {image.media.display.summaryLabel}
        </div>
      </div>

      <ImageFavoriteButton
        image={image}
        css="grid-area: 1 / 4; width: 34px; height: 34px;"
      />
    </div>
  )
}

export const ImageList = ({
  renderThumbnail,
}: {
  renderThumbnail: ThumbnailRenderer
}) => (
  <FolderImageTree
    renderImage={(image) => (
      <ListImage renderThumbnail={renderThumbnail} image={image} />
    )}
  />
)

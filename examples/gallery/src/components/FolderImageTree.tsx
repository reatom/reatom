import { reatomListMap } from '@reatom/core'
import type { JSX } from '@reatom/jsx'

import { type GalleryImageModel, visibleImages } from '../model'
import { reatomImageWindow } from '../models/imageWindow'

export const FolderImageTree = ({
  renderImage,
}: {
  renderImage: (image: GalleryImageModel) => JSX.Element
}) => {
  const window = reatomImageWindow()
  const inset = () => `${window.stickyInset()}px`
  return (
    <>
      <div
        data-image-start=""
        css:image-offset={window.offset}
        style:height={() => `${window.padding().before}px`}
      />
      <div
        css={`
          position: sticky;
          display: grid;
          grid-template-columns: inherit;
          grid-auto-rows: inherit;
          gap: inherit;
        `}
        style:top={inset}
        style:bottom={inset}
        ref={(element) => {
          const grid = element.closest<HTMLElement>('[data-view-mode]')!
          return window.bind(element, grid.parentElement!)
        }}
      >
        {reatomListMap(window.rows, (image) => {
          const index = () => visibleImages.position(image) ?? 0
          return (
            <div
              data-image-slot="visible"
              attr:data-print={() => index() % 3}
              attr:data-tilt={() => index() % 5}
              attr:data-tape={() => index() % 6}
              style:display="contents"
            >
              {renderImage(image)}
            </div>
          )
        })}
      </div>
      <div style:height={() => `${window.padding().after}px`} />
    </>
  )
}

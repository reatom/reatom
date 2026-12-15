import { effect, reatomListMap } from '@reatom/core'
import type { JSX } from '@reatom/jsx'

import { type ImageModel, visibleIndexMap } from '../model'
import { reatomImageWindow } from '../models/imageWindow'

export const FolderImageTree = ({
  renderImage,
}: {
  renderImage: (image: ImageModel) => JSX.Element
}) => {
  const window = reatomImageWindow()
  return (
    <div
      style:display="contents"
      ref={(element) => {
        const grid = element.closest<HTMLElement>('[data-view-mode]')!
        const unbind = window.bind(grid, grid.parentElement!)
        const padding = effect(() => {
          const { before, after } = window.padding()
          grid.style.paddingBlock = `${before}px ${after}px`
          grid.style.setProperty('--image-offset', String(window.offset()))
        }, 'gallery.gridPadding')
        return () => {
          padding.unsubscribe()
          unbind()
          grid.style.removeProperty('padding-block')
          grid.style.removeProperty('--image-offset')
        }
      }}
    >
      {reatomListMap(window.rows, (image) => {
        const index = () => visibleIndexMap().get(image) ?? 0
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
  )
}

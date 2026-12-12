import type { JSX } from '@reatom/jsx'

import { currentImages, type ImageModel } from '../model'
import { reatomList } from '../shared/reatomList'

export const FolderImageTree = ({
  renderImage,
}: {
  renderImage: (image: ImageModel) => JSX.Element
}) => {
  const rows = reatomList(currentImages, 'gallery.imageRows')
  return (
    <div style:display="contents">
      {rows.reatomMap(({ value: image }) => (
        <div
          attr:data-image-slot={() => (image.visible() ? 'visible' : 'hidden')}
          css={`
            display: contents;
            &[data-image-slot='hidden'] {
              display: none;
            }
          `}
        >
          {renderImage(image)}
        </div>
      ))}
    </div>
  )
}

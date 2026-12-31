import { bindGalleryRoute } from '../model'

export const GalleryBootstrap = () => (
  <div aria-hidden="true" css="display: none;" ref={() => bindGalleryRoute()} />
)

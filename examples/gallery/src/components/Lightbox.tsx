import { onEvent, reatomListMap, wrap } from '@reatom/core'

import { ChoiceButton, IconButton } from '../design-system'
import { registerGlassSurface } from '../glassSurfaces'
import { resolveImageOrientationStyle } from '../image-engine/orientation'
import {
  bindLightboxPreload,
  closeLightbox,
  cropping,
  downloadLightboxImage,
  editedView,
  editorOpen,
  endLightboxPan,
  type GalleryImageModel,
  handleLightboxKeyDown,
  ignoreExifOrientation,
  imageInfoPanelExpanded,
  lightboxControlsVisible,
  lightboxCopyState,
  lightboxCounter,
  lightboxDetailsButtonLabel,
  lightboxDialogLabel,
  lightboxDisplayOrientationStyle,
  lightboxEditable,
  lightboxFavoriteButtonLabel,
  lightboxFullscreenButtonLabel,
  lightboxImage,
  lightboxImageCursor,
  lightboxImageFrameSize,
  lightboxImageTransform,
  lightboxScrubberMax,
  lightboxScrubberValue,
  lightboxSession,
  lightboxShowControlsFromPointer,
  lightboxZoom,
  lightboxZoomIn,
  lightboxZoomOut,
  lightboxZoomReset,
  moveLightboxPan,
  navigateLightbox,
  openLightboxAtVisibleIndex,
  selectLightboxImage,
  showLightboxScrubber,
  startLightboxPan,
  thumbnailWindow,
  toggleEditor,
  toggleLightboxImageFavorite,
  visibleImages,
} from '../model'
import { reatomList } from '../shared/reatomList'
import { CopyImageButton } from './CopyImageButton'
import { CropOverlay } from './CropOverlay'
import { lightboxFilm } from '../models/lightboxState'
import { FilmEffect, FilmComparison } from './FilmEffect'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  EditIcon,
  FitIcon,
  FullscreenIcon,
  HeartIcon,
  InfoIcon,
  MinusIcon,
  PlusIcon,
} from './Icons'
import { lightboxChromeCss } from './lightboxChrome'
import {
  detailsPanelWidth,
  editSheetHeight,
  editSheetMedia,
  panelMotionTransition,
} from './panelLayout'
import { imageInfoPanelOpen } from './panelState'
import { Slideshow } from './Slideshow'

const navLayoutCss = `
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 48px;
  height: 48px;
  z-index: 1010;
  font-size: 28px;
`

const fullscreenExitGuardMs = 500

const lightboxImageFrameCss = `
  position: relative;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  pointer-events: auto;
  > * {
    grid-area: 1 / 1;
  }
  > img,
  > canvas {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
    outline: none;
    pointer-events: auto;
  }
`

const prepareImageElement = (
  model: GalleryImageModel,
  image: HTMLImageElement,
  orientationBaked = false,
) => {
  image.alt = model.source.name
  image.draggable = false
  const orientationStyle = resolveImageOrientationStyle(
    model.media.thumbnailMeta.data()?.exif,
    ignoreExifOrientation(),
    orientationBaked,
  )
  if (orientationStyle) {
    image.style.imageOrientation = orientationStyle
  } else {
    image.style.removeProperty('image-orientation')
  }
  return image
}

const LightboxImageFrame = ({
  onImageElement,
}: {
  onImageElement: (element: HTMLElement) => void
}) => (
  <>
    {() => {
      const model = lightboxImage()
      if (!model) return null

      return (
        <div
          id="lightbox-print"
          attr:data-caption={model.source.name}
          style:width={() => lightboxImageFrameSize().width}
          style:height={() => lightboxImageFrameSize().height}
          style:transform={lightboxImageTransform}
          css={lightboxImageFrameCss}
        >
          {() => {
            const viewer = model.media.viewer()
            if (!viewer) return null

            const edited = editedView()
            if (edited?.ready()) {
              onImageElement(edited.element)
              return (
                <>
                  {edited.element}
                  {() =>
                    cropping() && (
                      <div css="position: relative; pointer-events: none;">
                        <CropOverlay crop={edited.crop} zoom={lightboxZoom} />
                      </div>
                    )
                  }
                </>
              )
            }

            // Subscribe to async data to keep the decode pipeline alive, but paint
            // from the artifact: disconnect wipes the canvas in place while
            // `.data()` can still hold that blank node until the next fulfill.
            const plain = edited
              ? editorOpen()
              : lightboxEditable() === false || !model.edits()
            const decodedImage = plain && viewer.sizedImage.data()
            const sizedCanvas = plain && viewer.sizedImageArtifact()
            if (
              sizedCanvas &&
              sizedCanvas.width > 0 &&
              sizedCanvas.height > 0
            ) {
              sizedCanvas.setAttribute('role', 'img')
              sizedCanvas.setAttribute('aria-label', model.source.name)
              sizedCanvas.style.pointerEvents = 'auto'
              onImageElement(sizedCanvas)
              return sizedCanvas
            }

            // A preloaded original may still be undecoded. Keep the existing
            // preview until the paint-size decode has actually finished.
            if (
              !viewer.sizedImage.pending() &&
              decodedImage instanceof HTMLImageElement
            ) {
              onImageElement(prepareImageElement(model, decodedImage))
              return decodedImage
            }

            const developed = plain && viewer.rawDevelopedImage.data()
            const preview =
              developed || (plain && viewer.rawEmbeddedPreviewImage.data())
            if (preview) {
              onImageElement(prepareImageElement(model, preview, !!developed))
              return preview
            }

            // Read last: a new thumbnail must not rebuild a finished picture.
            const thumbnailUrl = model.media.thumbnail.data()?.url
            if (!thumbnailUrl) return null
            return (
              <img
                src={thumbnailUrl}
                alt={model.source.name}
                draggable={false}
                tabindex={-1}
                ref={onImageElement}
                style:image-orientation={lightboxDisplayOrientationStyle}
              />
            )
          }}
          {() => {
            const film = lightboxFilm()
            const image = film?.preview.data()
            return film && image ? (
              <FilmComparison image={image} active={film.active} />
            ) : null
          }}
        </div>
      )
    }}
  </>
)

const LightboxContent = () => {
  const thumbnails = reatomList(thumbnailWindow, 'lightbox.thumbnails')
  let lightboxElement: HTMLDivElement | null = null
  let lightboxImageElement: HTMLElement | null = null
  let focusFrame: number | null = null
  // The panels lie beside the viewer, so the whole app goes fullscreen.
  let fullscreenRoot: Element | null = null
  let fullscreenTransition: Promise<void> | null = null
  let fullscreenEnteredAt = 0
  let closeOnBackdropClick = false

  const focusLightboxImage = () => {
    if (focusFrame !== null) cancelAnimationFrame(focusFrame)
    focusFrame = requestAnimationFrame(() => {
      focusFrame = null
      // A sharper picture must not take the focus from a slider.
      const focused = document.activeElement
      if (focused !== document.body && !lightboxElement?.contains(focused))
        return
      lightboxImageElement?.focus({ preventScroll: true })
    })
  }

  const setLightboxImageElement = (element: HTMLElement) => {
    lightboxImageElement = element
    element.tabIndex = -1
    focusLightboxImage()
  }

  const lightboxActivation = {
    activation: 'press' as const,
    stopPropagation: true,
    onBefore: lightboxShowControlsFromPointer,
    surface: 'viewer' as const,
  }

  const handleFullscreenToggle = () => {
    if (fullscreenTransition) return

    const fullscreenOpened = document.fullscreenElement === fullscreenRoot
    if (
      fullscreenOpened &&
      performance.now() - fullscreenEnteredAt < fullscreenExitGuardMs
    ) {
      return
    }

    const fullscreenPromise = fullscreenOpened
      ? document.exitFullscreen()
      : fullscreenRoot?.requestFullscreen()

    if (!fullscreenPromise) return

    fullscreenTransition = fullscreenPromise
    // Only fullscreenchange confirms a transition. A rejected request leaves
    // the browser in its previous state, even if a new viewer has opened.
    fullscreenPromise
      .catch(() => {})
      .finally(() => {
        fullscreenTransition = null
      })
  }

  return (
    <div
      id="gallery-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={lightboxDialogLabel}
      tabindex={-1}
      ref={(el) => {
        lightboxElement = el
        fullscreenRoot = el.closest('[data-theme-pack]')
        const updateFullscreenState = wrap(() => {
          const fullscreenOpened = document.fullscreenElement === fullscreenRoot
          lightboxSession()?.fullscreen.set(fullscreenOpened)
          if (fullscreenOpened) {
            fullscreenEnteredAt = performance.now()
            focusLightboxImage()
          }
        })

        el.focus({ preventScroll: true })
        focusLightboxImage()
        updateFullscreenState()
        const stopFullscreenListener = onEvent(
          document,
          'fullscreenchange',
          updateFullscreenState,
        )
        const stopBackdropPointer = onEvent(
          el,
          'pointerdown',
          (event: PointerEvent) => {
            closeOnBackdropClick = event.target === el
          },
          { capture: true },
        )

        return () => {
          stopFullscreenListener()
          stopBackdropPointer()
          if (focusFrame !== null) cancelAnimationFrame(focusFrame)
          if (document.fullscreenElement === fullscreenRoot)
            document.exitFullscreen().catch(() => {})
          lightboxElement = null
          lightboxImageElement = null
        }
      }}
      attr:data-controls-visible={lightboxControlsVisible}
      attr:data-aside-open={() => imageInfoPanelExpanded() || editorOpen()}
      attr:data-editing={editorOpen}
      attr:data-cropping={cropping}
      on:keydown={handleLightboxKeyDown}
      on:click={(event: MouseEvent & { currentTarget: HTMLDivElement }) => {
        if (closeOnBackdropClick && event.target === event.currentTarget) {
          closeLightbox()
        }
      }}
      on:mousedown={(event: MouseEvent) =>
        startLightboxPan(event.clientX, event.clientY)
      }
      on:mousemove={(event: MouseEvent) => {
        lightboxShowControlsFromPointer()
        moveLightboxPan(event.clientX, event.clientY)
      }}
      on:mouseup={endLightboxPan}
      on:mouseleave={endLightboxPan}
      css={`
        position: fixed;
        inset: 0 var(--lightbox-aside) 0 0;
        container: viewer / inline-size;
        z-index: 1100;
        background: var(--overlay-bg);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        outline: none;
        user-select: none;
        --lightbox-aside: 0px;
        --control-opacity: 1;
        --control-pointer: auto;
        transition: --lightbox-aside ${panelMotionTransition};
        /* On phones the modal panel overlays the viewer. */
        @media (min-width: 700px) and (min-height: 501px), (min-width: 800px) {
          &[data-aside-open='true'] {
            --lightbox-aside: calc(
              ${detailsPanelWidth} + var(--panel-end-gap, 0px)
            );
          }
        }
        /* Outweigh the paddings of the themes. */
        &#gallery-lightbox[data-editing='true'][data-editing][data-editing] {
          #slideshow-controls,
          #lightbox-scrubber {
            display: none;
          }
          #lightbox-stage {
            padding: 88px 72px 96px;
            /* The toolbar takes two rows. */
            @container viewer (max-width: 560px) {
              padding-top: 128px;
            }
          }
          /* The handles of the frame reach over the edge of the photo. */
          &[data-cropping='true'] > [data-ui='button'] {
            display: none;
          }
          @media (max-height: 500px) {
            #lightbox-filmstrip {
              display: none;
            }
            #lightbox-stage {
              padding-bottom: 16px;
            }
          }
          @media (min-width: 700px) {
            --lightbox-aside: calc(
              ${detailsPanelWidth} + var(--panel-end-gap, 0px)
            );
          }
          @media ${editSheetMedia} {
            bottom: ${editSheetHeight};
            #lightbox-filmstrip,
            > [data-ui='button'] {
              display: none;
            }
            #lightbox-stage {
              padding: 128px 16px 16px;
            }
          }
        }
        &[data-controls-visible='false'] {
          --control-opacity: 0;
          --control-pointer: none;
          cursor: none;
        }
        @media (prefers-reduced-motion: reduce) {
          --control-opacity: 1;
          --control-pointer: auto;
          transition: none;
        }
      `}
    >
      <div
        id="lightbox-toolbar"
        attr:data-copy-pending={() => lightboxCopyState() === 'pending'}
        ref={registerGlassSurface('viewer')}
        css={`
          ${lightboxChromeCss}
          &[data-copy-pending='true'],
          &:has([aria-busy='true']),
          &:has([data-film-open='true']),
          &:has([data-copy-options-open='true']) {
            opacity: 1;
            pointer-events: auto;
          }
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          display: flex;
          gap: 12px;
          align-items: center;
          padding: 12px 16px;
          & > [role='group'] {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          @container viewer (max-width: 560px) {
            flex-wrap: wrap;
            gap: 4px;
            & > [role='group'] {
              gap: 4px;
            }
          }
          z-index: 1010;
          background: linear-gradient(
            to bottom,
            var(--image-overlay),
            transparent
          );
        `}
      >
        <span
          aria-live="polite"
          aria-atomic="true"
          css="color: #fff; font-size: 14px; font-family: monospace; white-space: nowrap;"
        >
          {() => lightboxCounter()}
        </span>
        {() =>
          lightboxFilm() ? (
            <div role="group" aria-label="Film filters" css="flex-shrink: 0;">
              <FilmEffect filter="street" />
              <FilmEffect filter="portra" />
            </div>
          ) : null
        }
        <div
          role="group"
          aria-label="Photo controls"
          css="margin-inline-start: auto; flex-wrap: wrap; justify-content: flex-end;"
        >
          <IconButton
            {...lightboxActivation}
            label={lightboxFavoriteButtonLabel}
            title={lightboxFavoriteButtonLabel}
            selected={() => lightboxImage()?.favorite() ?? false}
            onClick={toggleLightboxImageFavorite}
          >
            {() => {
              const img = lightboxImage()
              return <HeartIcon filled={img?.favorite() ?? false} />
            }}
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label="Edit photo"
            expanded={editorOpen}
            disabled={() => !editorOpen() && !lightboxEditable()}
            onClick={toggleEditor}
          >
            <EditIcon />
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label={() => {
              if (downloadLightboxImage.pending()) return 'Preparing download…'
              return downloadLightboxImage.error()
                ? 'Download failed. Try again'
                : lightboxFilm()?.result()
                  ? 'Download film image'
                  : 'Download image'
            }}
            disabled={() =>
              downloadLightboxImage.pending() > 0 || !!lightboxFilm()?.busy()
            }
            onClick={() => void downloadLightboxImage().catch(() => {})}
          >
            <DownloadIcon />
          </IconButton>
          <CopyImageButton />
          <IconButton
            {...lightboxActivation}
            label="Zoom out"
            onClick={lightboxZoomOut}
          >
            <MinusIcon />
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label="Reset zoom"
            onClick={lightboxZoomReset}
          >
            <FitIcon />
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label={lightboxFullscreenButtonLabel}
            title={lightboxFullscreenButtonLabel}
            selected={() => lightboxSession()?.fullscreen() ?? false}
            onClick={handleFullscreenToggle}
          >
            <FullscreenIcon />
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label="Zoom in"
            onClick={lightboxZoomIn}
          >
            <PlusIcon />
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label={lightboxDetailsButtonLabel}
            title={lightboxDetailsButtonLabel}
            expanded={imageInfoPanelOpen}
            onClick={() => {
              editorOpen.setFalse()
              imageInfoPanelOpen.toggle()
            }}
          >
            <InfoIcon />
          </IconButton>
          <IconButton
            {...lightboxActivation}
            label="Close preview"
            onClick={closeLightbox}
          >
            <CloseIcon />
          </IconButton>
        </div>
      </div>

      <div
        id="lightbox-stage"
        ref={bindLightboxPreload}
        style:cursor={lightboxImageCursor}
        css={`
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          overflow: hidden;
          /* The frame fits the content box left by the viewer controls. */
          container-type: size;
          padding: 80px 80px 160px;
          @container viewer (max-width: 1000px) {
            padding-bottom: 212px;
          }
          @container viewer (max-width: 560px) {
            padding-top: 120px;
          }
          pointer-events: none;
        `}
      >
        <LightboxImageFrame onImageElement={setLightboxImageElement} />
      </div>

      <IconButton
        {...lightboxActivation}
        ref={registerGlassSurface('viewer')}
        label="Previous image"
        onClick={() => navigateLightbox(-1)}
        css={`
          ${lightboxChromeCss}
          ${navLayoutCss} left: 16px;
        `}
      >
        <ChevronLeftIcon />
      </IconButton>
      <IconButton
        {...lightboxActivation}
        ref={registerGlassSurface('viewer')}
        label="Next image"
        onClick={() => navigateLightbox(1)}
        css={`
          ${lightboxChromeCss}
          ${navLayoutCss} right: 16px;
        `}
      >
        <ChevronRightIcon />
      </IconButton>

      <Slideshow onControlPress={lightboxShowControlsFromPointer} />

      <label
        id="lightbox-scrubber"
        data-visible={() =>
          showLightboxScrubber() && visibleImages().length > 1
        }
        ref={registerGlassSurface('viewer')}
        css={`
          &[data-visible='false'] {
            display: none;
          }
          ${lightboxChromeCss}
          position: absolute;
          right: calc(16px + var(--shadow-clearance, 0px));
          bottom: 80px;
          @container viewer (max-width: 1000px) {
            bottom: 144px;
          }
          display: grid;
          gap: 4px;
          min-width: min(260px, calc(100vw - 32px));
          padding: 8px 12px;
          border: var(--border-width) var(--control-border-style)
            rgba(255, 255, 255, 0.12);
          border-radius: var(--radius-md);
          background: var(--image-overlay);
          color: #fff;
          font-size: 11px;
          z-index: 1020;
          backdrop-filter: var(--panel-backdrop-filter);
          box-shadow: var(--glow);
        `}
      >
        <span>Folder position</span>
        <input
          type="range"
          min="0"
          max={lightboxScrubberMax}
          step="1"
          aria-label="Folder position"
          prop:value={lightboxScrubberValue}
          on:input={(event: Event) => {
            if (event.currentTarget instanceof HTMLInputElement) {
              openLightboxAtVisibleIndex(event.currentTarget.valueAsNumber)
            }
          }}
          css="accent-color: var(--accent);"
        />
      </label>

      <div
        id="lightbox-filmstrip"
        ref={(strip) => {
          const stopGlass = registerGlassSurface('viewer')(strip)
          const revealCurrent = () => {
            if (strip.scrollWidth <= strip.clientWidth) return
            strip.querySelector('[data-ui-selected="true"]')?.scrollIntoView({
              block: 'nearest',
              inline: 'nearest',
            })
          }
          const resize = new ResizeObserver(revealCurrent)
          resize.observe(strip)
          let frame = 0
          const unsubscribe = lightboxImage.subscribe(() => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(revealCurrent)
          })
          return () => {
            cancelAnimationFrame(frame)
            unsubscribe()
            resize.disconnect()
            stopGlass()
          }
        }}
        css={`
          ${lightboxChromeCss}
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          display: flex;
          justify-content: safe center;
          gap: 4px;
          padding: 8px 16px 12px;
          background: linear-gradient(
            to top,
            var(--image-overlay),
            transparent
          );
          z-index: 1010;
          overflow-x: auto;
          [data-ui='button'] {
            border-radius: min(var(--radius-xs), 8px);
          }
        `}
      >
        {reatomListMap(thumbnails, (imageNode) => (
          <ChoiceButton
            {...lightboxActivation}
            selection="current"
            label={() => `View ${imageNode.source.name}`}
            title={() => `View ${imageNode.source.name}`}
            selected={() => lightboxImage() === imageNode}
            onClick={() => selectLightboxImage(imageNode)}
            css={`
              flex-shrink: 0;
              padding: 2px;
              overflow: hidden;
              opacity: 0.6;
              &[data-ui-selected='true'] {
                opacity: 1;
              }
              @media (hover: hover) and (pointer: fine) {
                &:hover {
                  opacity: 1;
                }
              }
            `}
          >
            {/* Thumbnail only: falling back to `fullImage.data()` would
                  subscribe it and trigger a full-resolution decode for every
                  strip entry whose thumbnail is still loading. */}
            <img
              src={() => imageNode.media.thumbnail.data()?.url ?? ''}
              alt=""
              css={`
                width: 60px;
                height: 40px;
                object-fit: cover;
                border-radius: inherit;
                display: block;
              `}
              draggable={false}
            />
          </ChoiceButton>
        ))}
      </div>
    </div>
  )
}

export const Lightbox = () => (
  <div css="display: contents;">
    {() => (lightboxSession() ? <LightboxContent /> : null)}
  </div>
)

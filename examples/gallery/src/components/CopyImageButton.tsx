import { estimateCopyBytes } from '../copyImage'
import { IconButton } from '../design-system'
import { formatBytes } from '../imageFormat'
import {
  downloadLightboxImage,
  lightboxCopy,
  lightboxCopySizes,
  lightboxCopyState,
  lightboxImage,
  lightboxJpegCopyUnavailable,
  lightboxShowControlsFromPointer,
} from '../model'
import { lightboxResultSize } from '../models/lightboxPicture'
import { lightboxFilm } from '../models/lightboxState'
import { CheckIcon, CopyImageIcon } from './Icons'

// These controls float directly over the photograph, outside the toolbar glass.
const exportButtonCss = `
  width: auto;
  min-width: 62px;
  padding-inline: 10px;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 700;
  --ui-viewer-quiet-rest-bg: var(--bg-elevated);
  --ui-viewer-quiet-hover-bg: color-mix(in srgb, var(--bg-elevated) 88%, var(--text-primary));
  --ui-viewer-quiet-press-bg: color-mix(in srgb, var(--bg-elevated) 80%, var(--text-primary));
  --ui-viewer-quiet-rest-fg: var(--text-primary);
  --ui-viewer-quiet-hover-fg: var(--text-primary);
  --ui-viewer-quiet-press-fg: var(--text-primary);
  --ui-viewer-quiet-rest-image: none;
  --ui-viewer-quiet-hover-image: none;
  --ui-viewer-quiet-press-image: none;
`

export const CopyImageButton = () => {
  const touchOptionsVisible = !window.matchMedia('(hover: hover)').matches
  const hasOptions = () =>
    lightboxJpegCopyUnavailable() || lightboxCopySizes().length > 0
  const sizeSuffix = (longEdge?: number) => {
    const image = lightboxImage()
    if (!image || lightboxFilm()?.active()) return ''
    const bytes = estimateCopyBytes(image, longEdge, lightboxResultSize())
    return bytes ? ` (~${formatBytes(bytes)})` : ''
  }
  const hint = () => {
    if (lightboxFilm()?.active()) return 'Copy film image'
    if (!lightboxJpegCopyUnavailable()) return `Copy image${sizeSuffix()}`
    const png = lightboxCopySizes()[0]
    const alternative = png
      ? ` Or copy a PNG up to ${png.label}${sizeSuffix(png.longEdge)}.`
      : ''
    return `This browser cannot copy JPEG. Use Download original${sizeSuffix()} to keep the full-size JPEG.${alternative}`
  }
  const disabled = () =>
    lightboxCopyState() === 'pending' || !!lightboxFilm()?.busy()
  const confirmation = () => {
    const format = lightboxCopy()?.convertedTo()
    return format ? `Copied as ${format}` : 'Image copied'
  }
  const label = () => {
    const state = lightboxCopyState()
    if (state === 'pending') return 'Copying image…'
    if (state === 'success') return `${confirmation()}. Copy again`
    if (state === 'error') return 'Copy failed. Try again'
    return lightboxFilm()?.active() ? 'Copy film image' : 'Copy image'
  }
  const copy = (maxLongEdge?: number) => {
    void lightboxCopy()
      ?.copy(maxLongEdge)
      .catch(() => {})
  }
  let trigger: HTMLButtonElement

  return (
    <div
      aria-busy={() => lightboxCopyState() === 'pending'}
      attr:data-copy-options-open={() =>
        hasOptions() && lightboxCopy()?.expanded()
      }
      on:mousedown={(event: MouseEvent) => event.stopPropagation()}
      on:mouseenter={() => lightboxCopy()?.expanded.set(true)}
      on:mouseleave={(
        event: MouseEvent & { currentTarget: HTMLDivElement },
      ) => {
        const focused = document.activeElement
        if (
          !focused?.matches(':focus-visible') ||
          !event.currentTarget.contains(focused)
        ) {
          lightboxCopy()?.expanded.set(false)
        }
      }}
      on:focusin={() => lightboxCopy()?.expanded.set(true)}
      on:focusout={(event: FocusEvent & { currentTarget: HTMLDivElement }) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          lightboxCopy()?.expanded.set(false)
        }
      }}
      on:keydown={(event: KeyboardEvent) => {
        if (
          event.key === 'Escape' &&
          hasOptions() &&
          lightboxCopy()?.expanded()
        ) {
          event.preventDefault()
          event.stopPropagation()
          trigger.focus({ preventScroll: true })
          lightboxCopy()?.expanded.set(false)
        }
      }}
      css="position: relative; display: flex; align-items: center;"
    >
      <IconButton
        surface="viewer"
        stopPropagation
        label={label}
        title={hint}
        describedBy="copy-image-hint"
        ariaDisabled={lightboxJpegCopyUnavailable}
        css={`
          &[aria-disabled='true'] {
            cursor: default;
            & > svg {
              opacity: 0.45;
            }
          }
        `}
        disabled={disabled}
        ref={(element) => {
          trigger = element
        }}
        onClick={() => {
          lightboxShowControlsFromPointer()
          copy()
        }}
      >
        {() => {
          const state = lightboxCopyState()
          if (state === 'success') return <CheckIcon />
          if (state !== 'pending') return <CopyImageIcon />
          return (
            <span
              aria-hidden="true"
              css={`
                width: 18px;
                height: 18px;
                border: 2px solid currentColor;
                border-right-color: transparent;
                border-radius: 50%;
                animation: copy-image-spin 0.8s linear infinite;
                @keyframes copy-image-spin {
                  to {
                    transform: rotate(360deg);
                  }
                }
                @media (prefers-reduced-motion: reduce) {
                  animation: none;
                }
              `}
            />
          )
        }}
      </IconButton>
      <span id="copy-image-hint" hidden>
        {hint}
      </span>
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        css={`
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        `}
      >
        {() => {
          const state = lightboxCopyState()
          if (state === 'pending') return 'Copying image…'
          if (state === 'success') return confirmation()
          if (state === 'error') return 'Copy failed. Try again.'
          return ''
        }}
      </span>
      {() =>
        (lightboxCopyState() === 'error' ||
          (lightboxCopyState() === 'success' &&
            lightboxCopy()?.convertedTo())) && (
          <span
            css={`
              position: absolute;
              top: calc(100% + 6px);
              right: calc(100% + 6px);
              white-space: nowrap;
              font-size: 12px;
              color: var(--text-primary);
              background: var(--bg-elevated);
              border-radius: var(--radius-sm);
              padding: 4px 8px;
              pointer-events: none;
            `}
          >
            {lightboxCopyState() === 'error'
              ? 'Copy failed. Try again.'
              : confirmation()}
          </span>
        )
      }
      <div
        role="group"
        aria-label="Image export options"
        style:display={() =>
          hasOptions() && (lightboxCopy()?.expanded() || touchOptionsVisible)
            ? 'flex'
            : 'none'
        }
        css={`
          position: absolute;
          top: 100%;
          left: 0;
          padding-top: 6px;
          flex-direction: column;
          gap: 6px;
        `}
      >
        {() =>
          lightboxCopySizes().map(({ label, longEdge }) => (
            <IconButton
              surface="viewer"
              stopPropagation
              onBefore={lightboxShowControlsFromPointer}
              label={() =>
                `${lightboxJpegCopyUnavailable() ? 'Copy PNG up to' : 'Copy at'} ${label}${sizeSuffix(longEdge)}`
              }
              title=""
              disabled={disabled}
              onClick={() => copy(longEdge)}
              css={exportButtonCss}
            >
              {() =>
                `${lightboxJpegCopyUnavailable() ? 'PNG · ' : ''}${label}${sizeSuffix(longEdge)}`
              }
            </IconButton>
          ))
        }
        {() =>
          lightboxJpegCopyUnavailable() && (
            <IconButton
              surface="viewer"
              stopPropagation
              onBefore={lightboxShowControlsFromPointer}
              label="Download original JPEG"
              onClick={() => void downloadLightboxImage().catch(() => {})}
              css={exportButtonCss}
            >
              Download original{() => sizeSuffix()}
            </IconButton>
          )
        }
      </div>
    </div>
  )
}

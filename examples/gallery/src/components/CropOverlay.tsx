import { action, atom } from '@reatom/core'

import type { Edits } from '../image-engine/edits'
import { type Handle, moveCrop, resizeCrop } from '../image-engine/geometry'
import type { CropModel } from '../models/crop'

const handles: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']

type Drag = {
  pointerId: number
  handle?: Handle
  x: number
  y: number
  start: Edits
}

function position(event: PointerEvent, frame: HTMLElement) {
  const rect = frame.parentElement!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  }
}

const percent = (value: number) => value * 100 + '%'

/** Fill the same positioned, transformed parent as the whole-frame canvas. */
export const CropOverlay = ({
  crop,
  zoom,
}: {
  crop: CropModel
  zoom?: () => number
}) => {
  const drag = atom<Drag | null>(null, `${crop.name}._drag`)
  const finish = action((event?: PointerEvent) => {
    const current = drag()
    if (!current || (event && event.pointerId !== current.pointerId)) return
    drag.set(null)
    crop.commit()
  }, `${crop.name}.finish`)
  const { bounds } = crop
  const placement = {
    'style:left': () => percent(bounds().x),
    'style:top': () => percent(bounds().y),
    'style:width': () => percent(bounds().width),
    'style:height': () => percent(bounds().height),
  }
  // Cancel the parent's scale for the handles and the one-pixel lines.
  const extent = () => percent(zoom?.() ?? 1)
  return (
    <div
      css="position:absolute;top:0;left:0;pointer-events:none;transform-origin:top left"
      style:width={extent}
      style:height={extent}
      style:transform={() => 'scale(' + 1 / (zoom?.() ?? 1) + ')'}
    >
      <div aria-hidden="true" css="position:absolute;inset:0;overflow:hidden">
        <div
          css="position:absolute;box-shadow:0 0 0 100vmax rgb(0 0 0 / 58%)"
          {...placement}
        />
      </div>
      <div
        role="group"
        aria-label="Crop frame"
        attr:aria-description="Arrow keys move. Shift and arrow keys resize."
        tabindex={0}
        {...placement}
        ref={() => () => finish()}
        on:pointerdown={(event) => {
          event.stopPropagation()
          if (event.button !== 0 || drag()) return
          event.preventDefault()
          const frame = event.currentTarget
          frame.focus({ preventScroll: true })
          frame.setPointerCapture(event.pointerId)
          const handle = (event.target as HTMLElement).dataset.handle as
            Handle | undefined
          drag.set({
            pointerId: event.pointerId,
            handle,
            start: crop.edits(),
            ...position(event, frame),
          })
        }}
        on:pointermove={(event) => {
          const current = drag()
          if (current?.pointerId !== event.pointerId) return
          event.stopPropagation()
          const point = position(event, event.currentTarget)
          const dx = point.x - current.x
          const dy = point.y - current.y
          crop.change(
            current.handle
              ? resizeCrop(
                  current.start,
                  crop.sourceSize(),
                  current.handle,
                  dx,
                  dy,
                )
              : moveCrop(current.start, crop.sourceSize(), dx, dy),
          )
        }}
        on:pointerup={finish}
        on:pointercancel={finish}
        on:lostpointercapture={finish}
        on:click={(event) => event.stopPropagation()}
        on:dblclick={(event) => event.stopPropagation()}
        on:keydown={(event) => {
          if (event.ctrlKey || event.metaKey || event.altKey || drag()) return
          const dx =
            event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
          const dy =
            event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
          if (!dx && !dy) return
          event.preventDefault()
          event.stopPropagation()
          const frame =
            event.currentTarget.parentElement!.getBoundingClientRect()
          const x = dx / frame.width
          const y = dy / frame.height
          const edits = crop.edits()
          crop.apply(
            event.shiftKey
              ? resizeCrop(edits, crop.sourceSize(), dx ? 'e' : 's', x, y)
              : moveCrop(edits, crop.sourceSize(), x, y),
          )
        }}
        css={`
          position: absolute;
          pointer-events: auto;
          touch-action: none;
          user-select: none;
          cursor: move;
          box-shadow:
            inset 0 0 0 1px white,
            0 0 0 1px #0008;
          &:focus-visible {
            outline: 2px solid white;
            outline-offset: -5px;
            box-shadow: inset 0 0 0 6px #000b;
          }
        `}
      >
        <div
          aria-hidden="true"
          hidden={() => !drag()}
          css={`
            position: absolute;
            pointer-events: none;
            inset: 0;
            background:
              linear-gradient(to right, #fff9 1px, transparent 1px) 0 0 /
                calc(100% / 3) 100%,
              linear-gradient(to bottom, #fff9 1px, transparent 1px) 0 0 / 100%
                calc(100% / 3);
          `}
        />
        {handles.map((handle) => (
          <span
            aria-hidden="true"
            data-handle={handle}
            style:left={
              handle.includes('w') ? '0' : handle.includes('e') ? '100%' : '50%'
            }
            style:top={
              handle.includes('n') ? '0' : handle.includes('s') ? '100%' : '50%'
            }
            style:cursor={handle + '-resize'}
            css={`
              position: absolute;
              transform: translate(-50%, -50%);
              width: 24px;
              height: 24px;
              display: grid;
              place-items: center;
              @media (any-pointer: coarse) {
                width: 44px;
                height: 44px;
              }
              &::before {
                content: '';
                width: 10px;
                height: 10px;
                background: white;
                box-shadow:
                  0 0 0 1px #0008,
                  0 1px 3px #0006;
                border-radius: 2px;
              }
            `}
          />
        ))}
      </div>
    </div>
  )
}

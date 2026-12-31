import { Button, ChoiceButton, IconButton, Slider } from '../design-system'
import { type Adjustment, ADJUSTMENTS, noEdits } from '../image-engine/edits'
import {
  comparing,
  copiedLook,
  copyEdits,
  editedView,
  editorOpen,
  editorTab,
  lightboxEditable,
  lightboxImage,
  pasteEdits,
} from '../model'
import { CropControls } from './CropControls'
import { RedoIcon, UndoIcon } from './Icons'
import { Panel } from './Panel'
import {
  detailsPanelWidth,
  editSheetHeight,
  editSheetMedia,
} from './panelLayout'

const LABELS: Record<Adjustment, string> = {
  exposure: 'Exposure',
  contrast: 'Contrast',
  highlights: 'Highlights',
  shadows: 'Shadows',
  temperature: 'Temperature',
  saturation: 'Saturation',
}

const CompareButton = () => {
  const compare = (on: boolean) => comparing.set(on)
  const holdKey = (event: KeyboardEvent, on: boolean) => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    compare(on)
  }
  return (
    <span
      css="display: contents;"
      on:pointerdown={() => compare(true)}
      on:pointerup={() => compare(false)}
      on:pointerleave={() => compare(false)}
      on:pointercancel={() => compare(false)}
      on:contextmenu={(event: Event) => event.preventDefault()}
      on:keydown={(event: KeyboardEvent) => holdKey(event, true)}
      on:keyup={(event: KeyboardEvent) => holdKey(event, false)}
      on:focusout={() => compare(false)}
      on:click={(event: MouseEvent) => {
        // Screen readers click without a pointer and cannot hold.
        if (event.detail === 0) comparing.toggle()
      }}
    >
      <ChoiceButton
        label="Original"
        size="md"
        title="Hold to see the original"
        selected={comparing}
        disabled={() => !lightboxImage()?.edits()}
        onClick={() => {}}
        css="touch-action: none; user-select: none;"
      />
    </span>
  )
}

const LightControls = () => {
  const history = () => lightboxImage()?.editHistory
  return (
    <div css="display: grid; gap: 14px;">
      {ADJUSTMENTS.map((name) => (
        <Slider
          label={LABELS[name]}
          value={() => lightboxImage()?.edits()?.[name] ?? 0}
          disabled={() => !lightboxEditable()}
          onInput={(amount) => history()?.change({ [name]: amount })}
          onCommit={() => history()?.commit()}
        />
      ))}
      <div css="display: flex; flex-wrap: wrap; gap: 8px;">
        <Button
          appearance="quiet"
          size="sm"
          label="Copy edits"
          title="Copy light and colour"
          onClick={copyEdits}
        />
        <Button
          appearance="quiet"
          size="sm"
          label="Paste edits"
          title="Paste light and colour"
          disabled={() => !copiedLook() || !lightboxEditable()}
          onClick={() => void pasteEdits().catch(() => {})}
        />
      </div>
    </div>
  )
}

export const EditPanel = () => {
  const history = () => lightboxImage()?.editHistory
  const disabled = () => !lightboxEditable() || !!editedView()?.error()

  return (
    <Panel
      label="Edit photo"
      closeLabel="Close editor"
      open={editorOpen}
      onClose={editorOpen.setFalse}
      width={detailsPanelWidth}
      css={`
        z-index: 1150;
        padding: 20px 16px;
        /* The photo stays above the controls, whatever frame a theme has.
           The repeated & outweighs the rules of the themes. */
        @media ${editSheetMedia} {
          &&&& {
            inset: auto 0 0 0;
            border-radius: 0;
            width: 100%;
            max-width: none;
            height: ${editSheetHeight};
            padding: 12px 16px;
            border-top: var(--border-width) var(--border-style) var(--border);
            overflow-y: auto;
          }
          &&&&[data-open='false'] {
            transform: translateY(100%);
          }
        }
      `}
    >
      {() => {
        if (!editorOpen()) return null
        return (
          <div
            ref={(element) => {
              let frame = 0
              // A slider can take the focus once the file is known to be a
              // still picture. Later photos keep the focus where it is.
              const unsubscribe = lightboxEditable.subscribe((editable) => {
                if (!editable || frame) return
                frame = requestAnimationFrame(() =>
                  element
                    .querySelector('input')
                    ?.focus({ preventScroll: true }),
                )
              })
              return () => {
                unsubscribe()
                cancelAnimationFrame(frame)
                document.getElementById('gallery-lightbox')?.focus()
              }
            }}
            css="display: grid; gap: 14px;"
          >
            <div css="display: flex; flex-wrap: wrap; gap: 8px; align-items: center;">
              <IconButton
                label="Undo"
                disabled={() => !history()?.canUndo()}
                onClick={() => history()?.undo()}
              >
                <UndoIcon />
              </IconButton>
              <IconButton
                label="Redo"
                disabled={() => !history()?.canRedo()}
                onClick={() => history()?.redo()}
              >
                <RedoIcon />
              </IconButton>
              <span css="flex: 1;" />
              <CompareButton />
              <Button
                appearance="quiet"
                label="Reset"
                disabled={() => !lightboxImage()?.edits()}
                onClick={() => {
                  history()?.apply(noEdits)
                }}
              />
            </div>
            <p
              role="status"
              css="margin: 0; font-size: 12px; color: var(--text-secondary); &:empty { display: none; }"
            >
              {() => {
                if (editedView()?.error()) return 'This photo cannot be opened.'
                if (lightboxEditable() === false)
                  return 'Animated, vector and very large files cannot be edited.'
                return ''
              }}
            </p>
            <div
              role="group"
              aria-label="Tools"
              css="display: grid; grid-template-columns: 1fr 1fr; gap: 6px;"
            >
              <ChoiceButton
                label="Light"
                selected={() => editorTab() === 'light'}
                onClick={editorTab.setLight}
              />
              <ChoiceButton
                label="Crop"
                selected={() => editorTab() === 'crop'}
                onClick={editorTab.setCrop}
              />
            </div>
            {() => {
              if (editorTab() === 'light') return <LightControls />
              const view = editedView()
              // A ratio needs the size of the finished picture.
              return view?.ready() ? <CropControls crop={view.crop} /> : null
            }}
          </div>
        )
      }}
    </Panel>
  )
}

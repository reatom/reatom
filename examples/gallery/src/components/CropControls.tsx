import { ChoiceButton, IconButton, Slider } from '../design-system'
import { ASPECTS } from '../image-engine/edits'
import { chooseAspect, flip, swapAspect, turn } from '../image-engine/geometry'
import type { CropModel } from '../models/crop'
import {
  FlipIcon,
  RotateLeftIcon,
  RotateRightIcon,
  SwapSidesIcon,
} from './Icons'

export const CropControls = ({ crop }: { crop: CropModel }) => {
  const { edits, sourceSize, apply } = crop
  return (
    <div css="display: grid; gap: 14px;">
      <div css="display: flex; gap: 8px;">
        <IconButton
          label="Rotate left"
          onClick={() => apply(turn(edits(), -1))}
        >
          <RotateLeftIcon />
        </IconButton>
        <IconButton
          label="Rotate right"
          onClick={() => apply(turn(edits(), 1))}
        >
          <RotateRightIcon />
        </IconButton>
        <IconButton
          label="Flip horizontally"
          onClick={() => apply(flip(edits()))}
        >
          <FlipIcon />
        </IconButton>
        <span css="flex: 1;" />
        <IconButton
          label="Swap sides of the ratio"
          disabled={() => edits().aspect === 'Free' || edits().aspect === '1:1'}
          onClick={() => apply(swapAspect(edits(), sourceSize()))}
        >
          <SwapSidesIcon />
        </IconButton>
      </div>
      <div
        role="group"
        aria-label="Aspect ratio"
        css="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px;"
      >
        {ASPECTS.map((aspect) => (
          <ChoiceButton
            label={() =>
              edits().aspect === aspect && edits().swapped
                ? aspect.split(':').reverse().join(':')
                : aspect
            }
            selected={() => edits().aspect === aspect}
            onClick={() => apply(chooseAspect(edits(), sourceSize(), aspect))}
          />
        ))}
      </div>
      <Slider
        label="Straighten"
        value={() => edits().angle}
        valueText={() => `${edits().angle}°`}
        min={-45}
        max={45}
        step={0.1}
        onInput={(angle) => crop.change({ ...edits(), angle })}
        onCommit={crop.commit}
      />
    </div>
  )
}

import { atom, reatomBoolean } from '@reatom/core'
import type { Meta, StoryObj } from '@storybook/html'
import { button, role, type StoryContext } from 'kahraman'
import { expect } from 'storybook/test'

import { StoryWrapper } from '../../shared/StoryWrapper'
import { createGalleryActor } from '../../testing/actor'
import { assertFocusVisible, assertHoverChangesPaint } from '../testing/paint'
import { Button } from './Button'
import { ChoiceButton } from './ChoiceButton'
import { IconButton } from './IconButton'
import { Switch } from './Switch'

const selected = atom(true, 'controlStates.selected')
const checked = reatomBoolean(false, 'controlStates.checked')
const actionCount = atom(0, 'controlStates.actionCount')
const onAction = () => actionCount.set((count) => count + 1)

const Specimen = () => (
  <div css="display: flex; flex-wrap: wrap; gap: 12px; align-items: center;">
    <output aria-label="Actions">{actionCount}</output>
    <Button label="Save" onClick={onAction} />
    <Button appearance="quiet" label="Cancel" onClick={onAction} />
    <ChoiceButton
      label="Unselected"
      selected={() => false}
      onClick={onAction}
    />
    <ChoiceButton
      label="Selected"
      selected={selected}
      onClick={() => selected.set((value) => !value)}
    />
    <Switch label="Enabled" checked={checked} onToggle={checked.toggle} />
    <Button label="Disabled" onClick={onAction} disabled />
    <IconButton label="Favorite" selected={selected} onClick={onAction}>
      <span aria-hidden="true">★</span>
    </IconButton>
    <IconButton
      label="Sized"
      onClick={onAction}
      css="width: 24px; height: 24px;"
    >
      <span aria-hidden="true">★</span>
    </IconButton>
    <Button label="Small action" size="sm" onClick={onAction} />
    <Button label="Medium action" size="md" onClick={onAction} />
    <Button label="Large action" size="lg" onClick={onAction} />
  </div>
)

export default { title: 'Design System/ControlStates' } satisfies Meta

function controls(context: StoryContext) {
  return createGalleryActor(context).extend((I) => ({
    async seeButtonSize(label: string, minHeight: string, padding: string) {
      const style = getComputedStyle(await I.see(button(label)))
      await expect(style.minHeight).toBe(minHeight)
      await expect(style.padding).toBe(padding)
    },
    async seeFontSize(label: string, size: string) {
      const style = getComputedStyle(await I.see(button(label)))
      await expect(style.fontSize).toBe(size)
    },
    async seeIconWidth(label: string, width: string) {
      const style = getComputedStyle(await I.see(button(label)))
      await expect(style.width).toBe(width)
    },
    async seeButtonHover(label: string) {
      await assertHoverChangesPaint(await I.see(button(label)))
    },
    async seeSwitchHover(label: string) {
      await assertHoverChangesPaint(await I.see(role('switch', label)))
    },
    async seeFocusRing(label: string) {
      await assertFocusVisible(await I.see(button(label)))
    },
    async tryDisabledButton(label: string) {
      await I.seeDisabled(button(label))
      // Native activation must also respect disabled when CSS blocks pointer input.
      const disabled = await I.see(button(label))
      disabled.click()
    },
    async seeActionCount(count: number) {
      const output = await I.see(role('status', 'Actions'))
      await expect(output.textContent).toBe(String(count))
    },
  }))
}

export const CartoonLight: StoryObj = {
  render: () => (
    <StoryWrapper pack="cartoon" mode="light">
      <Specimen />
    </StoryWrapper>
  ),
  play: async (context) => {
    const I = controls(context)
    await I.seeFontSize('Unselected', '13px')
    await I.see(button('Unselected').options({ pressed: false }))
    await I.see(button('Selected').options({ pressed: true }))
    await I.see(role('switch', 'Enabled').options({ checked: false }))
    if (import.meta.env.TEST) {
      await I.seeButtonHover('Unselected')
      await I.seeButtonHover('Selected')
      await I.seeSwitchHover('Enabled')
    }
    await I.seeFocusRing('Cancel')
    await I.seeIconWidth('Sized', '24px')
    await I.seeButtonSize('Small action', '28px', '5px 10px')
    await I.seeButtonSize('Medium action', '32px', '7px 13px')
    await I.seeButtonSize('Large action', '48px', '13px 26px')
    await I.seeFontSize('Large action', '16px')
    await I.tryDisabledButton('Disabled')
    await I.seeActionCount(0)
    await I.click(button('Save'))
    await I.seeActionCount(1)
  },
}

export const CartoonDark: StoryObj = {
  render: () => (
    <StoryWrapper pack="cartoon" mode="dark">
      <Specimen />
    </StoryWrapper>
  ),
  play: async (context) => {
    const I = controls(context)
    await I.see(button('Unselected').options({ pressed: false }))
    await I.see(button('Selected').options({ pressed: true }))
    await I.see(role('switch', 'Enabled').options({ checked: false }))
    if (import.meta.env.TEST) {
      await I.seeButtonHover('Unselected')
      await I.seeButtonHover('Selected')
      await I.seeSwitchHover('Enabled')
    }
  },
}

export const BlueprintLightSizes: StoryObj = {
  render: () => (
    <StoryWrapper pack="blueprint" mode="light">
      <div css="display: flex; flex-wrap: wrap; gap: 12px; align-items: center;">
        <Button label="Small action" size="sm" onClick={onAction} />
        <Button label="Medium action" size="md" onClick={onAction} />
        <Button label="Large action" size="lg" onClick={onAction} />
      </div>
    </StoryWrapper>
  ),
  play: async (context) => {
    const I = controls(context)
    await I.seeButtonSize('Small action', '28px', '5px 10px')
    await I.seeFontSize('Small action', '13px')
    await I.seeButtonSize('Medium action', '32px', '7px 13px')
    await I.seeFontSize('Medium action', '13px')
    await I.seeButtonSize('Large action', '48px', '13px 26px')
    await I.seeFontSize('Large action', '16px')
  },
}

export const ReverseMountOrder: StoryObj = {
  render: () => (
    <div>
      <StoryWrapper pack="paper" mode="light">
        <p>Paper specimen</p>
        <Button label="Paper first" onClick={onAction} />
      </StoryWrapper>
      <StoryWrapper pack="cartoon" mode="light">
        <Button label="Cartoon second" onClick={onAction} />
      </StoryWrapper>
    </div>
  ),
  play: async (context) => {
    const I = controls(context)
    await I.see(button('Paper first'))
    await I.see(button('Cartoon second'))
    if (import.meta.env.TEST) {
      await I.seeButtonHover('Paper first')
      await I.seeButtonHover('Cartoon second')
    }
  },
}

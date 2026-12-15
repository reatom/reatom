import { atom } from '@reatom/core'
import type { Meta, StoryObj } from '@storybook/html'
import { spyOn, userEvent } from 'storybook/test'

import { button, createActor, heading, text } from '../../../.storybook/helpers'
import { ADMIN_FRAME } from '../../root'
import { Inspector } from '../../view/inspector'
import { renderDesignCanvas } from './canvas'

const I = createActor()

const meta = {
  title: 'Design System/Inspector',
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
  },
  beforeEach: (context) => void I.init(context),
} satisfies Meta

export default meta

type Story = StoryObj<typeof meta>

function inspectorCanvas(child: Element) {
  return renderDesignCanvas(
    <div
      css={`
        display: grid;
        gap: var(--admin-space-12);
        padding: var(--admin-space-16);
      `}
    >
      <h1>Payload</h1>
      {child}
    </div>,
  )
}

export const NestedValue: Story = {
  name: 'Nested field stays hidden until the value opens',
  render: () =>
    ADMIN_FRAME.run(() => {
      const value = atom([{ count: 1 }], '_Admin.stories.ds.inspector.nested')
      return inspectorCanvas(<Inspector value={value} name="state" />)
    }),
  play: async ({ canvasElement }) => {
    await I.see(heading('Payload'))
    await I.see(text('state ='))
    await I.dontSee(text('count'))
    await I.seeAttribute(button('Array(1) ['), 'aria-expanded', 'false')

    await I.click(button('Array(1) ['))
    await I.see(text('count').wait())
    await I.seeAttribute(button('Array(1) ['), 'aria-expanded', 'true')

    const bounds = (selector: string) =>
      canvasElement.querySelector(selector)!.getBoundingClientRect()
    const name = bounds('[data-label]')
    if (
      bounds('[data-arrow]').right > name.left ||
      name.right !== bounds('[data-tag]').left ||
      name.right !== bounds('[data-end]').left
    )
      throw new Error(
        'Named root should separate the arrow, name and opening tag',
      )

    await userEvent.keyboard('{Enter}')
    await I.seeAttribute(button('Array(1) ['), 'aria-expanded', 'false')
    await I.dontSee(text('count'))
  },
}

export const UndefinedValue: Story = {
  name: 'Undefined value reads as undefined',
  render: () =>
    ADMIN_FRAME.run(() => {
      const value = atom(undefined, '_Admin.stories.ds.inspector.empty')
      return inspectorCanvas(<Inspector value={value} />)
    }),
  play: async () => {
    await I.see(heading('Payload'))
    await I.see(text('undefined').wait())
    await I.see(button('Actions for $'))
  },
}

export const FieldActions: Story = {
  name: 'Copy a full value and its path, then inspect it in the console',
  render: () =>
    ADMIN_FRAME.run(() => {
      const data = {
        active: true,
        'Symbol(Reatom linked list owner)': 'a useful property value',
        'chat.history': [{ message: 'a'.repeat(140) }],
        count: 25,
      }
      const value = atom(data, '_Admin.stories.ds.inspector.actions')
      return inspectorCanvas(
        <Inspector value={value} hooks={{ initiallyExpanded: () => true }} />,
      )
    }),
  play: async ({ canvasElement }) => {
    const path = '$["chat.history"][0].message'
    const copy = spyOn(navigator.clipboard, 'writeText').mockResolvedValue(
      undefined,
    )
    const log = spyOn(console, 'log').mockImplementation(() => {})
    try {
      await I.see(button('Show truncated').wait())
      await I.click(button('Actions for $'))
      await userEvent.keyboard('{Tab}{Escape}')
      await I.dontSee(button('Copy value for $'))
      await userEvent.keyboard('{Enter}')
      await I.see(button('Copy value for $'))
      await userEvent.keyboard('{Escape}')
      await I.click(button(`Actions for ${path}`))
      await I.click(button(`Copy value for ${path}`))
      await I.see(text('Copied').wait())
      if (copy.mock.calls.at(-1)?.[0] !== 'a'.repeat(140))
        throw new Error('Value was truncated')
      await I.click(button(`Actions for ${path}`))
      await I.click(button(`Copy path for ${path}`))
      await I.see(text('Path copied').wait())
      if (copy.mock.calls.at(-1)?.[0] !== path)
        throw new Error('Unexpected clipboard path')
      await I.click(button(`Actions for ${path}`))
      await I.click(button(`Log to console for ${path}`))
      await I.see(text('Logged').wait())
      if (
        !log.mock.calls.some(
          ([label, item]: unknown[]) =>
            label === path && item === 'a'.repeat(140),
        )
      )
        throw new Error('Missing console value')
      copy.mockRejectedValueOnce(new Error('Clipboard unavailable'))
      await I.click(button('Actions for $.count'))
      await I.click(button('Copy value for $.count'))
      await I.see(text('Copy failed').wait())

      const inspector = canvasElement.querySelector<HTMLElement>(
        '[data-reatom-name="Inspector"]',
      )!
      const line = (key: string) =>
        inspector.querySelector<HTMLElement>(
          `[data-inspector-key="${key}"] > [data-line]`,
        )!
      const left = (key: string) =>
        line(key)
          .querySelector('[data-inspector-leaf], [data-summary]')!
          .getBoundingClientRect().left
      for (const width of [220, 360, 640]) {
        inspector.style.width = `${width}px`
        if (
          left('count') >= left('active') ||
          left('active') >= left('chat.history')
        )
          throw new Error('Values should immediately follow their own keys')
        const row = line('Symbol(Reatom linked list owner)')
        const label = row.querySelector<HTMLElement>('[data-label]')!
        const key = label.firstElementChild!
        if (
          label.clientWidth > Math.ceil(row.clientWidth / 3) ||
          key.scrollWidth <= key.clientWidth ||
          key.clientHeight > 18
        )
          throw new Error(
            'Expected a truncated one-line key within a third of the row',
          )
      }
      inspector.style.removeProperty('width')
    } finally {
      copy.mockRestore()
      log.mockRestore()
    }
  },
}

export const LargeValue: Story = {
  name: 'Page through large collections and follow a deep branch safely',
  render: () =>
    ADMIN_FRAME.run(() => {
      const data: Record<string, unknown> = {
        items: Array.from({ length: 10000 }, (_, i) => i),
      }
      data.self = data
      let deep: unknown = 'end'
      for (let i = 0; i < 1000; i++) deep = { next: deep }
      data.deep = deep
      return inspectorCanvas(
        <Inspector
          value={atom(data, '_Admin.stories.ds.inspector.large')}
          hooks={{ initiallyExpanded: () => true }}
        />,
      )
    }),
  play: async () => {
    await I.see(text('[Circular]').wait())
    await I.see(button('Actions for $.items[19]'))
    await I.dontSee(button('Actions for $.items[20]'))
    await I.click(button('… more'))
    await I.see(button('Actions for $.items[39]').wait())
    await I.dontSee(button('Actions for $.items[40]'))
    await I.dontSee(text('"end"'))
  },
}

export const StateFields: Story = {
  name: 'Timeline links line up before keys and preserve folding',
  render: () =>
    ADMIN_FRAME.run(() => {
      const value = atom(
        {
          app: { view: 'chat' },
          auth: [true],
          ready: true,
          title: 'The current conversation has a longer title',
        },
        '_Admin.stories.ds.inspector.state',
      )
      const selected = atom('', '_Admin.stories.ds.inspector.selected')
      return inspectorCanvas(
        <div>
          <Inspector
            value={value}
            defaultExpanded
            hooks={{
              fieldActions: (key) =>
                key === 'auth' || key === 'ready'
                  ? [
                      {
                        label: `Show ${key} on the timeline`,
                        onClick: () => selected.set(key),
                      },
                    ]
                  : [],
            }}
          />
          <span>{() => selected() && `Selected ${selected()}`}</span>
        </div>,
      )
    }),
  play: async ({ canvasElement }) => {
    await I.see(button('Show auth on the timeline').wait())
    const inspector = canvasElement.querySelector<HTMLElement>(
      '[data-reatom-name="Inspector"]',
    )!
    const field = (key: string) =>
      inspector.querySelector<HTMLElement>(`[data-inspector-key="${key}"]`)!
    const box = (row: Element, selector: string) =>
      row.querySelector(selector)!.getBoundingClientRect()
    const label = (key: string) => box(field(key), '[data-label] > span')
    const auth = field('auth')
    const toggle = button('Array(1) [').within(auth)
    const rowHeight = matchMedia('(pointer: coarse)').matches ? 32 : 24

    // Inspect geometry because keyboard focus and names alone cannot detect
    // the icons pushing key text off its baseline or shifting a sibling.
    function checkRows() {
      const arrow = box(auth, '[data-arrow]')
      const link = box(auth, '[data-links] button')
      const close = auth.querySelector('[data-close]')
      if (
        close &&
        close.getBoundingClientRect().right >
          box(auth, '[data-tools]').left + 0.1
      )
        throw new Error('Collapsed bracket must fit before the actions')
      const ready = field('ready')
      const textBox = (selector: string) => {
        const range = document.createRange()
        range.selectNodeContents(ready.querySelector(selector)!)
        return range.getBoundingClientRect()
      }
      const value = textBox('[data-inspector-leaf] > span')
      if (
        arrow.right > link.left ||
        link.top !== arrow.top ||
        link.height !== rowHeight
      )
        throw new Error(
          'Expected separate disclosure and timeline slots before the key',
        )
      for (const key of ['app', 'auth', 'ready']) {
        if (
          label(key).left !== link.right ||
          box(field(key), '[data-line]').height !== rowHeight
        )
          throw new Error(`Misaligned state field ${key}`)
      }
      const colon = textBox('[data-label] > span:last-child')
      if (
        textBox('[data-label] > span').top !== value.top ||
        colon.top !== value.top ||
        Math.abs(value.left - colon.right - colon.width) > 0.1
      )
        throw new Error(
          'Expected one space after the colon on the same baseline',
        )
      const root = inspector.firstElementChild!
      if (
        box(root, ':scope > [data-end]').left !==
        box(root, '[data-summary] button').left
      )
        throw new Error('Root closing brace must line up with its opening tag')
    }
    try {
      for (const width of [220, 500]) {
        inspector.style.width = `${width}px`
        checkRows()
        await I.click(button('Show auth on the timeline'))
        await I.see(text('Selected auth'))
        await I.seeAttribute(toggle, 'aria-expanded', 'false')
        await I.click(toggle)
        await I.see(button('Actions for $.auth[0]').wait())
        checkRows()
        if (
          box(auth, ':scope > [data-end]').left !== label('auth').left ||
          label('0').left !== label('auth').left + rowHeight / 2 + 1
        )
          throw new Error(
            'Expected closing bracket under key and no unused child action slot',
          )
        await I.click(toggle)
        await I.seeAttribute(toggle, 'aria-expanded', 'false')
      }
      await I.click(button('Object {').within(field('app')))
      await I.see(text('view').wait())
      if (box(field('app'), ':scope > [data-end]').left !== label('app').left)
        throw new Error('Expected closing brace under its key')
    } finally {
      inspector.style.removeProperty('width')
    }
  },
}

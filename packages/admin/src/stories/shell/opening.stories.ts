import type { Meta, StoryObj } from '@storybook/html'
import { button, createActor } from '../../../.storybook/helpers'
import { getAdminRoot } from '../../testing/admin-root'
import { registerStoryCleanup } from '../../testing/storybook-runtime'
import { createOtlpAdminApp } from '../../view/otlp'
import type { AdminViewOptions } from '../../view/otlp'

const I = createActor()
const meta = {
  title: 'Admin/Shell/Opening',
  tags: ['@smoke'],
  parameters: { layout: 'fullscreen' },
  beforeEach: (context) => void I.init(context),
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

const render = () => {
  const story = document.createElement('div')
  story.style.height = '100vh'
  return story
}
function mount(story: HTMLElement, viewOptions: AdminViewOptions) {
  const host = document.createElement('div')
  host.style.height = '100%'
  story.append(host)
  const app = createOtlpAdminApp(
    host,
    { sourceId: 'opening-story', resource: {} },
    [],
    viewOptions,
  )
  registerStoryCleanup(() => {
    app.unmount()
    host.remove()
  })
}

export const FloatingLauncher: Story = {
  name: 'Floating view starts with a launcher and uses native open controls',
  render,
  play: async ({ canvasElement }) => {
    mount(canvasElement, { floating: true })
    await I.see(button('Open Reatom Admin').within(getAdminRoot()).wait())
    await I.dontSee(button('Pause').within(getAdminRoot()))
    await I.click(button('Open Reatom Admin').within(getAdminRoot()))
    await I.see(button('Pause').within(getAdminRoot()).wait())
    await I.click(button('Minimize').within(getAdminRoot()))
    await I.see(button('Show admin').within(getAdminRoot()).wait())
    await I.click(button('Show admin').within(getAdminRoot()))
    await I.see(button('Pause').within(getAdminRoot()).wait())
    await I.click(button('Close').within(getAdminRoot()))
    await I.see(button('Open Reatom Admin').within(getAdminRoot()).wait())
    await I.click(button('Open Reatom Admin').within(getAdminRoot()))
    await I.see(button('Pause').within(getAdminRoot()).wait())
  },
}
export const EmbeddedLauncher: Story = {
  name: 'Embedded view starts with a launcher before any interaction',
  render,
  play: async ({ canvasElement }) => {
    mount(canvasElement, {})
    await I.see(button('Open Reatom Admin').within(getAdminRoot()).wait())
    await I.dontSee(button('Pause').within(getAdminRoot()))
    await I.click(button('Open Reatom Admin').within(getAdminRoot()))
    await I.see(button('Pause').within(getAdminRoot()).wait())
  },
}
export const InitiallyOpen: Story = {
  name: 'Explicit initialOpen shows the panel immediately',
  render,
  play: async ({ canvasElement }) => {
    mount(canvasElement, { floating: true, initialOpen: true })
    await I.see(button('Pause').within(getAdminRoot()).wait())
    await I.dontSee(button('Open Reatom Admin').within(getAdminRoot()))
  },
}

import type { Meta, StoryObj } from '@storybook/html'
import { http, HttpResponse, type PathParams } from 'msw'
import { expect as storybookExpect, waitFor } from 'storybook/test'

import { button, createActor, role } from '../../../.storybook/helpers'
import type { OtlpAdmin, OtlpProviderPage } from '../../otlp'
import { ADMIN_FRAME } from '../../root'
import { getAdminRoot } from '../../testing/admin-root'
import { renderOtlpChrome } from './boot'

const expect = storybookExpect as unknown as (typeof import('vitest'))['expect']
const I = createActor()
let admin: OtlpAdmin
let failedPage = false
let releaseBefore: (() => void) | undefined
const endpoint = '/admin-otel-pages'
const cursor = (page: number) => `opaque-window-${page}-token`
const record = (index: number, revision = '') => ({
  id: `event-${index}`,
  record: {
    eventName: `remote.event.${index}${revision}`,
    timeUnixNano: String(BigInt(index) * 1_000_000n),
    body: { stringValue: `Remote log ${index}` },
    attributes: [{ key: 'page.event', value: { intValue: String(index) } }],
  },
})
const page = (index: number): OtlpProviderPage => ({
  // Boundary entities deliberately overlap with the adjacent page.
  items: Array.from({ length: 101 }, (_, offset) =>
    record(index * 100 + offset),
  ),
  before: index === 127 ? null : cursor(index - 1),
  after: index === 129 ? null : cursor(index + 1),
  total: 301,
})

const handler = http.get(endpoint, ({ request }) => {
  const location = new URL(request.url).searchParams.get('cursor')
  const index = [127, 128, 129].find((index) => cursor(index) === location)
  return index
    ? new HttpResponse<string>(JSON.stringify(page(index)), {
        headers: { 'Content-Type': 'application/json' },
      })
    : new HttpResponse<string>(null, { status: 400 })
})

const meta = {
  title: 'OTLP/Remote pagination',
  tags: ['@smoke'],
  parameters: {
    layout: 'fullscreen',
    msw: { handlers: { remoteOtel: handler } },
  },
  beforeEach: (context) => {
    I.init(context)
    failedPage = false
    releaseAfter = undefined
    releaseBefore = undefined
    releaseStale = undefined
    staleDelivered = false
  },
  render: () =>
    renderOtlpChrome(
      [],
      { 'service.name': 'remote-pagination' },
      {
        source: 'remote',
        provider: {
          initialPosition: cursor(128),
          async query({ position, direction, limit, filter, signal }) {
            const query = new URLSearchParams({
              cursor: position,
              direction,
              limit: String(limit),
              filter: JSON.stringify(filter),
            })
            const response = await fetch(`${endpoint}?${query}`, { signal })
            if (!response.ok)
              throw new Error(`Remote records ${response.status}`)
            return response.json() as Promise<OtlpProviderPage>
          },
        },
        onReady: (app) => {
          admin = app.admin
        },
      },
    ),
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const BrowseAroundPage128: Story = {
  name: 'Page 128, older and newer records',
  parameters: {
    msw: {
      handlers: {
        remoteOtel: http.get(endpoint, async ({ request }) => {
          const params = new URL(request.url).searchParams
          if (params.get('direction') === 'before')
            await new Promise<void>((resolve) => {
              releaseBefore = resolve
            })
          const index = [127, 128, 129].find(
            (index) => cursor(index) === params.get('cursor'),
          )!
          return new HttpResponse<string>(JSON.stringify(page(index)), {
            headers: { 'Content-Type': 'application/json' },
          })
        }),
      },
    },
  },
  play: async () => {
    const root = getAdminRoot()
    const grid = await I.see(role('grid', 'Causal records').within(root).wait())
    await waitFor(() =>
      expect(
        ADMIN_FRAME.run(() => admin.records().length),
      ).toBeGreaterThanOrEqual(101),
    )
    const selected = ADMIN_FRAME.run(() =>
      admin.records().find((record) => record.name === 'remote.event.12850')!,
    )
    ADMIN_FRAME.run(() => admin.selectRecord(selected))
    const identity = selected
    // Scroll geometry is the browser boundary; demand comes from the real view.
    grid.scrollTop = 30 * 36
    await waitFor(() =>
      expect(ADMIN_FRAME.run(() => admin.causal.virtual.scrollOffset())).toBe(
        30 * 36,
      ),
    )
    grid.scrollTop = 0
    await waitFor(() =>
      expect(ADMIN_FRAME.run(() => admin.causal.virtual.scrollOffset())).toBe(
        0,
      ),
    )
    await waitFor(() => expect(releaseBefore).toBeTypeOf('function'))
    releaseBefore!()
    await waitFor(() =>
      expect(
        ADMIN_FRAME.run(() =>
          admin
            .records()
            .some((record) => record.name === 'remote.event.12700'),
        ),
      ).toBe(true),
    )
    await waitFor(() => expect(grid.scrollTop).toBe(100 * 36))
    expect(ADMIN_FRAME.run(() => admin.store.byId(identity.id))).toBe(identity)
    expect(ADMIN_FRAME.run(() => admin.selectedRecord())).toBe(identity)
    grid.scrollTop = grid.scrollHeight
    await waitFor(() =>
      expect(ADMIN_FRAME.run(() => admin.records().length)).toBe(301),
    )
    expect(
      new Set(ADMIN_FRAME.run(() => admin.records().map((record) => record.id)))
        .size,
    ).toBe(301)
  },
}

let releaseAfter: (() => void) | undefined
export const KeyboardBeyondLoadedEdge: Story = {
  parameters: {
    msw: {
      handlers: {
        remoteOtel: http.get(endpoint, async ({ request }) => {
          const params = new URL(request.url).searchParams
          if (params.get('direction') === 'after')
            await new Promise<void>((resolve) => {
              releaseAfter = resolve
            })
          const index = [127, 128, 129].find(
            (index) => cursor(index) === params.get('cursor'),
          )!
          return new HttpResponse<string>(JSON.stringify(page(index)), {
            headers: { 'Content-Type': 'application/json' },
          })
        }),
      },
    },
  },
  play: async () => {
    const root = getAdminRoot()
    const grid = await I.see(role('grid', 'Causal records').within(root).wait())
    await waitFor(() =>
      expect(
        ADMIN_FRAME.run(() => admin.records().length),
      ).toBeGreaterThanOrEqual(101),
    )
    grid.scrollTop = grid.scrollHeight
    await I.click(role('row', 'remote.event.12900').within(root).wait())
    await I.see(role('status', 'Loading remote records').within(root).wait())
    await I.press('{ArrowDown}')
    await waitFor(() => expect(releaseAfter).toBeTypeOf('function'))
    releaseAfter!()
    await I.waitExit(role('status', 'Loading remote records').within(root))
    await I.seeAttribute(
      role('row', 'remote.event.12901').within(root).wait(),
      'aria-selected',
      'true',
    )
  },
}

export const RecoverFailedPage: Story = {
  parameters: {
    msw: {
      handlers: {
        remoteOtel: http.get(
          endpoint,
          (() => {
            return ({ request }) => {
              if (!failedPage) {
                failedPage = true
                return new HttpResponse<string>(null, { status: 503 })
              }
              const location = new URL(request.url).searchParams.get('cursor')
              const index = [127, 128, 129].find(
                (index) => cursor(index) === location,
              )!
              return new HttpResponse<string>(JSON.stringify(page(index)), {
                headers: { 'Content-Type': 'application/json' },
              })
            }
          })(),
        ),
      },
    },
  },
  play: async () => {
    const root = getAdminRoot()
    await I.see(role('alert').within(root).wait())
    await I.click(button('Retry remote records').within(root))
    await I.waitExit(role('status', 'Loading remote records').within(root))
    await I.dontSee(role('alert').within(root))
    await waitFor(() =>
      expect(
        ADMIN_FRAME.run(() => admin.records().length),
      ).toBeGreaterThanOrEqual(101),
    )
  },
}

let releaseStale: (() => void) | undefined
let staleDelivered = false
type QueryPage = {
  items: ReturnType<typeof record>[]
  before: null
  after: null
}
export const QuerySupersedesLateResponse: Story = {
  parameters: {
    msw: {
      handlers: {
        remoteOtel: http.get<PathParams, never, string | QueryPage>(
          endpoint,
          async ({ request }) => {
            const query = JSON.parse(
              new URL(request.url).searchParams.get('filter') ?? '{}',
            ) as { name?: string }
            if (query.name === 'stale') {
              await new Promise<void>((resolve) => {
                releaseStale = resolve
              })
              staleDelivered = true
            }
            if (query.name === 'fresh' || query.name === 'stale') {
              const item = record(query.name === 'fresh' ? 90001 : 90000)
              item.record.eventName = query.name
              return HttpResponse.json<QueryPage>({
                items: [item],
                before: null,
                after: null,
              })
            }
            return new HttpResponse<string>(JSON.stringify(page(128)), {
              headers: { 'Content-Type': 'application/json' },
            })
          },
        ),
      },
    },
  },
  play: async () => {
    const root = getAdminRoot()
    await waitFor(() =>
      expect(ADMIN_FRAME.run(() => admin.records().length)).toBe(101),
    )
    const search = role('searchbox', 'Name').within(root)
    await I.fill(search, 'stale')
    await waitFor(() => expect(releaseStale).toBeTypeOf('function'))
    // userEvent.clear checks document.activeElement and cannot cross this shadow root.
    const input = (await I.see(search)) as HTMLInputElement
    input.focus()
    input.setSelectionRange(0, input.value.length)
    await I.press('{Backspace}')
    await I.fill(search, 'fresh')
    await I.see(role('row', 'fresh').within(root).wait())
    releaseStale!()
    await waitFor(() => expect(staleDelivered).toBe(true))
    await I.dontSee(role('row', 'stale').within(root))
    expect(
      ADMIN_FRAME.run(() => admin.records().map((record) => record.name)),
    ).toEqual(['fresh'])
  },
}

export const ContinueThroughEmptyPages: Story = {
  parameters: {
    msw: {
      handlers: {
        remoteOtel: http.get(endpoint, ({ request }) => {
          const position = new URL(request.url).searchParams.get('cursor')!
          const index = position.startsWith('empty-')
            ? Number(position.slice(6))
            : 0
          return new HttpResponse<string>(
            JSON.stringify({
              items: index === 5 ? [record(15000)] : [],
              before: null,
              after: index === 5 ? null : `empty-${index + 1}`,
            }),
            { headers: { 'Content-Type': 'application/json' } },
          )
        }),
      },
    },
  },
  play: async () => {
    const root = getAdminRoot()
    await I.see(button('Continue loading records').within(root).wait())
    expect(ADMIN_FRAME.run(() => admin.remote!().after)).toBe('empty-4')
    await I.click(button('Continue loading records').within(root))
    await I.waitExit(role('status', 'Loading remote records').within(root))
    await I.see(role('row', 'remote.event.15000').within(root).wait())
    await I.dontSee(button('Continue loading records').within(root))
  },
}

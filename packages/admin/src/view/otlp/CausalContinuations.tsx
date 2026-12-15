import {
  atom,
  computed,
  effect,
  getListPrev,
  peek,
  reatomLinkedList,
  reatomListMap,
  wrap,
} from '@reatom/core'

import { crossingBuses } from '../../causal/buses'
import type { OtlpAdmin } from '../../otlp'
import { recordLabel } from '../../otlp'
import { Button, Icon, tokens, truncate, type } from '../design-system'
import { adminSettings } from '../settings'

let counter = 0
interface Continuation {
  key: string
  anchor: string
  label: string
  above: boolean
  count: number
  direction: string
}

/** Keep the strip and surviving controls mounted while the viewport moves. */
export function CausalContinuations({ admin }: { admin: OtlpAdmin }) {
  const model = admin.causal,
    settings = adminSettings(),
    name = `_Admin.causal.continuations.${++counter}`
  const shown = computed(
    () => settings.graphContinuations() && model.sections.graph(),
    `${name}.shown`,
  )
  const viewport = computed((previous?: { first: number; last: number }) => {
    const height = model.rowHeight(),
      offset = model.virtual.scrollOffset()
    const first = Math.floor(offset / height)
    const last = Math.ceil((offset + model.virtual.viewportSize()) / height) - 1
    return previous?.first === first && previous.last === last
      ? previous
      : { first, last }
  }, `${name}.viewport`)
  const ports = computed((): Continuation[] => {
    if (!shown() || !model.visible().size) return []
    const layout = model.buses(),
      { first, last } = viewport()
    return crossingBuses(layout, first, last).flatMap((route) => {
      const rank = layout.ranks.get(route.anchor)!
      if (rank >= first && rank <= last) return []
      const label = recordLabel(model.graph().events.get(route.anchor)!.record),
        above = rank < first
      return [
        {
          // A changed destination/name is a new control; count updates stay on
          // the same handle, and ordinary pixel scrolling does not remount it.
          key: JSON.stringify([route.key, above, label]),
          anchor: route.anchor,
          label,
          above,
          count: route.edges.length,
          direction:
            route.direction === 'causes'
              ? 'causes converge on'
              : 'effects from',
        },
      ]
    })
  }, `${name}.ports`)
  const items = reatomLinkedList(
    (entry: Continuation) => ({
      key: entry.key,
      entry: atom(entry, `${name}.${entry.key}`),
    }),
    `${name}.items`,
  )
  type Item = ReturnType<typeof items.create>
  const handles = new Map<string, Item>()
  const controls = reatomListMap(items, (item) => {
    const initial = item.entry()
    return (
      <span
        data-causal-continuation={initial.key}
        css="display: inline-flex; flex: none;"
        ref={(element) => {
          if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
            return
          const motion = getComputedStyle(element)
            .getPropertyValue('--admin-motion-overlay')
            .trim()
          const duration =
            parseFloat(motion) * (motion.endsWith('ms') ? 1 : 1000)
          const animation = element.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: Number.isFinite(duration) ? duration : 160,
            easing: 'ease-out',
          })
          return () => animation.cancel()
        }}
      >
        <Button
          label={`Go to ${initial.label} ${initial.above ? 'above' : 'below'}`}
          title={() => {
            const entry = item.entry()
            return `${entry.count} ${entry.direction} ${entry.label}`
          }}
          onClick={() => {
            // Resolve current data rather than the layout when it first
            // entered the strip: appends and late causes can change ranks.
            const { anchor } = item.entry(),
              event = model.graph().events.get(anchor)
            const rank = model.buses().ranks.get(anchor)
            if (!event || rank === undefined) return
            admin.selectRecord(event.record)
            model.virtual.scrollToIndex(rank, 'nearest')
          }}
        >
          <span
            css={`
              ${truncate} max-width: 24ch;
            `}
          >
            {initial.above ? '↑' : '↓'} {initial.label}
          </span>
          <span css="font-variant-numeric: tabular-nums;">
            · {() => item.entry().count}
          </span>
        </Button>
      </span>
    )
  })
  const overflow = atom(false, `${name}.overflow`)
  const atStart = atom(true, `${name}.atStart`)
  const atEnd = atom(true, `${name}.atEnd`)
  let viewportElement: HTMLElement
  const pageButton = (forward: boolean) => (
    <span style:display={() => (overflow() ? 'flex' : 'none')}>
      <Button
        variant="icon"
        label={
          forward ? 'Scroll continuations right' : 'Scroll continuations left'
        }
        disabled={forward ? atEnd : atStart}
        onClick={() =>
          viewportElement.scrollBy({
            left:
              (forward ? 1 : -1) *
              Math.max(1, viewportElement.clientWidth - 32),
          })
        }
      >
        <span
          css={`
            display: flex;
            transform: rotate(${forward ? 0 : 180}deg);
          `}
        >
          <Icon name="chevron-right" />
        </span>
      </Button>
    </span>
  )
  return (
    <div
      role="region"
      aria-label="Graph continuations"
      style:display={() => (shown() ? 'flex' : 'none')}
      css={`
        ${type.meta} align-items: center;
        padding-inline: 4px;
        height: 36px;
        min-width: 0;
        box-sizing: border-box;
        flex: none;
        white-space: nowrap;
        border-bottom: 1px solid ${tokens.border1};
        & button:focus-visible {
          outline-offset: -2px;
        }
      `}
      ref={() => {
        const sync = effect(() => {
          const next = ports()
          peek(() => {
            const keys = new Set(next.map((entry) => entry.key))
            for (const [key, item] of handles)
              if (!keys.has(key)) {
                items.remove(item)
                handles.delete(key)
              }
            let after: Item | null = null
            for (const entry of next) {
              let item = handles.get(entry.key)
              if (!item) {
                item = items.create(entry)
                handles.set(entry.key, item)
              } else if (item.entry().count !== entry.count)
                item.entry.set(entry)
              if (getListPrev(items, item) !== after) items.move(item, after)
              after = item
            }
          })
        }, `${name}.sync`)
        return () => sync.unsubscribe()
      }}
    >
      {pageButton(false)}
      <div
        data-continuation-scroll=""
        css={`
          flex: 1;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          scrollbar-width: none;
          overscroll-behavior-x: contain;
          scroll-padding-inline: 4px;
          &::-webkit-scrollbar {
            display: none;
          }
          @media (prefers-reduced-motion: no-preference) {
            scroll-behavior: smooth;
          }
        `}
        ref={(element) => {
          viewportElement = element
          const strip = element.parentElement!
          const content = element.firstElementChild!
          const measure = wrap(() => {
            // Compare against the full strip so showing arrows cannot keep them visible.
            overflow.set(content.scrollWidth > strip.clientWidth - 8)
            atStart.set(element.scrollLeft <= 0)
            atEnd.set(
              element.scrollLeft + element.clientWidth >=
                element.scrollWidth - 1,
            )
          })
          const observer = new ResizeObserver(measure)
          observer.observe(strip)
          observer.observe(content)
          observer.observe(element)
          element.addEventListener('scroll', measure)
          return () => {
            observer.disconnect()
            element.removeEventListener('scroll', measure)
          }
        }}
      >
        <div css="display: flex; width: max-content; align-items: center; gap: 8px; padding-inline: 4px;">
          <span css="display: contents;">{controls}</span>
          <span
            style:display={() =>
              shown() && model.buses().omittedRelationCount ? '' : 'none'
            }
            title="These relationships remain available from their endpoint counts; their tracks are summarized to keep this graph legible."
          >
            {() =>
              shown()
                ? `${model.buses().omittedRelationCount} relationships summarized`
                : ''
            }
          </span>
          <span
            style:display={() =>
              shown() && !ports().length && !model.buses().omittedRelationCount
                ? ''
                : 'none'
            }
          >
            {() => {
              if (!shown()) return ''
              const layout = model.buses()
              return `${layout.routes.length} routes · ${layout.relationCount} visible relationships`
            }}
          </span>
        </div>
      </div>
      {pageButton(true)}
    </div>
  )
}

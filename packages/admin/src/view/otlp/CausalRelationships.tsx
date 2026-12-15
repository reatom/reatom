import {
  atom,
  computed,
  getListNext,
  peek,
  reatomListMap,
  reatomListVirtual,
} from '@reatom/core'

import type { OtlpAdmin } from '../../otlp'
import { recordLabel } from '../../otlp'
import {
  Button,
  Icon,
  RailGraph,
  SearchField,
  Tabs,
  scrollable,
  tokens,
  truncate,
  type,
} from '../design-system'
import { KindMark } from './KindMark'
import { recordKindIcon } from './recordKind'

let serial = 0

/**
 * Product detail: exact scoped neighbors, independent of the bounded bus
 * geometry.
 */
export function CausalRelationships({ admin }: { admin: OtlpAdmin }) {
  const model = admin.causal,
    name = `_Admin.causal.relationships.${++serial}`,
    query = atom('', `${name}.query`)
  const counts = computed(() => {
    const key = model.selectedRow()?.key,
      relations = model.rawRelations()
    return {
      causes: key ? (relations.incoming.get(key)?.length ?? 0) : 0,
      effects: key ? (relations.outgoing.get(key)?.length ?? 0) : 0,
    }
  }, `${name}.counts`)
  const initial = peek(counts)
  const compact = !admin.causalEnabled()
  const direction = compact
    ? atom<'causes' | 'effects'>(
        !initial.causes && initial.effects ? 'effects' : 'causes',
        `${name}.direction`,
      )
    : model.relationshipDirection
  const goTo = (key: string) => {
    const record = model.graph().events.get(key)?.record
    if (!record) return
    admin.selectRecord(record)
    // The Gantt selection bridge expands and scrolls the actual stored record.
    if (compact) return
    const visible = model.visible()
    let index = 0
    for (let row = visible.head; row; row = getListNext(visible, row)) {
      if (row.key === key) {
        model.virtual.scrollToIndex(index, 'nearest')
        break
      }
      index++
    }
  }
  const entries = computed(() => {
    const key = model.selectedRow()?.key
    if (!key) return []
    const upstream = direction() === 'causes',
      relations = model.rawRelations(),
      graph = model.graph()
    const search = query().trim().toLowerCase()
    const edges =
      (upstream ? relations.incoming : relations.outgoing).get(key) ?? []
    return edges.filter((edge) => {
      const event = graph.events.get(upstream ? edge.from : edge.to)!
      return (
        !search ||
        `${recordLabel(event.record)} ${event.record.id}`
          .toLowerCase()
          .includes(search)
      )
    })
  }, `${name}.entries`)
  const virtual = reatomListVirtual(
    entries,
    {
      itemSize: compact ? 48 : 76,
      overscan: 2,
      viewportSize: 288,
      stickToEnd: atom(false, `${name}.follow`),
    },
    `${name}.virtual`,
  )
  const rows = reatomListMap(virtual, (edge) => {
    const target = () => (direction() === 'causes' ? edge.from : edge.to)
    const event = () => model.graph().events.get(target())!
    const description = () => {
      if (compact)
        return admin.ganttRecordIds().has(event().record.id)
          ? 'Recorded relation'
          : 'Hidden by filters'
      if (!model.sections.graph()) return 'Graph hidden'
      return drawable() ? 'Recorded relation' : 'Endpoint hidden by filters'
    }
    const drawable = () =>
      model.sections.graph() && model.buses().edgeByKey.has(edge.key)
    return (
      <li
        aria-posinset={() =>
          virtual().offset + virtual().items.indexOf(edge) + 1
        }
        aria-setsize={() => entries().length}
        data-causal-relation={edge.key}
        css={`
          height: ${compact ? 48 : 76}px;
          box-sizing: border-box;
          padding: 4px 0;
          border-bottom: 1px solid ${tokens.border1};
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 2px;
          min-width: 0;
        `}
      >
        {compact ? (
          <Button
            variant="ghost"
            label={`Go to ${recordLabel(event().record)}`}
            title={() =>
              `${recordLabel(event().record)} · ${description()} · ${event().record.id}`
            }
            onClick={() => goTo(target())}
          >
            <span css="display:flex;">
              {() => (
                <KindMark
                  kind={recordKindIcon(event().record, admin.mountLogIds())}
                />
              )}
            </span>
            <span css="min-width:0; flex:1; text-align:left; display:grid;">
              <span
                css={`
                  ${type.data} ${truncate} direction:rtl;
                  text-align: left;
                `}
              >
                <bdi>{() => recordLabel(event().record)}</bdi>
              </span>
              <span
                css={`
                  ${type.meta} ${truncate} color:${tokens.text3};
                `}
              >
                {() =>
                  `${admin.ganttRecordIds().has(event().record.id) ? '' : 'Hidden by filters · '}#${event().record.frameId ?? event().record.spanId}`
                }
              </span>
            </span>
            <Icon name="chevron-right" />
          </Button>
        ) : (
          <>
            <div
              css={`
                ${type.data} display: flex;
                align-items: center;
                gap: 6px;
                min-width: 0;
              `}
            >
              {() => (
                <KindMark
                  kind={recordKindIcon(event().record, admin.mountLogIds())}
                />
              )}
              <span
                title={() => recordLabel(event().record)}
                css={`
                  ${truncate} direction: rtl;
                  text-align: left;
                `}
              >
                {() => recordLabel(event().record)}
              </span>
            </div>
            <span
              title={() => event().record.id}
              css={`
                ${type.meta} ${truncate} color: ${tokens.text3};
              `}
            >
              {() =>
                `${description()} · ${event().record.frameId ?? event().record.spanId}`
              }
            </span>
            <div css="display: flex; gap: 6px;">
              <Button
                label={`Trace ${recordLabel(event().record)}`}
                disabled={() => !drawable()}
                title={() =>
                  !model.sections.graph()
                    ? 'Show Graph to trace this relationship'
                    : drawable()
                      ? 'Trace this exact relationship without changing selection'
                      : 'Reveal the hidden endpoint before tracing'
                }
                onClick={() => model.tracedEdgeKey.set(edge.key)}
              >
                Trace
              </Button>
              <Button
                label={`Go to ${recordLabel(event().record)}`}
                onClick={() => goTo(target())}
              >
                Go to event
              </Button>
            </div>
          </>
        )}
      </li>
    )
  }, `${name}.rows`)
  return (
    <div
      aria-label="Recorded relationships"
      css="display: grid; grid-template-columns: minmax(0,1fr); gap: 8px; min-width: 0;"
    >
      {() => (compact ? <ChainTrail admin={admin} goTo={goTo} /> : null)}
      <p
        css={`
          ${type.meta} margin: 0;
          color: ${tokens.text2};
        `}
      >
        {() =>
          `${counts().causes} recorded causes · ${counts().effects} recorded effects`
        }
      </p>
      {() => {
        const anchor = model.selectedRow()?.key
        if (
          compact ||
          !anchor ||
          counts().causes + counts().effects > 8 ||
          counts().causes + counts().effects === 0
        )
          return null
        const graph = model.graph(),
          relations = model.rawRelations()
        const members = new Set([anchor])
        for (const edge of [
          ...(relations.incoming.get(anchor) ?? []),
          ...(relations.outgoing.get(anchor) ?? []),
        ]) {
          members.add(edge.from)
          members.add(edge.to)
        }
        const keys = [...members],
          ids = new Map(
            keys.map((key) => [
              key,
              Number(graph.events.get(key)!.record.frameId),
            ]),
          )
        // RailGraph displays its numeric IDs. Never substitute local indices
        // for missing, nonnumeric or colliding telemetry frame identities.
        if (
          keys.some(
            (key) =>
              graph.events.get(key)!.record.frameId === undefined ||
              !Number.isFinite(ids.get(key)),
          ) ||
          new Set(ids.values()).size !== keys.length
        )
          return null
        const byId = new Map(keys.map((key) => [ids.get(key)!, key]))
        const nodes = keys.map((key) => {
          const record = graph.events.get(key)!.record
          return {
            id: ids.get(key)!,
            label: recordLabel(record),
            kind:
              record.reatomKind === 'action'
                ? ('action' as const)
                : ('state' as const),
            timestamp: record.start,
            parentIds: (graph.parents.get(key) ?? [])
              .filter((parent) => ids.has(parent))
              .map((parent) => ids.get(parent)!),
            hasError: !!record.error,
          }
        })
        return (
          <RailGraph
            nodes={nodes}
            selectedId={ids.get(anchor)!}
            onSelect={(id) => goTo(byId.get(id)!)}
            onReroot={(id) => goTo(byId.get(id)!)}
          />
        )
      }}
      <Tabs
        value={direction}
        ariaLabel="Relationship direction"
        items={[
          { id: 'causes', label: 'Causes' },
          { id: 'effects', label: 'Effects' },
        ]}
      />
      <div prop:hidden={() => counts()[direction()] <= 5 && !query()}>
        <SearchField
          value={query}
          label="Find related record"
          placeholder="Find a recorded event…"
          shortcut=""
        />
      </div>
      <p
        role="status"
        prop:hidden={() => !query().trim()}
        css={`
          ${type.meta} margin: 0;
          color: ${tokens.text2};
        `}
      >
        {() => `${entries().length} matching ${direction()}`}
      </p>
      <div
        css={`
          ${scrollable} max-height: 288px;
          min-height: 0;
          overflow-anchor: none;
        `}
        ref={virtual.bindScroller}
      >
        <div style:height={() => `${virtual.padding().before}px`} />
        <ol
          aria-label="Related records"
          css="list-style: none; padding: 0; margin: 0; position: sticky;"
          style:top={() => `${virtual.stickyInset()}px`}
          style:bottom={() => `${virtual.stickyInset()}px`}
        >
          {rows}
        </ol>
        <div style:height={() => `${virtual.padding().after}px`} />
        {() =>
          !entries().length ? (
            <p
              css={`
                ${type.meta} color: ${tokens.text3};
              `}
            >
              {query().trim()
                ? 'No matching recorded events'
                : model.selectedRow()?.synthetic()
                  ? 'Causal links not yet available'
                  : `No recorded ${direction()} in this scope`}
            </p>
          ) : null
        }
      </div>
      {() => {
        const key = model.selectedRow()?.key
        if (!key) return null
        const relations = model.rawRelations()
        const outside =
          (relations.excludedIncoming.get(key) ?? 0) +
          (relations.excludedOutgoing.get(key) ?? 0)
        const boundaries = relations.boundaries.get(key) ?? []
        return boundaries.length || outside ? (
          <p
            css={`
              ${type.meta} margin: 0;
              color: ${tokens.text3};
            `}
          >
            {outside ? `${outside} relationships outside scope. ` : ''}
            {boundaries.join('. ')}
          </p>
        ) : null
      }}
      {() =>
        compact || !model.tracedEdgeKey() ? null : (
          <Button
            label="Clear relationship trace"
            disabled={() => !model.tracedEdgeKey()}
            onClick={() => model.tracedEdgeKey.set(null)}
          >
            Clear trace
          </Button>
        )
      }
    </div>
  )
}

/** Only follow an unambiguous upstream path. Stop at a fork or a cycle. */
function ChainTrail({
  admin,
  goTo,
}: {
  admin: OtlpAdmin
  goTo: (key: string) => void
}) {
  const model = admin.causal
  const trail = computed(() => {
    const start = model.selectedRow()?.key
    if (!start) return []
    const { incoming } = model.rawRelations()
    const seen = new Set([start])
    const keys: string[] = []
    let key = start
    while (true) {
      const parents = incoming.get(key)
      if (parents?.length !== 1) break
      key = parents[0]!.from
      if (seen.has(key)) break
      seen.add(key)
      keys.push(key)
    }
    return keys
  }, '_Admin.causal.trail')
  return (
    <div css="display:contents;">
      {() => {
        const keys = trail()
        if (keys.length < 2) return null
        const graph = model.graph()
        const stops =
          keys.length > 3
            ? [keys.at(-1)!, keys[1]!, keys[0]!]
            : keys.slice().reverse()
        return (
          <nav
            aria-label="Upstream events"
            css="display:grid; grid-template-columns:minmax(0,1fr); gap:4px;"
          >
            {stops.map((key, index) => {
              const label = recordLabel(graph.events.get(key)!.record)
              const distance = index === 0 ? keys.length : stops.length - index
              return (
                <Button
                  variant="ghost"
                  label={`Go up ${distance} to ${label}`}
                  title={label}
                  onClick={() => goTo(key)}
                >
                  <span
                    css={`
                      ${type.meta} color:${tokens.accent};
                      flex: none;
                    `}
                  >{`↑ ${distance}`}</span>
                  <span
                    css={`
                      ${type.data} ${truncate} direction:rtl;
                      text-align: left;
                      flex: 1;
                    `}
                  >
                    <bdi>{label}</bdi>
                  </span>
                </Button>
              )
            })}
          </nav>
        )
      }}
    </div>
  )
}

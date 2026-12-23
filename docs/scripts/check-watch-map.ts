// pnpm exec tsx scripts/check-watch-map.ts (from docs/)
import assert from 'node:assert/strict'
import {
  members,
  pathTo,
  projectBundle,
  layerFor,
  isArea,
  isPackage,
} from '../src/components/watch/hierarchy'
import { extensions } from '../src/components/watch/relations'
import {
  ancestors,
  canonical,
  children,
  inside,
  outside,
  world,
} from '../src/components/watch/space'
import { samples } from '../src/components/watch/sizes'

import {
  edges,
  relations,
  matches,
  types,
  type Kind,
} from '../src/components/watch/graph'
import { layers, layerIds, areaKey } from '../src/components/watch/layers'
import { profiles, connections } from '../src/components/watch/map'
import { stories } from '../src/components/watch/stories'

const keys = [...members.keys(), ...Object.keys(extensions)]
for (const key of keys) {
  const node = canonical(key)
  assert.deepEqual(
    ancestors(node).map((p) => p.key),
    pathTo(key),
  )
  const sample = samples[key]
  assert.ok(sample?.traced && sample.tracedShared, key)
}

for (const node of [world, ...keys.map(canonical)]) {
  const peers = children(node)
  const frame = { x: 376, y: 241, w: 896, h: 896 / node.aspect }
  for (const [i, child] of peers.entries()) {
    const { x, y, w, h } = child
    assert.ok(
      x >= w / 2 && 1 - x >= w / 2 && y >= h / 2 && 1 - y >= h / 2,
      child.key,
    )
    if (node !== world)
      assert.ok(
        Math.abs(x - 0.5) > w / 2 || Math.abs(y - 0.5) > h / 2,
        child.key,
      )
    for (const peer of peers.slice(0, i)) {
      assert.ok(
        Math.abs(peer.x - x) >= (peer.w + w) / 2 ||
          Math.abs(peer.y - y) >= (peer.h + h) / 2,
        node.key + ' / ' + child.key + ' and ' + peer.key,
      )
    }
    const projected = inside(frame, child)
    const back = outside(projected, child)
    for (const axis of ['x', 'y', 'w', 'h'] as const)
      assert.ok(Math.abs(back[axis] - frame[axis]) < 1e-8)
  }
}
// Project A → B → A into one frame. The repeated A should follow the
// incoming direction as closely as the available positions allow.
for (const key of Object.keys(extensions)) {
  const start = canonical(key)
  const frame = { x: 0, y: 0, w: start.aspect, h: 1 }
  for (const via of children(start)) {
    const center = inside(frame, via)
    const peers = children(via)
    const back = peers.find((p) => p.key === key)!
    const alignment = (peer: typeof via) => {
      const end = inside(center, peer)
      const x = end.x - center.x,
        y = end.y - center.y
      return (
        (x * center.x + y * center.y) /
        (Math.hypot(x, y) * Math.hypot(center.x, center.y))
      )
    }
    const score = alignment(back)
    const path = [key, via.key, key].join(' → ')
    assert.ok(score > 0, path)
    assert.ok(score >= Math.max(...peers.map(alignment)) - 1e-10, path)
    if (peers.length <= 2) assert.ok(score > 1 - 1e-10, path)
    assert.deepEqual(
      peers.map((p) => p.link),
      relations(via.key),
    )
  }
}
const tracing = canonical('withActionTracing')
const capture = children(tracing).find((p) => p.key === 'captureAttributes')!
const repeat = children(capture).find((p) => p.key === tracing.key)!
assert.ok(repeat.x < 0.5 && repeat.y > 0.5)
const attributes = canonical('captureAttributes')
const action = children(attributes).find((p) => p.key === tracing.key)!
const nextCapture = children(action).find((p) => p.key === attributes.key)!
assert.ok(nextCapture.y < 0.5 && Math.abs(nextCapture.x - 0.5) < 1e-10)

// An incoming edge is a second occurrence of the same API. Repeated visits
// must never move the original or silently cycle the camera back to it.
const source = canonical('reatomOpentelemetry')
let p = source
for (let i = 0; i < 100; i++) {
  const next = children(p).find(
    (c) => c.key === (i % 2 ? 'reatomOpentelemetry' : 'connectAdmin'),
  )!
  assert.equal(next.link?.kind, 'integrations')
  assert.equal(next.link?.incoming, i % 2 === 0)
  assert.equal(next.parent, p)
  assert.notEqual(next, source)
  p = next
}
console.log(
  'Verified ' +
    keys.length +
    ' Watch nodes, their projections and 100 repeated links.',
)

// Every overview wire must be explained by at least one API edge, and every
// cross-area edge must be reachable through the overview, including hover.
const projected = new Set(connections.flatMap((pair) => pair.links))
for (const edge of edges) {
  const { source, target, kind } = edge
  assert.ok(extensions[source] && extensions[target])
  assert.equal(projected.has(edge), layerFor(source) !== layerFor(target))
  const filters = new Set(Object.keys(types) as Kind[])
  for (const incoming of [false, true]) {
    const link = relations(incoming ? target : source).find(
      (l) =>
        l.key === (incoming ? source : target) &&
        l.kind === kind &&
        l.incoming === incoming,
    )!
    assert.ok(matches(link, { mode: 'links', filters }))
    assert.equal(
      matches(link, { mode: 'uses', filters }),
      !incoming && kind !== 'integrations',
    )
    assert.equal(
      matches(link, { mode: 'users', filters }),
      incoming && kind !== 'integrations',
    )
    assert.ok(!matches(link, { mode: 'links', filters: new Set() }))
  }
}
for (const { from, to, links } of connections) {
  assert.ok(links.length)
  for (const { source, target } of links)
    assert.deepEqual(
      new Set([layerFor(source), layerFor(target)]),
      new Set([from, to]),
    )
}
for (const profile of Object.values(profiles)) {
  const selected = new Set(profile),
    subset = projectBundle(selected)
  const visible = layerIds.flatMap((layer) =>
    subset.list(areaKey(layer)).flatMap(subset.list),
  )
  assert.deepEqual(
    new Set(visible),
    new Set(
      Object.keys(extensions).filter((k) => selected.has(extensions[k]!.group)),
    ),
  )
}
for (const id of layerIds) {
  const groups = layers[id]
  for (let mask = 1; mask < 2 ** groups.length; mask++) {
    const projection = projectBundle(
      new Set(groups.filter((_, i) => mask & (1 << i))),
    )
    for (const key of projection.visible) {
      if (!isArea(key) && !isPackage(key)) continue
      const sample = samples[projection.sizeKey(key)]
      assert.ok(sample?.tracedShared && sample.traced, key)
      if (isPackage(key))
        assert.deepEqual(sample.entry.split(' + '), projection.list(key))
    }
  }
}
for (const story of stories)
  for (const step of story.steps) {
    assert.ok(extensions[step.api], step.title)
    assert.equal(canonical(step.api).key, step.api)
  }
assert.ok(
  relations('reatomAnalyticsLite').some(
    (r) => extensions[r.key]!.group === 'events',
  ),
)
for (const key of [
  'withWebClicks',
  'withWebScroll',
  'withWebForms',
  'withWebImpressions',
  'withWebEvents',
]) {
  assert.deepEqual(extensions[key]!.hosts, [
    'withWebAnalytics',
    'reatomAnalyticsLite',
  ])
}
console.log(
  'Verified overview projection, relation filters, bundle subsets and all story targets.',
)

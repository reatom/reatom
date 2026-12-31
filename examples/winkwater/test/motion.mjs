import { gardens, play, save } from './film.mjs'

// Installed in the game page. Use world coordinates for penetration and
// camera-plane distances for steps across a depth discontinuity.
function install({ fps }) {
  const { stage: s } = window.winkwater
  const w = s.wink,
    r = window.rules
  const vec = (...a) => w.root.position.clone().set(...a)
  const previous = new Map(),
    feet = new Map(),
    water = new Map()
  const data = (window.report = {
    worst: {},
    totals: {},
    frames: 0,
    samples: {},
    proof: [],
    images: {},
  })
  let current,
    frame,
    testing = false
  function note(key, value, detail) {
    if (testing) {
      if (!data.proof.includes(key)) data.proof.push(key)
      return
    }
    data.totals[key] = (data.totals[key] || 0) + 1
    if (value <= (data.worst[key]?.value ?? -1)) return
    data.worst[key] = { frame, value, detail }
    if (key !== 'particle') {
      window.draw()
      data.images[key] = s.canvas.toDataURL()
    }
  }
  function valid(o) {
    if (!o.matrixWorld.elements.every(Number.isFinite)) note('invalid', 1, o.id)
  }
  function jump(o, point, last, kind) {
    const [x, y] = s.toScreen(point),
      [u, v] = s.toScreen(last)
    const d = Math.hypot(x - u, y - v)
    // The ring under the finger appears at each new place.
    if (o === s.marker) return
    if (d > Math.max(9, (18 * s.zoom) / fps)) {
      const roots = {
        wink: w.root,
        marker: s.marker,
        flower: s.flower.root,
        butterfly: s.butterfly.root,
        path: s.pathFlower?.root,
        ...Object.fromEntries(s.pieces.map((p) => [p.id || 'land', p.object])),
      }
      const owner = Object.keys(roots).find((k) =>
        roots[k]?.getObjectById(o.id),
      )
      note(kind, d, { owner, id: o.id, x, y, u, v })
    }
  }
  function footCheck(p, floor, last) {
    const gap = p.y - floor
    if (Math.abs(gap) > 0.035) note('footGap', Math.abs(gap), gap)
    if (last) {
      const d = Math.hypot(p.x - last.x, p.z - last.z)
      if (d > 0.9 / fps && d < 0.5) note('slide', d)
    }
  }
  function wetCheck(id, actual, expected) {
    if (testing) {
      if (actual !== expected) note(actual ? 'extra' : 'missing', 1, id)
      return
    }
    if (actual === expected) {
      water.delete(id)
      return
    }
    const n = (water.get(id) || 0) + 1
    water.set(id, n)
    note(actual ? 'extra' : 'missing', n, id)
  }
  const sampleCache = new WeakMap()
  function vertices(root, kind, each) {
    root?.traverseVisible((o) => {
      if (!o.isMesh || o.material.stencilWrite) return
      let points = sampleCache.get(o.geometry)
      if (!points) {
        const a = o.geometry.attributes.position
        points = []
        for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 60)))
          points.push(vec(0, 0, 0).fromBufferAttribute(a, i))
        sampleCache.set(o.geometry, points)
      }
      for (const p of points) each(p.clone().applyMatrix4(o.matrixWorld), kind)
    })
  }
  function inspect(n) {
    frame = n
    // Level changes are reactive. The previous scene can still own this frame.
    const g = s.game,
      state = g.state(),
      L = g.level
    if (current !== g) {
      current = g
      previous.clear()
      feet.clear()
      water.clear()
    }
    data.frames++
    s.scene.traverse(valid)
    const visible = new Map()
    const particles = new Set()
    for (const root of [
      s.sky.root,
      s.critters.root,
      w.drops,
      ...s.rain,
      ...s.lights,
    ])
      root.traverse((o) => particles.add(o))
    s.scene.traverseVisible((o) => {
      if (!o.isMesh || o.material.stencilWrite) return
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      const p = o.geometry.boundingSphere.center
        .clone()
        .applyMatrix4(o.matrixWorld)
      visible.set(o, p)
      if (previous.has(o))
        jump(o, p, previous.get(o), particles.has(o) ? 'particle' : 'jump')
    })
    previous.clear()
    for (const [o, p] of visible) previous.set(o, p)

    const blocks = L.blocks.flatMap((b, i) => {
      const kind = L.parts[b.part]?.kind
      if (
        (kind === 'petal' && !s.pathFlower.pad.visible) ||
        (kind === 'fern' &&
          !s.ferns.find((f) => f.id === b.part).object.visible)
      )
        return []
      const top = s.floorOf(i)
      return [{ top, i, kind, h: kind && kind !== 'lift' ? 0.1 : 1 }]
    })
    const pot = s.flower.root.position,
      inv = w.body.matrixWorld.clone().invert()
    const hits = {},
      counts = {}
    function check(p, kind) {
      counts[kind] = (counts[kind] || 0) + 1
      const solid = blocks.find(
        ({ top: t, h, kind: surface }) =>
          !(surface === 'petal' && kind === 'petal') &&
          p.y < t.y - 0.025 &&
          p.y > t.y - h + 0.025 &&
          Math.abs(p.x - t.x) < 0.475 &&
          Math.abs(p.z - t.z) < 0.475,
      )
      const inPot =
        p.y > pot.y &&
        p.y < pot.y + 0.36 &&
        Math.hypot(p.x - pot.x, p.z - pot.z) < 0.28
      const v = p.clone().applyMatrix4(inv)
      const inCan =
        ['petal', 'stem', 'sun', 'fern'].includes(kind) &&
        v.y > 0.01 &&
        v.y < 0.69 &&
        Math.hypot(v.x, v.z) < 0.325 - v.y * 0.08
      if (solid || (inPot && kind !== 'stem') || inCan) {
        const key = kind + '-' + (solid?.i ?? (inCan ? 'can' : 'pot'))
        hits[key] = (hits[key] || 0) + 1
      }
    }
    function winkSamples() {
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        for (const [y, radius] of [
          [0.035, 0.35],
          [0.25, 0.33],
          [0.68, 0.27],
        ])
          check(
            vec(radius * Math.sin(a), y, radius * Math.cos(a)).applyMatrix4(
              w.body.matrixWorld,
            ),
            'body',
          )
        check(
          vec(0.2 * Math.cos(a), 0.46 + 0.2 * Math.sin(a), 0.355).applyMatrix4(
            w.body.matrixWorld,
          ),
          'eye',
        )
        check(
          vec(
            0,
            0.36 + 0.29 * Math.cos(a / 2),
            -0.22 - 0.32 * Math.sin(a / 2),
          ).applyMatrix4(w.body.matrixWorld),
          'handle',
        )
        for (const [y, z] of [
          [0.22, 0.47],
          [0.45, 0.6],
          [0.6, 0.69],
        ])
          check(
            vec(0.08 * Math.cos(a), y + 0.06 * Math.sin(a), z)
              .applyAxisAngle(vec(0, 1, 0), 0.8)
              .applyMatrix4(w.body.matrixWorld),
            'spout',
          )
      }
    }
    winkSamples()
    for (const { foot, side } of w.legs) {
      vertices(foot, 'feet', check)
      const p = vec(0, -0.0125, 0.05).applyMatrix4(foot.matrixWorld)
      if (w.hop || foot.rotation.x !== 0) {
        feet.delete(side)
        continue
      }
      const step = g.step()
      const options = step ? [step.from, step.to] : [state.at]
      const floor = blocks
        .filter((b) => options.includes(b.i))
        .sort(
          (a, b) =>
            Math.abs(w.root.position.y - a.top.y) -
            Math.abs(w.root.position.y - b.top.y),
        )[0]
      if (!floor) continue
      footCheck(p, floor.top.y, feet.get(side))
      feet.set(side, p)
    }
    for (const { object } of s.flower.petals) vertices(object, 'petal', check)
    for (const petal of s.pathFlower?.petals ?? [])
      vertices(petal, 'petal', check)
    for (const cup of s.cups)
      for (const petal of cup.petals) vertices(petal, 'petal', check)
    for (const stem of s.stems) vertices(stem.pipe.root, 'stem', check)
    vertices(s.sunHead, 'sun', check)
    for (const f of s.ferns) vertices(f.object, 'fern', check)
    for (const [k, v] of Object.entries(counts))
      data.samples[k] = (data.samples[k] || 0) + v
    for (const [k, v] of Object.entries(hits))
      note('clip-' + k, v, counts[k.split('-')[0]])
    for (const d of s.stemErrors()) if (d > 0.01) note('tip', d)
    const wet = r.waterOf(L, state)
    for (const { tile, mesh } of s.wets)
      wetCheck(tile, mesh.visible, wet.has(tile))
    for (const { tile, water } of s.cups)
      wetCheck('cup' + tile, water.visible, !!state.cups[tile])
    if (!g.won() && !s.isTitle && w.drops.children.some((o) => o.visible))
      note('strayPour', 1)
    if (s.stems.some((x) => x.grown === 1) && !data.proof.includes('tip')) {
      const tip = s.stems[0].pipe.tip
      tip.position.y += 1
      if (s.stemErrors().some((d) => d > 0.01)) data.proof.push('tip')
      tip.position.y -= 1
    }
    if (n === 10) {
      // Exercise the same probes on corrupted live transforms, then restore.
      testing = true
      const foot = w.legs[0].foot
      const p = foot.getWorldPosition(vec(0, 0, 0))
      foot.position.x += 0.2
      foot.position.y += 0.2
      foot.updateMatrixWorld()
      footCheck(foot.getWorldPosition(vec(0, 0, 0)), p.y, p)
      foot.position.x -= 0.2
      foot.position.y -= 0.2
      const old = w.body.position.clone()
      const drop = w.drops.children[0]
      const wasVisible = drop.visible
      drop.visible = true
      if (!g.won() && w.drops.children.some((o) => o.visible))
        note('strayPour', 1)
      drop.visible = wasVisible
      const before = w.body.getWorldPosition(vec(0, 0, 0))
      w.body.position.y = -0.45
      w.body.updateMatrixWorld()
      winkSamples()
      if (Object.keys(hits).some((k) => k.startsWith('body-'))) note('clip', 1)
      w.body.position.x += 5
      jump(w.body, w.body.getWorldPosition(vec(0, 0, 0)), before, 'jump')
      w.body.position.x = NaN
      w.body.updateMatrixWorld()
      valid(w.body)
      w.body.position.copy(old)
      s.scene.updateMatrixWorld(true)
      testing = false
    }
    if (s.wets.length && !data.proof.includes('missing')) {
      testing = true
      for (const { tile, mesh } of s.wets) {
        const was = mesh.visible
        mesh.visible = !wet.has(tile)
        wetCheck(tile, mesh.visible, wet.has(tile))
        mesh.visible = was
      }
      testing = false
    }
  }
  const update = s.render
  s.render = () => {
    update()
    inspect(Math.round((performance.now() * fps) / 1000))
  }
}

await gardens(
  async (page, job, reset) => {
    for (const mode of ['normal', 'stress', 'restart', 'rotate']) {
      if (mode !== 'normal') await reset()
      await page.evaluate(install, job)
      const result = await page.evaluate(play, {
        ...job,
        stress: mode === 'stress',
        rotate: mode === 'rotate',
        restart: mode === 'restart',
      })
      const { images, ...report } = await page.evaluate(() => window.report)
      const id = ['motion', job.level, job.fps, mode].join('-')
      save(id + '.json', JSON.stringify({ ...result, ...report }))
      for (const [key, data] of Object.entries(images))
        save(id + '-' + key + '.png', data)
      console.log(
        id,
        result.frame,
        report.proof.join(','),
        Object.entries(report.worst)
          .map(([k, v]) => k + '=' + v.value.toFixed(3) + '@' + v.frame)
          .join(' '),
      )
      if (
        [
          'invalid',
          'clip',
          'jump',
          'slide',
          'footGap',
          'strayPour',
          ...(report.samples.stem ? ['tip'] : []),
          ...(report.worst.missing ? ['missing', 'extra'] : []),
        ].some((k) => !report.proof.includes(k))
      )
        throw Error('failed injection ' + id)
      if (
        report.worst.missing?.value > job.fps ||
        report.worst.extra?.value > job.fps
      )
        process.exitCode = 1
      if (
        Object.keys(report.worst).some(
          (k) => !['particle', 'extra', 'missing'].includes(k),
        )
      )
        process.exitCode = 1
    }
  },
  [60, 30],
)

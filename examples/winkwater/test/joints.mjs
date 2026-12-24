import { gardens, save } from './film.mjs'

async function audit({ level }) {
  const { stage: s, game, open, levels } = window.winkwater
  const L = levels[level - 1],
    r = window.rules
  const rows = [],
    images = {},
    seen = new Set(),
    proof = new Set()
  const { renderer, canvas } = s
  const c = document.createElement('canvas')
  c.width = 320
  c.height = 692
  const ctx = c.getContext('2d', { willReadFrequently: true })
  function pixels() {
    window.draw()
    ctx.drawImage(canvas, 0, 0)
    return ctx.getImageData(0, 0, c.width, c.height).data
  }
  // Reverse both the opaque draw list and faces inside each merged piece.
  // Keep transparency in painter's order. Reuse reversed buffers between poses.
  const cache = new WeakMap()
  function reversed() {
    const swaps = []
    s.world.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent) return
      const g = o.geometry
      if (!cache.has(g)) {
        const h = g.clone(),
          n = g.index?.count ?? g.attributes.position.count
        const order = []
        for (let i = n - 3; i >= 0; i -= 3)
          for (let j = i; j < i + 3; j++)
            order.push(g.index ? g.index.getX(j) : j)
        h.setIndex(order)
        cache.set(g, h)
      }
      swaps.push([o, g])
      o.geometry = cache.get(g)
    })
    renderer.setOpaqueSort(
      (a, b) =>
        a.groupOrder - b.groupOrder ||
        a.renderOrder - b.renderOrder ||
        b.material.id - a.material.id ||
        b.z - a.z ||
        b.id - a.id,
    )
    try {
      return pixels()
    } finally {
      renderer.setOpaqueSort(null)
      for (const [o, g] of swaps) o.geometry = g
    }
  }
  function diff(a, b, centers = []) {
    let count = 0,
      max = 0,
      local = 0,
      strong = 0
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(
        Math.abs(a[i] - b[i]),
        Math.abs(a[i + 1] - b[i + 1]),
        Math.abs(a[i + 2] - b[i + 2]),
      )
      if (d) count++
      if (d > 4) {
        strong++
        if (
          centers.some(
            ([x, y]) =>
              Math.hypot(x - ((i / 4) % 320), y - Math.floor(i / 1280)) <
              s.zoom * 0.7,
          )
        )
          local++
      }
      max = Math.max(max, d)
    }
    return { count, max, local, strong }
  }
  const world = (o) => o.getWorldPosition(o.position.clone())
  const screen = (p) => s.toScreen(p)
  const gap = ([x, y], [u, v]) => Math.hypot(x - u, y - v)
  const mismatch = (open, d) => open !== Boolean(d < 0.5)
  for (const state of r.solve(L).states) {
    if (state.at === r.goalOf(L)) continue
    const base = r.see(L, state, null)
    for (const view of r.views(L, base)) {
      const key = JSON.stringify([
        { ...base, at: L.blocks[base.at].part === 'sunflower' },
        view.direction,
      ])
      if (seen.has(key)) continue
      seen.add(key)
      for (const joint of view.joints) {
        const wings = joint.kind === 'wings'
        const parts = Object.keys(L.parts).filter(
          (id) =>
            !r.isTied(L, base, id) &&
            ['lift', 'boat', 'sun', 'lily'].includes(L.parts[id].kind),
        )
        for (const approach of [5, -5, ...parts]) {
          const part = typeof approach === 'string' ? approach : null
          open(level - 1)
          await window.tick()
          // Let the title transition end before setting the approach angle.
          if (L.gap) while (s.intro < 3) await window.tick()
          const g = game()
          g.held.setTrue()
          g.state.set(base)
          g.look.set(view.look)
          s.look = { ...view.look, yaw: view.look.yaw + (part ? 0 : approach) }
          s.placePieces(10)
          const ends = [joint.a, joint.b].map((id, i) =>
            wings
              ? s.halves[i].object
              : s.gates.find((x) => x.id === id).object,
          )
          const points = () =>
            ends.map((o, i) => {
              const p = world(o)
              if (wings && L.halves[i].mirror) p.y = 2 * L.pond.level - p.y
              return screen(p)
            })
          const measure = () => gap(...points())
          const joined = () =>
            wings
              ? g.state().fly
              : g
                  .links()
                  .some(
                    (l) =>
                      l.gates?.includes(joint.a) && l.gates.includes(joint.b),
                  )
          const piece = part && s.pieces.find((p) => p.id === part)
          const start = piece?.live
          if (piece) {
            s.look = view.look
            s.press = { pull: { piece } }
          }
          const samples = part
            ? [0.12, 0.5, 0.88]
            : Array.from({ length: 14 }, (_, i) => i + 1).concat(75)
          for (const n of samples) {
            if (piece) {
              const kind = L.parts[part]
              piece.live =
                start +
                n *
                  (kind.kind === 'lily'
                    ? start
                      ? -kind.rise
                      : kind.rise
                    : kind.kind === 'lift' && start
                      ? -1
                      : 1)
            }
            for (let i = 0; i < (n === 75 ? 61 : 1); i++) await window.tick()
            const d = measure(),
              isOpen = joined()
            const name = [
              seen.size,
              joint.a || 'wings',
              joint.b,
              part || (approach === 5 ? 'turn' : 'left'),
              n,
            ].join('-')
            let a = pixels()
            // Compare a second ordinary draw to distinguish noise from order changes.
            const control = diff(a, pixels()).count
            const photo = () => c.toDataURL()
            const b = reversed()
            const order = diff(a, b, points())
            const sample = (p) => {
              const [x, y] = screen(p).map(Math.floor)
              const i = 4 * (y * c.width + x)
              return Array.from(a.slice(i, i + 3))
            }
            const scan = () => {
              const stripes = []
              if (!wings) {
                const wet = r.waterOf(L, g.state())
                for (const [i, o] of ends.entries()) {
                  const e = L.ends.find((e) => e.id === [joint.a, joint.b][i])
                  const dir = o.position
                    .clone()
                    .set(...r.DIRS[e.out])
                    .transformDirection(o.parent.matrixWorld)
                  const across = dir.clone().set(dir.z, 0, -dir.x)
                  const tile = r
                    .place(L, g.state())
                    .ends.find((x) => x.id === e.id).tile
                  const water = joint.kind === 'water'
                  const width = water ? 0.215 : 0.385
                  for (let j = -5; j <= 5; j++) {
                    const p = world(o).addScaledVector(across, (width * j) / 5)
                    const colors = [0.025, 0.075, 0.16, 0.28].map((k) =>
                      sample(p.clone().addScaledVector(dir, -k)),
                    )
                    const bad = colors.filter(([red, green, blue]) =>
                      water
                        ? wet.has(tile)
                          ? blue - red < 18
                          : green < 60
                        : !(green > red + 18 && green > blue + 20) &&
                          (Math.min(red, green) < 102 ||
                            Math.abs(red - green) > 48 ||
                            blue > red + 12),
                    ).length
                    stripes.push({ i, j, bad, colors })
                  }
                }
              }
              return stripes
            }
            const stripes = scan()
            const bad = stripes.filter((t) => t.bad >= 2).length
            const row = {
              name,
              kind: joint.kind,
              d,
              isOpen,
              order,
              control,
              bad,
              stripes,
              points: points(),
              wrong: mismatch(isOpen, d),
              failed: n === 75 && (!isOpen || d >= 0.5),
            }
            rows.push(row)
            if (n === 75 || row.wrong || order.max > 60 || n === 0.5) {
              images[name + '-reverse'] = photo()
              ctx.putImageData(new ImageData(a, c.width, c.height), 0, 0)
              images[name] = photo()
              if (order.local && n === 75) {
                ctx.fillStyle = '#ff00ff'
                for (let i = 0; i < a.length; i += 4) {
                  if (
                    Math.max(
                      Math.abs(a[i] - b[i]),
                      Math.abs(a[i + 1] - b[i + 1]),
                      Math.abs(a[i + 2] - b[i + 2]),
                    ) > 4
                  )
                    ctx.fillRect(
                      (i / 4) % c.width,
                      Math.floor(i / 4 / c.width),
                      1,
                      1,
                    )
                }
                images[name + '-diff'] = photo()
              }
            }
            if (n === 75 && !proof.size) {
              // Move a gate in screen space, take away the entire floor, then add
              // a second opaque copy of the ground with a different colour.
              const o = ends[0]
              o.position.y += 1
              if (measure() > 0.5) proof.add('distance')
              if (mismatch(joined(), measure())) proof.add('open gap')
              o.position.y -= 1
              const original = g.state()
              g.state.set(base)
              if (mismatch(joined(), measure())) proof.add('closed contact')
              g.state.set(original)
              const land = s.land.object
              s.world.visible = false
              const previous = a
              s.sky.root.visible = false
              renderer.setClearColor(0xff00ff, 1)
              a = pixels()
              s.sky.root.visible = true
              renderer.setClearColor(0, 0)
              if (!wings && scan().some((t, i) => t.bad > stripes[i].bad))
                proof.add('colour')
              s.world.visible = true
              a = previous
              const clone = land.clone()
              clone.traverse((o) => {
                if (o.isMesh) {
                  o.material = o.material.clone()
                  o.material.color?.set(0xff00ff)
                }
              })
              land.parent.add(clone)
              if (diff(pixels(), reversed()).count > 20) proof.add('order')
              clone.removeFromParent()
            }
          }
          s.press = null
        }
      }
    }
  }
  return { rows, images, proof: [...proof] }
}

await gardens(async (page, job) => {
  const { rows, images, proof } = await page.evaluate(audit, job)
  const id = 'joints-' + job.level
  save(id + '.json', JSON.stringify(rows))
  for (const [key, data] of Object.entries(images))
    save(id + '-' + key + '.png', data)
  const failures = rows.filter(
    (x) =>
      x.failed || x.wrong || x.control || x.order.strong || (x.bad && x.isOpen),
  )
  console.log(
    job.level,
    rows.length,
    'samples',
    failures.length,
    'suspect',
    rows
      .filter((x) => x.name.endsWith('-75'))
      .map((x) => [x.name, x.d.toFixed(2), x.isOpen, x.bad, x.order.local]),
    proof,
  )
  if (
    !rows.length ||
    failures.length ||
    proof.length !== (rows[0]?.kind === 'wings' ? 4 : 5)
  )
    process.exitCode = 1
})

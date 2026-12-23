// Looks at finished pictures from all sides.
//
// 1. Same depth: two faces at the same place flicker. Which one wins depends
//    on the order of drawing. So every picture is drawn twice, the second time
//    in the opposite order, and both must be equal. This is done at rest and
//    with every part in the middle of a move.
// 2. Seams: in every view that joins, the floor must go on over the edge. The
//    colours on both sides of the edge are read from the picture, in the middle
//    of the path: a kerb in front may hide a strip at the side.
//
//   pnpm dev --port 5299 &
//   node test/picture.mjs [url]
import { chromium } from 'playwright'

const url = process.argv[2] ?? 'http://localhost:5299/'
const browser = await chromium.launch({
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const start = async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  await page.goto(url)
  await page.waitForFunction(() => window.lanternturn, null, {
    timeout: 60_000,
  })
  return page
}
const page = await start()
const count = await page.evaluate(() => window.lanternturn.levels.length)
let bad = 0
const check = async (level) => {
  const page = await start()
  const result = await page.evaluate(async (level) => {
    const { stage, game, open } = window.lanternturn
    open(level)
    await new Promise((resolve) => setTimeout(resolve, 200))
    const g = game()
    const { renderer, world, scene } = stage
    const gl = renderer.getContext()
    const [w, h] = [gl.drawingBufferWidth, gl.drawingBufferHeight]
    g.held.setTrue()
    // Only the building: the robot and the lights move.
    const others = scene.children.filter((c) => c !== world && c.visible)
    others.forEach((c) => (c.visible = false))
    stage.flash = 0
    // A see-through arrow is no building.
    const draw = () => {
      stage.arrows.forEach((arrow) => (arrow.visible = false))
      renderer.clear()
      renderer.render(scene, stage.camera)
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    let turned = false
    const flip = () => {
      const meshes = []
      world.traverse((o) => o.isMesh && meshes.push(o))
      turned = !turned
      if (turned) meshes.reverse()
      meshes.forEach((mesh, i) => {
        mesh.renderOrder = i
        const { attributes, index } = mesh.geometry
        for (const a of index ? [index] : Object.values(attributes)) {
          const size = index ? 3 : a.itemSize * 3
          const copy = a.array.slice()
          const n = copy.length / size
          for (let t = 0; t < n; t++) {
            a.array.set(
              copy.subarray((n - 1 - t) * size, (n - t) * size),
              t * size,
            )
          }
          a.needsUpdate = true
        }
      })
    }
    const at = (look) => {
      stage.aim(look)
      const first = draw()
      flip()
      const second = draw()
      flip()
      let differ = 0
      const where = [0, 0]
      for (let i = 0; i < first.length; i += 4) {
        const d =
          Math.abs(first[i] - second[i]) +
          Math.abs(first[i + 1] - second[i + 1]) +
          Math.abs(first[i + 2] - second[i + 2])
        if (d > 12) {
          differ++
          where[0] = (i / 4) % w
          where[1] = h - Math.floor(i / 4 / w)
        }
      }
      return { differ, where, pixels: first }
    }

    const flicker = []
    const seams = []
    let joined = 0
    let moving = 0
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
    const poses = g.states
    for (const pose of poses) {
      if (g.parts.length) {
        for (const part of g.parts) part.value.set(pose[part.id])
        await wait(700)
        others.forEach((c) => (c.visible = false))
      }
      const [low, high] = g.level.pitch
      // Odd steps, so that no face is seen exactly from its side.
      for (let yaw = -179; yaw < 180; yaw += poses.length > 1 ? 31 : 11) {
        for (const k of [0.05, 0.45, 0.95]) {
          const pitch = low + (high - low) * k
          const { differ, where } = at({ yaw, pitch })
          // A few pixels on the edge of a face are no flicker.
          if (differ > 12) flicker.push([yaw, Math.round(pitch), differ, where])
        }
      }

      // On the way to the next pose: the same two drawings, from six sides.
      for (const piece of stage.pieces) {
        const { model } = piece
        if (!model || model.value() === model.mover.max) continue
        for (const part of [0.12, 0.5, 0.88]) {
          // As if a finger holds it there.
          stage.press = { pull: { piece } }
          piece.live = model.value() + part
          stage.placePieces(0)
          for (let yaw = -170; yaw < 180; yaw += 60) {
            const { differ, where } = at({ yaw, pitch: (low + high) / 2 })
            moving++
            if (differ > 12) {
              flicker.push([yaw, `${piece.part.id} +${part}`, differ, where])
            }
          }
        }
        piece.live = model.value()
        stage.press = null
        stage.placePieces(0)
      }

      for (const [i, view] of g.scene().views.entries()) {
        joined++
        // The gates of this view are open, as in the game.
        stage.ends.forEach(({ mesh, index }) => {
          const mine = view.joints.some(
            (j) => j.far === index || j.near === index,
          )
          mesh.scale.y = mine ? 0.025 : 0.24
        })
        const { pixels } = at(view.look)
        for (const { far, near } of view.joints) {
          const sides = [far, near].map((e) => {
            const { center, out } = g.scene().ends[e]
            const colours = []
            for (const deep of [0.22, 0.3, 0.4]) {
              for (const side of [-0.2, -0.1, 0, 0.1, 0.2]) {
                const along = 0.5 - deep
                const p = stage.middle.clone()
                p.set(
                  center[0] + out[0] * along + out[2] * side,
                  center[1],
                  center[2] + out[2] * along + out[0] * side,
                )
                const [x, y] = stage.toScreen(p)
                const px = Math.round((x / stage.width) * w)
                const py = Math.round((1 - y / stage.height) * h)
                const o = (py * w + px) * 4
                colours.push([pixels[o], pixels[o + 1], pixels[o + 2]])
              }
            }
            return colours
          })
          const all = sides.flat()
          const middle = [0, 1, 2].map(
            (c) => all.map((p) => p[c]).sort((a, b) => a - b)[all.length >> 1],
          )
          const odd = all.filter(
            (p) => Math.max(...p.map((v, c) => Math.abs(v - middle[c]))) > 26,
          ).length
          if (odd) seams.push({ pose, view: i, ends: [far, near], odd })
        }
      }
    }
    others.forEach((c) => (c.visible = true))
    return {
      id: g.level.id,
      flicker,
      seams,
      views: joined,
      moving,
      poses: poses.length,
    }
  }, level)
  const good = !result.flicker.length && !result.seams.length
  if (!good) bad++
  console.log(
    `${good ? '✔' : '✖'} ${result.id}: pictures from all sides in ${result.poses} poses, ${result.views} joined views, ${result.moving} pictures of moving parts`,
  )
  if (result.flicker.length) {
    const worst = result.flicker.sort((a, b) => b[2] - a[2]).slice(0, 5)
    console.log(
      `  same depth in ${result.flicker.length} pictures, worst [yaw, pitch, pixels, place]: ${JSON.stringify(worst)}`,
    )
  }
  if (result.seams.length)
    console.log(`  seams: ${JSON.stringify(result.seams)}`)
  await page.close()
}
const all = Array.from({ length: count }, (_, i) => i)
// A few at a time: every one of them keeps the graphics card busy.
await Promise.all(
  [0, 1, 2].map(async () => {
    while (all.length) await check(all.pop())
  }),
)
await browser.close()
process.exit(bad ? 1 : 0)

import { computed, wrap } from '@reatom/core'
import * as T from 'three'
import type { Cue } from '../audio'
import { levels } from '../levels'
import type { reatomApp } from '../model'
import { createFraming, type Insets } from './framing'
import { attachInput } from './input'
import { createStage, type Game, type Stage } from './stage'

const MAX_PIXEL_RATIO = 2
const MAX_PIXELS = 2.6e6
/** The idle animation needs few frames. */
const IDLE_MS = 66
/** Running water needs a few more. */
const FLOW_MS = 40
/** A longer gap is a pause, not a slow frame. */
const MAX_STEP_MS = 100

interface ViewOptions {
  canvas: HTMLCanvasElement
  app: ReturnType<typeof reatomApp>
  onCue: (cue: Cue) => void
  /** Free space around the board in CSS px. */
  insets: () => Insets
  /** Targets have new positions: first layout, resize or new level. */
  onLayout?: () => void
}

/** Draws the current screen of the app. Throws if WebGL is unavailable. */
export function createView({
  canvas,
  app,
  onCue,
  insets,
  onLayout,
}: ViewOptions) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  })
  renderer.autoClear = false
  renderer.setClearColor(0x000000, 0)
  const framing = createFraming()
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')

  let stage: Stage | undefined
  let shown: { screen: string; game: Game } | undefined
  let request = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let lost = false
  let disposed = false
  let time = 0
  let last: number | undefined
  let frames = 0
  let width = 0
  let height = 0

  const snapshot = computed(() => {
    const game = app.game()
    // The stage reads these again in its frame.
    game.state()
    game.motion()
    game.hint()
    game.feedback()
    game.drag()
    return { screen: app.screen(), game }
  }, 'view.snapshot')

  function stop() {
    cancelAnimationFrame(request)
    clearTimeout(timer)
    request = 0
    timer = undefined
    last = undefined
  }
  const asleep = () => disposed || lost || document.hidden || !width || !height

  function invalidate() {
    if (request || asleep()) return
    clearTimeout(timer)
    timer = undefined
    request = requestAnimationFrame(draw)
  }

  function fit() {
    if (!stage || !width || !height) return
    framing.fit(stage.level, width, height, insets())
    onLayout?.()
  }

  function open(screen: string, game: Game) {
    input.cancel()
    stage?.dispose()
    stage = undefined
    if (screen === 'levels') return
    const scene = screen === 'title' || screen === 'finale' ? screen : 'play'
    stage = createStage({
      level: { title: levels[0], finale: levels.at(-1)!, play: game.level }[
        scene
      ],
      game: scene === 'play' ? game : undefined,
      solved: scene === 'finale' ? game.state().poses : undefined,
      scene,
      framing,
      onCue,
      reduced: () => motionQuery.matches,
      time,
    })
    fit()
  }

  const draw = wrap((now: number) => {
    request = 0
    if (asleep()) return
    time += last === undefined ? 0 : Math.min(MAX_STEP_MS, now - last)
    last = now
    const next = snapshot()
    if (next.screen !== shown?.screen || next.game !== shown.game) {
      shown = next
      open(next.screen, next.game)
    }
    frames++
    renderer.clear()
    if (!stage) return stop()
    const pace = stage.frame(time)
    renderer.render(stage.world, framing.camera)
    // Wink is always in front, but keeps its own depth.
    renderer.clearDepth()
    renderer.render(stage.front, framing.camera)
    if (pace === 'fast') invalidate()
    else if (pace === 'flow') timer = setTimeout(invalidate, FLOW_MS)
    else if (pace === 'slow') timer = setTimeout(invalidate, IDLE_MS)
    else last = undefined
  })

  const input = attachInput({
    canvas,
    framing,
    invalidate,
    target: () =>
      stage &&
      shown?.screen === 'play' &&
      app.screen() === 'play' &&
      app.game() === shown.game
        ? { stage, game: shown.game }
        : undefined,
  })

  function resize() {
    if (disposed) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    if (rect.width !== width || rect.height !== height) {
      width = rect.width
      height = rect.height
      input.cancel()
      renderer.setPixelRatio(
        Math.min(
          devicePixelRatio,
          MAX_PIXEL_RATIO,
          Math.sqrt(MAX_PIXELS / (width * height)),
        ),
      )
      renderer.setSize(width, height, false)
    }
    fit()
    invalidate()
  }

  const visibility = wrap(() => {
    if (!document.hidden) return invalidate()
    input.cancel()
    stop()
  })
  const contextLost = wrap((event: Event) => {
    event.preventDefault()
    lost = true
    input.cancel()
    stop()
  })
  const contextRestored = () => {
    lost = false
    invalidate()
  }
  const observer = new ResizeObserver(wrap(resize))
  observer.observe(canvas)
  document.addEventListener('visibilitychange', visibility)
  motionQuery.addEventListener('change', invalidate)
  canvas.addEventListener('webglcontextlost', contextLost)
  canvas.addEventListener('webglcontextrestored', contextRestored)
  const unsubscribe = snapshot.subscribe(invalidate)
  resize()

  /**
   * Centre of a tile (its id) or a handle (its mechanism id) in the committed
   * pose, in CSS px on the canvas. Null if it is hidden or not laid out yet.
   */
  function targetCss(target: number | string) {
    if (app.screen() !== shown?.screen || app.game() !== shown.game) return null
    const point = stage?.targetAt(target)
    return point ? framing.toCss(point) : null
  }
  const onPage = ([x, y]: readonly [number, number]) => {
    const rect = canvas.getBoundingClientRect()
    return [x + rect.left + scrollX, y + rect.top + scrollY] as const
  }
  function robotCss() {
    if (!stage) return
    const { x, y } = stage.robotOnScreen()
    return onPage([((1 + x) * width) / 2, ((1 - y) * height) / 2])
  }
  const targetOnPage = (target: number | string) => {
    const at = targetCss(target)
    return at && onPage(at)
  }
  return {
    resize,
    targetCss,
    dispose() {
      if (disposed) return
      input.cancel()
      disposed = true
      stop()
      unsubscribe()
      observer.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      motionQuery.removeEventListener('change', invalidate)
      canvas.removeEventListener('webglcontextlost', contextLost)
      canvas.removeEventListener('webglcontextrestored', contextRestored)
      input.dispose()
      stage?.dispose()
      stage = undefined
      renderer.dispose()
    },
    /** For tests. Positions are CSS px on the page. */
    debug: () => ({
      frames,
      geometries: renderer.info.memory.geometries,
      effects: stage?.effects ?? 0,
      water: stage?.water ?? [],
      robotCss: robotCss(),
      tileCss: targetOnPage,
      handleCss: targetOnPage,
      /** The drawn place of a handle, also between two poses. */
      partCss: (id: string) => {
        const i = stage?.level.mechanisms.findIndex((m) => m.id === id) ?? -1
        return i < 0 ? null : onPage(framing.toCss(stage!.handleAt(i)))
      },
    }),
  }
}

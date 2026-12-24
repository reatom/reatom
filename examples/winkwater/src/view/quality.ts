import type * as THREE from 'three'

/** From the best picture to the fastest one. */
const STEPS = [
  { ratio: 2, shadow: 2048, every: 1 },
  { ratio: 1.6, shadow: 1024, every: 1 },
  { ratio: 1.3, shadow: 1024, every: 2 },
  { ratio: 1, shadow: 512, every: 3 },
  { ratio: 1, shadow: 0, every: 1 },
] as const
const FRAMES = 45

/**
 * Keeps the game smooth. When many frames come late, the picture gets a little
 * softer. It never goes back up, so it does not change all the time.
 */
export class Quality {
  step = 0
  private readonly renderer: THREE.WebGLRenderer
  private readonly sun: THREE.DirectionalLight
  private readonly onChange: () => void
  private gaps: number[] = []
  private frame = 0

  constructor(
    renderer: THREE.WebGLRenderer,
    sun: THREE.DirectionalLight,
    onChange: () => void,
  ) {
    this.renderer = renderer
    this.sun = sun
    this.onChange = onChange
    renderer.shadowMap.autoUpdate = false
    this.apply()
  }

  /** `gap` is the time since the last frame, in milliseconds. */
  update(gap: number) {
    const { every } = STEPS[this.step]
    this.renderer.shadowMap.needsUpdate = this.frame++ % every === 0
    // A long pause is another tab or a new garden, not a slow phone.
    if (gap > 120) return
    this.gaps.push(gap)
    if (this.gaps.length < FRAMES) return
    const middle = this.gaps.sort((a, b) => a - b)[FRAMES >> 1]
    this.gaps = []
    if (middle < 21 || this.step === STEPS.length - 1) return
    this.step++
    this.apply()
    this.onChange()
  }

  private apply() {
    const { ratio, shadow } = STEPS[this.step]
    this.renderer.setPixelRatio(Math.min(ratio, window.devicePixelRatio || 1))
    this.sun.castShadow = shadow > 0
    if (shadow) this.sun.shadow.mapSize.set(shadow, shadow)
    this.sun.shadow.map?.dispose()
    this.sun.shadow.map = null
  }
}

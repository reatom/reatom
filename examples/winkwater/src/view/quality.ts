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

const RECOVER = 6000

/** Use display intervals in milliseconds. One slow frame cannot change quality. */
export class FrameBudget {
  step = 0
  private gaps: number[] = []
  private clear = 0
  private retry = RECOVER
  private trial = 0
  private flat = 0

  sample(gap: number) {
    // Ignore tab switches and garden loads. Require fresh evidence afterwards.
    if (!(gap > 0 && gap <= 120)) {
      this.gaps.length = this.clear = this.flat = 0
      return
    }
    const gaps = this.gaps
    gaps.push(gap)
    if (gaps.length < FRAMES) return
    gaps.sort((a, b) => a - b)
    const median = gaps[FRAMES >> 1]
    const slow = gaps[Math.floor(FRAMES * 0.9)]
    const elapsed = gaps.reduce((sum, t) => sum + t)
    // A locked 30 Hz display still delivers even frames after two cuts.
    const capped = gaps[4] > 32 && slow < 35
    this.flat = capped ? this.flat + 1 : 0
    gaps.length = 0
    if (this.flat >= 3) {
      this.step = Math.max(0, this.step - 1)
      this.clear = this.trial = 0
      return
    }
    if (median >= 21) {
      if (this.trial > 0) this.retry = Math.min(60000, this.retry * 2)
      this.clear = this.trial = 0
      this.step = Math.min(STEPS.length - 1, this.step + 1)
      return
    }
    if (this.trial > 0) {
      this.trial -= elapsed
      if (this.trial <= 0) this.retry = RECOVER
    }
    this.clear = this.step && slow < 19 ? this.clear + elapsed : 0
    if (this.clear >= this.retry) {
      this.step--
      this.clear = 0
      this.trial = 3000
    }
  }
}

export class Quality {
  private readonly budget = new FrameBudget()
  get step() {
    return this.budget.step
  }
  private readonly renderer: THREE.WebGLRenderer
  private readonly sun: THREE.DirectionalLight
  private readonly onChange: () => void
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
    const previous = this.step
    this.budget.sample(gap)
    if (this.step !== previous) {
      this.frame = 0
      this.apply()
      this.onChange()
    }
    this.renderer.shadowMap.needsUpdate =
      this.frame++ % STEPS[this.step].every === 0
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

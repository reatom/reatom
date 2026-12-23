import { atom, effect, onEvent, wrap } from '@reatom/core'

import { pressControl } from '../model'
import { playerWindow } from '../windowControls'

export const adjustment = atom('', 'metal.adjustment')

// Dwell and return are in milliseconds. Use the same stop for the audible
// release and the keycap, even when both pointer events land in one frame.
const skip = {
  kind: 'rocker',
  speed: 1,
  level: 0.78,
  dwell: 48,
  recoil: 26,
} as const
const transport = [
  skip,
  { kind: 'play', speed: 0.94, level: 1, dwell: 76, recoil: 40 },
  { kind: 'rocker', speed: 1.18, level: 0.72, dwell: 56, recoil: 30 },
  { kind: 'stop', speed: 0.82, level: 1, dwell: 94, recoil: 48 },
  skip,
] as const
const small = {
  kind: 'switch',
  speed: 1,
  level: 0.58,
  dwell: 42,
  recoil: 22,
} as const

type Feedback = {
  down(key: number, range: number, dwell: number, recoil: number): void
  up(): void
  cancel(): void
}

export function bindControls(
  player: HTMLElement,
  motion: MediaQueryList,
  feedback?: Feedback,
) {
  // Order matches the key and slider indices in surface.frag.
  const keys = Array.from(
    player.querySelectorAll(
      '.keys button, .eq-options button, .eq-options select, .playlist-actions button',
    ),
  )
  const ranges = Array.from(player.querySelectorAll('input[type="range"]'))
  let pointer: number | undefined
  let release: (() => void) | undefined
  let lastValue = 0
  let lastTick = -Infinity
  let displayTimer = 0

  function display(input: HTMLInputElement) {
    // Reuse the native control's formatted value without announcing it twice.
    adjustment.set(`${input.ariaLabel}  ${input.ariaValueText}`)
    if (pointer === undefined) resetDisplay()
    else clearTimeout(displayTimer)
  }

  function resetDisplay() {
    clearTimeout(displayTimer)
    displayTimer = window.setTimeout(
      wrap(() => adjustment.set('')),
      900,
    )
  }

  function press(target: Element) {
    const key = keys.indexOf(target)
    const range = ranges.indexOf(target)
    if (
      target.matches(':disabled') ||
      (key < 0 && range < 0 && !target.matches('header button, .mute'))
    )
      return
    const profile = transport[key] ?? small
    const { dwell, recoil } = profile
    if (range < 0) {
      clearTimeout(displayTimer)
      adjustment.set('')
      release = pressControl(profile)
      // The title bar and mute are flush inlays. The CSS skin and reduced
      // motion mode also use shadows for taps shorter than a frame.
      if (key < 0 || motion.matches || !player.hasAttribute('data-metal')) {
        const cap = target.closest('label') ?? target
        cap.animate([{ boxShadow: 'var(--contact)' }, {}], {
          duration: dwell + 3 * recoil,
          easing: motion.matches ? 'step-end' : 'ease-in',
        })
      }
    } else {
      lastValue = (target as HTMLInputElement).valueAsNumber
    }
    if (!motion.matches) feedback?.down(key, range, dwell, recoil)
    return true
  }

  function lift() {
    if (adjustment()) resetDisplay()
    release?.()
    release = undefined
    pointer = undefined
    feedback?.up()
  }

  function cancel() {
    clearTimeout(displayTimer)
    adjustment.set('')
    release = undefined
    pointer = undefined
    feedback?.cancel()
  }

  function tick(input: HTMLInputElement) {
    display(input)
    const value = input.valueAsNumber
    const previous = lastValue
    lastValue = value
    const eq = Number(input.min) < 0
    const center = eq && previous !== 0 && previous * value <= 0
    const divisions = input.matches('.volume') ? 10 : 20
    const detent = (v: number) =>
      Math.trunc(eq ? v / 3 : (v * divisions) / Number(input.max))
    const crossed = detent(previous) !== detent(value)
    const now = performance.now()
    if ((center || crossed) && now - lastTick >= (center ? 30 : 55)) {
      lastTick = now
      pressControl({
        kind: 'tick',
        speed: center ? 0.76 : 1.1,
        level: center ? 0.52 : 0.24,
      })
    }
  }

  const bindings = effect(() => {
    const view = playerWindow()
    cancel()
    onEvent(view, 'blur', cancel)
    onEvent(motion, 'change', cancel)
    onEvent<PointerEvent>(player, 'pointerdown', (event) => {
      if (
        !event.isPrimary ||
        event.button !== 0 ||
        !(event.target instanceof Element)
      )
        return
      if (press(event.target)) {
        // A native select can consume pointerup while its menu is open.
        if (event.target instanceof HTMLSelectElement) lift()
        else {
          pointer = event.pointerId
          if (event.target instanceof HTMLInputElement) display(event.target)
        }
      }
    })
    onEvent<PointerEvent>(view, 'pointerup', (event) => {
      if (event.pointerId === pointer) lift()
    })
    onEvent<PointerEvent>(view, 'pointercancel', (event) => {
      if (event.pointerId === pointer) cancel()
    })
    onEvent<MouseEvent>(
      player,
      'click',
      (event) => {
        // Keyboard, shortcuts and assistive activation have no pointer stroke.
        if (event.detail || !(event.target instanceof HTMLButtonElement)) return
        if (press(event.target)) lift()
      },
      { capture: true },
    )
    onEvent<KeyboardEvent>(player, 'keydown', ({ target }) => {
      if (target instanceof HTMLInputElement && target.type === 'range')
        lastValue = target.valueAsNumber
    })
    onEvent<InputEvent>(player, 'input', ({ target }) => {
      if (target instanceof HTMLInputElement && target.type === 'range')
        tick(target)
    })
    // Double-click resets a fader in the model without a native input event.
    onEvent<MouseEvent>(player, 'dblclick', ({ target }) => {
      if (target instanceof HTMLInputElement && target.matches('.fader input'))
        tick(target)
    })
  }, 'metal.controls.events')
  return () => {
    clearTimeout(displayTimer)
    bindings.unsubscribe()
  }
}

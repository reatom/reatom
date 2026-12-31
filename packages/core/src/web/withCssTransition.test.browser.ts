import { afterEach, expect, test } from 'test'
import { cdp } from 'vitest/browser'

import { action, atom, computed } from '../core'
import { withAbort } from '../extensions'
import { wrap } from '../methods'
import { sleep } from '../utils'
import { cssTransition } from './cssTransition'
import { withCssTransition } from './withCssTransition'

let cleanups: Array<() => unknown> = []
afterEach(async () => {
  for (let cleanup of cleanups.splice(0)) await cleanup()
})

/** Adds a box with a transition name and a stylesheet to the page. */
const setup = (css = '') => {
  let style = document.createElement('style')
  style.textContent = `#box { view-transition-name: box; width: 50px; height: 50px; } ${css}`
  let box = document.createElement('div')
  box.id = 'box'
  document.body.append(style, box)
  cleanups.push(
    () => style.remove(),
    () => box.remove(),
  )
  return box
}

/** Records native transitions, the browser still runs them. */
const spy = (host = document) => {
  let transitions: Array<ViewTransition> = []
  host.startViewTransition = function (update) {
    let transition = Object.getPrototypeOf(this).startViewTransition.call(
      this,
      update,
    )
    transitions.push(transition)
    return transition
  }
  cleanups.push(async () => {
    Reflect.deleteProperty(host, 'startViewTransition')
    for (let transition of transitions) transition.skipTransition()
    await Promise.allSettled(transitions.map(({ finished }) => finished))
  })
  return transitions
}

const getAnimation = (part: string) =>
  document
    .getAnimations()
    .find(
      ({ effect }) =>
        (effect as KeyframeEffect).pseudoElement ===
        `::view-transition-${part}`,
    )

const getStyle = (part: string) =>
  getComputedStyle(document.documentElement, `::view-transition-${part}`)

const reduceMotion = async () => {
  let set = (value: string) =>
    cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value }],
    })
  cleanups.push(() => set(''))
  await set('reduce')
}

test('animates from the view before the call to the view after it', async () => {
  let box = setup()
  let transitions = spy()
  let grow = action(async () => {
    await wrap(sleep(50))
    box.style.width = '200px'
    return 'done'
  }, 'grow').extend(withCssTransition())

  expect(await wrap(grow())).toBe('done')
  expect(transitions.length).toBe(1)
  await wrap(transitions[0]!.ready)

  let [from] = (
    getAnimation('group(box)')!.effect as KeyframeEffect
  ).getKeyframes()
  expect(from!.width).toBe('50px')
  expect(getStyle('group(box)').width).toBe('50px')
  expect(getComputedStyle(box).width).toBe('200px')

  await wrap(transitions[0]!.finished)
  expect(getAnimation('group(box)')).toBe(undefined)
})

test('the view must change after the capture, in the next frame', async () => {
  let box = setup()
  let transitions = spy()
  let resize = action(async (width: number, nextFrame: boolean) => {
    if (nextFrame) {
      await wrap(new Promise((r) => requestAnimationFrame(() => setTimeout(r))))
    }
    box.style.width = `${width}px`
  }, 'resize').extend(withCssTransition())

  await wrap(resize(100, false))
  await wrap(transitions[0]!.ready)
  expect(getStyle('group(box)').width).toBe('100px')
  await wrap(transitions[0]!.finished)

  await wrap(resize(200, true))
  await wrap(transitions[1]!.ready)
  expect(getStyle('group(box)').width).toBe('100px')
  expect(getComputedStyle(box).width).toBe('200px')
})

test('animates a new promise of an atom once', async () => {
  let box = setup()
  let transitions = spy()
  let width = atom(50, 'width')
  let resize = computed(async () => {
    let value = width()
    await wrap(sleep(50))
    box.style.width = `${value}px`
  }, 'resize').extend(withCssTransition())

  resize.subscribe()
  await wrap(transitions[0]!.finished)

  width.set(200)
  await wrap(sleep())
  resize()
  expect(transitions.length).toBe(2)
  await wrap(transitions[1]!.ready)
  expect(getStyle('group(box)').width).toBe('50px')
})

test.each(['reject', 'abort'])('finishes the animation on %s', async (how) => {
  setup()
  let transitions = spy()
  let fail = action(async () => {
    await wrap(sleep(how === 'reject' ? 50 : 10_000))
    throw new Error('test')
  }, 'fail').extend(withAbort(), withCssTransition())

  let promise = fail()
  let result = promise.catch((error: Error) => error)
  await wrap(sleep(50))
  if (how === 'abort') fail.abort()

  expect(await wrap(result)).toBeInstanceOf(Error)
  await wrap(transitions[0]!.updateCallbackDone)
  await wrap(transitions[0]!.finished)
})

test('the delay counts the time of the native capture', async () => {
  setup()
  let transitions = spy()
  let load = action(() => new Promise(() => {}), 'load').extend(
    withCssTransition(200),
  )

  let start = performance.now()
  load()
  // The page is busy, so the browser captures the old view late.
  while (performance.now() - start < 150);
  await wrap(transitions[0]!.updateCallbackDone)

  let time = performance.now() - start
  expect(time).toBeGreaterThan(195)
  // A full delay after the capture gives 350 ms or more.
  expect(time).toBeLessThan(330)
})

test('a new call takes over the animation, not the work', async () => {
  setup()
  let transitions = spy()
  let done: Array<number> = []
  let load = action(async (id: number) => {
    await wrap(sleep(50))
    done.push(id)
  }, 'load').extend(withCssTransition())

  await wrap(Promise.all([load(1), load(2)]))
  expect(done).toEqual([1, 2])

  let error = await wrap(transitions[0]!.ready.catch((error: Error) => error))
  expect((error as Error).name).toBe('AbortError')
  await wrap(transitions[1]!.ready)
  await wrap(transitions[1]!.finished)
})

test('animates only the target element', async () => {
  let box = setup()
  // Chromium has element-scoped transitions, other browsers run the source only.
  expect('startViewTransition' in box).toBe(true)
  let page = spy()
  let transitions = spy(box as unknown as Document)
  let load = action(async () => {
    await wrap(sleep(50))
    box.textContent = 'new'
  }, 'load').extend(withCssTransition(undefined, box))

  await wrap(load())
  expect(page.length).toBe(0)
  expect(transitions.length).toBe(1)
  await wrap(transitions[0]!.ready)
  await wrap(transitions[0]!.finished)
})

test('cssTransition styles the native animation', async () => {
  let box = setup(
    cssTransition('box', {
      group: 'animation-duration: 180ms; animation-timing-function: ease-out;',
      // The browser sets the blend mode with an animation of its own, and
      // only an important declaration is stronger.
      old: 'mix-blend-mode: normal !important;',
      new: 'mix-blend-mode: normal !important;',
    }) + cssTransition('root', { group: 'animation-duration: 90ms;' }),
  )
  let transitions = spy()
  let grow = action(async () => {
    await wrap(sleep(50))
    box.style.width = '200px'
  }, 'grow').extend(withCssTransition())

  await wrap(grow())
  await wrap(transitions[0]!.ready)

  expect(getStyle('group(box)').animationDuration).toBe('0.18s')
  expect(getStyle('group(box)').animationTimingFunction).toBe('ease-out')
  expect(getStyle('old(box)').mixBlendMode).toBe('normal')
  expect(getStyle('new(box)').mixBlendMode).toBe('normal')
  expect(getStyle('group(root)').animationDuration).toBe('0.09s')
  expect(getAnimation('group(box)')!.effect!.getTiming().duration).toBe(180)
})

test('cssTransition turns off only its own animation for reduced motion', async () => {
  let box = setup(cssTransition('box', { group: 'animation-duration: 180ms;' }))
  let transitions = spy()
  await wrap(reduceMotion())
  let grow = action(async () => {
    await wrap(sleep(50))
    box.style.width = '200px'
  }, 'grow').extend(withCssTransition())

  await wrap(grow())
  await wrap(transitions[0]!.ready)

  for (let part of ['group(box)', 'old(box)', 'new(box)']) {
    expect(getStyle(part).animationName).toBe('none')
    expect(getAnimation(part)).toBe(undefined)
  }
  // Without the animation the group has the new size at once.
  expect(getStyle('group(box)').width).toBe('200px')
  expect(getAnimation('old(root)')).toBeInstanceOf(Animation)
})

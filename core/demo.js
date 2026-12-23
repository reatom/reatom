export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function element(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props)
  node.append(...children)
  return node
}

/**
 * A live example that is only text. `create` runs in its own context and returns
 * `view() → { status, isOk, text }`, `steps` and `stop`. The view is drawn after each step.
 */
export function draw(core, root, create) {
  const frame = core.context.start()
  const app = frame.run(create)
  const banner = element('div', {})
  const card = element('div', { className: 'card' })
  root.append(banner, card)
  const show = () =>
    frame.run(() => {
      const { status, isOk, text } = app.view()
      banner.className = isOk ? 'banner' : 'banner failed'
      banner.textContent = status
      card.textContent = text
    })
  const steps = Object.fromEntries(
    Object.entries(app.steps).map(([name, step]) => [
      name,
      async () => {
        await frame.run(step)
        await pause(20)
        show()
      },
    ]),
  )
  show()
  return { steps, stop: () => app.stop?.() }
}

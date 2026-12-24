export const get = (id: string) => document.getElementById(id)!
export const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector))
export function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = '',
  className = '',
) {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = className
  return el
}
export function button(label: string, handler: () => void, className = '') {
  const el = element('button', label, className)
  el.onclick = handler
  return el
}

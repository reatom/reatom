import { describe, expect, test } from 'vitest'

import { transformReatomModule } from './transform.ts'

const routes = `import { reatomRoute } from '@reatom/core'
const layout = reatomRoute({ layout: true })
const child = layout.reatomRoute('child')
`
const isRootHeld = (code: string) =>
  transformReatomModule(routes + code, { filename: 'routes.tsx' })!.code.match(
    /\((.*) && route\.parent === /,
  )![1]

const always = 'true'
const never = 'false'
const withoutRefresh = 'typeof globalThis.$RefreshReg$ !== "function"'

describe('exports that can hold a root route', () => {
  test.each([
    ['export { layout }', always],
    ['export { layout as Layout }', always],
    ['export default layout', always],
    ['export const Routes = { layout }', always],
    ['export default { nested: { value: layout } }', always],
    ['export const LayoutRoute = reatomRoute("own")', always],
    ['export const { a, b: [c] } = pick(layout)', always],
    ['export const open = () => layout.go()', always],
    ['const go = () => layout.go()\nexport function open() { go() }', always],
    ['export const all = []\nall.push(1)\nall[0] = layout', always],
    ['export const all = []\nall.push(layout)', always],
    ['export const all = {}\nObject.assign(all, { layout })', always],
    ['const a = () => [b, layout]\nconst b = () => a()\nexport { b }', always],
    [
      'export const all = []\nfunction add() { all.push(layout) }\nadd()',
      always,
    ],
    ['export const all = new Map()\nall.set("layout", layout)', always],
    ['export default Object.freeze({ layout })', always],
    ['export const Routes = Object.freeze({ layout })', always],
    ['export default layout.extend(() => ({}))', always],
    ['export const App = () => <p>{layout.render()}</p>', withoutRefresh],
    [
      'export default function App() { return layout.render() }',
      withoutRefresh,
    ],
    [
      'const App = memo(() => layout.render())\nexport default App',
      withoutRefresh,
    ],
    [
      'function App() { return layout.render() }\nexport default memo(App)',
      withoutRefresh,
    ],
    ['export {}', never],
    [
      'export const all = {}\nfunction set(all) { all.own = layout }\nset({})',
      never,
    ],
    ['export const log = (value) => value\nlog(layout)', never],
    ['export const format = (layout: string) => layout.trim()', never],
    [
      'export function size() { const layout = [1]; return layout.length }',
      never,
    ],
    ['export const version = 42', never],
    ['export const slug = (text: string) => text.trim()', never],
    ['export const size = (value: { layout: number }) => value.layout', never],
    ['export type Layout = typeof layout', never],
    ['export const debug = { get value() { throw new Error() } }', never],
  ])('%s', (code, expected) => {
    expect(isRootHeld(code)).toBe(expected)
  })
})

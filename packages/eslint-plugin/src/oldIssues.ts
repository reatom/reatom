import { Linter } from 'eslint'
import { unitNamingRule } from './rules/unit-naming-rule'
for (const code of [
  'const [, setOpen] = useOpen()',
  'function App() { const [, setOpen] = useOpen() }',
  "const myEvent = action('myEvent')",
  "function f() { const [a, , b] = x; const c = atom(0, 'c') }",
]) {
  try {
    const m = new Linter().verify(code, [
      { plugins: { r: { rules: { u: unitNamingRule } } }, rules: { 'r/u': 2 } },
    ] as never)
    console.log(code, '=>', JSON.stringify(m.map((x) => x.message)))
  } catch (e) {
    console.log(code, '=> THROW', (e as Error).message.split('\n')[0])
  }
}

// node atom-memory.mjs
import { execFileSync } from 'node:child_process'

const [, file, name] = process.argv
if (!name) {
  for (const name of ['before', 'after'])
    console.log(
      name.padEnd(7),
      execFileSync(process.execPath, ['--expose-gc', file, name], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
    )
  process.exit()
}

const { action, atom, computed, reatomForm, withAsyncData } = await import(
  `reatom-${name}`
)
const cases = {
  atom: [5000, (i) => atom(0, `atom${i}`)],
  computed: [5000, (i) => computed(() => i, `computed${i}`)],
  action: [5000, (i) => action(() => i, `action${i}`)],
  query: [
    1000,
    (i) => action(async () => i, `query${i}`).extend(withAsyncData()),
  ],
  form: [200, (i) => reatomForm({ a: '', b: '', c: 0 }, { name: `form${i}` })],
}
const heap = async () => {
  await new Promise((resolve) => setTimeout(resolve, 5))
  for (let i = 0; i < 6; i++) gc()
  return process.memoryUsage().heapUsed
}

const result = []
for (const [kind, [count, create]] of Object.entries(cases)) {
  // warm up, so that compiled code does not count
  for (let i = 0; i < count; i++) create(-i)
  const list = new Array(count).fill(null)
  await heap()
  const start = await heap()
  for (let i = 0; i < count; i++) list[i] = create(i)
  const bytes = Math.round(((await heap()) - start) / list.length)
  result.push(`${kind} ${bytes} B`)
}
console.log(result.join(', '))

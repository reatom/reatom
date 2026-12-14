import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Use the production bundler already installed by this package's tsdown.
const require = createRequire(import.meta.url)
const { rolldown } = await import(
  pathToFileURL(
    require.resolve('rolldown', {
      paths: [require.resolve('tsdown')],
    }),
  )
)
const production = fileURLToPath(new URL('../dist/index.js', import.meta.url))
const markers = {
  index: '.pageCount',
  cursor: '.setPage',
  pagination: 'Stale pagination commit',
  loading: 'List loading requires',
}
const fixtures = {
  list: ['reatomLinkedList', 'reatomLinkedList((item) => item)', []],
  view: [
    'reatomLinkedList,reatomView,atom',
    'reatomView(reatomLinkedList((item) => item), {offset:atom(0),limit:atom(20)})',
    [],
  ],
  virtual: [
    'reatomLinkedList,reatomVirtual',
    'reatomVirtual(reatomLinkedList((item) => item), {itemSize:26})',
    [],
  ],
  loading: [
    'reatomLinkedList,reatomView,atom,withListLoading',
    'reatomView(reatomLinkedList((item) => item), {offset:atom(0),limit:atom(20)}).extend(withListLoading(globalThis.customLoading))',
    ['loading'],
  ],
  indexOnly: ['reatomIndexPagination', 'reatomIndexPagination()', ['index']],
  cursorOnly: [
    'reatomCursorPagination',
    'reatomCursorPagination()',
    ['cursor'],
  ],
  index: [
    'reatomLinkedList,withPagination,reatomIndexPagination',
    'reatomLinkedList((item) => item).extend(withPagination(reatomIndexPagination(100),globalThis.query,(item)=>item.id))',
    ['index', 'pagination'],
  ],
  cursor: [
    'reatomLinkedList,withPagination,reatomCursorPagination',
    'reatomLinkedList((item) => item).extend(withPagination(reatomCursorPagination(100),globalThis.query,(item)=>item.id))',
    ['cursor', 'pagination'],
  ],
  custom: [
    'reatomLinkedList,withPagination',
    'reatomLinkedList((item) => item).extend(withPagination(globalThis.customPagination,globalThis.query,(item)=>item.id))',
    ['pagination'],
  ],
}
for (const [name, [imports, expression, included]] of Object.entries(
  fixtures,
)) {
  const entry = '\0pagination-consumer'
  const bundle = await rolldown({
    input: entry,
    external: ['idb-keyval'],
    plugins: [
      {
        name: 'pagination-consumer',
        resolveId(id) {
          if (id === entry) return entry
        },
        load(id) {
          if (id === entry)
            return `import {${imports}} from ${JSON.stringify(production)};globalThis.fixture=${expression};`
        },
      },
    ],
  })
  const { output } = await bundle.generate({ format: 'esm' })
  const code = output
    .filter((item) => item.type === 'chunk')
    .map((item) => item.code)
    .join('\n')
  for (const [feature, marker] of Object.entries(markers)) {
    assert.equal(
      code.includes(marker),
      included.includes(feature),
      `${name}: unexpected ${feature} inclusion`,
    )
  }
  console.log(
    `${name}: ${Buffer.byteLength(code)} bytes, only ${included.join(', ') || 'local primitives'}`,
  )
  await bundle.close()
}

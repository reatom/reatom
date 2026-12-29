import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import console from 'node:console'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import process from 'node:process'

const handbook = '../../docs/src/content/docs/handbook'
const reference = '../../skills/reatom/REFERENCE.md'
const fields = 'forms/concepts'
const field = fields + '/field-atom'
const array = fields + '/field-array'
const set = fields + '/fieldset'
const storage =
  "import { atom, withLocalStorage, withCookie, withCookieStore, withBroadcastChannel, withSessionStorage, withIndexedDb } from '@reatom/core'"
const fieldSet =
  "import { reatomField, reatomFieldSet, withLocalStorage } from '@reatom/core'"
const location = `
import { urlAtom } from '@reatom/core'
urlAtom.sync.set(() => () => {})
urlAtom.set(new URL('https://example.org/?page=2'))
`

mkdirSync('build', { recursive: true })
const dir = mkdtempSync('build/docs-')
const runs = []
let checked = 0

// Match one complete fence. Removing or duplicating a checked example must fail CI.
function example(page, anchor, before = '', after = '', expectedValues = 0) {
  const file = page.startsWith('../') ? page : `${handbook}/${page}.md`
  const markdown = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  const fences = markdown.matchAll(
    /^```(?:ts|typescript)\b[^\n]*\n([\s\S]*?)^``` *$/gm,
  )
  const matches = Array.from(fences).filter(([, code]) => code.includes(anchor))
  assert.equal(
    matches.length,
    1,
    `${file}: expected one example containing "${anchor}"`,
  )
  const match = matches[0]
  const line = markdown.slice(0, match.index).split('\n').length + 1
  const name = `${basename(file)}-${line}`
  const source = `${file}:${line}`
  let count = 0
  const code = match[1].replace(/^(.+?) \/\/ => (.+)$/gm, (_, expr, json) => {
    count++
    return `assert.deepEqual(${expr}, ${JSON.stringify(JSON.parse(json))})`
  })
  assert.equal(count, expectedValues, source)
  writeFileSync(
    join(dir, name + '.ts'),
    [
      "import assert from 'node:assert/strict'",
      "globalThis.fetch = async () => { throw Error('Unexpected request') }",
      before,
      code,
      after,
    ].join('\n'),
  )
  checked++
  if (after || count) runs.push([name, source])
  return name
}

example(
  array,
  'const newItem =',
  `
import { reatomBoolean, reatomField, reatomFieldArray, withField } from '@reatom/core'
import { z } from 'zod'
`,
  '',
  3,
)
example(
  array,
  'const group =',
  "import { reatomField, reatomFieldArray } from '@reatom/core'",
  '',
  2,
)
for (const anchor of ['minLength: 3', 'const checkUsernameIsFree']) {
  example(
    field,
    anchor,
    "import { reatomField, wrap } from '@reatom/core'",
    `
    usernameField.validation.trigger()
    assert.equal(usernameField.validation.errors()[0]?.message, 'Username is required')
  `,
  )
}
const available = 'globalThis.fetch = async () => Response.json(true)'
const shortName = `
  usernameField.change('x')
  await Promise.resolve()
  await usernameField.validation.trigger().validating
  assert.equal(usernameField.validation.errors()[0]?.message, 'Username is too short')
`
const schema = example(
  field,
  'const usernameSchema =',
  available,
  shortName + '\nexport { usernameSchema }',
)
example(
  field,
  'focus.touched ? usernameSchema',
  `
  import { reatomField } from '@reatom/core'
  import { usernameSchema } from './${schema}.js'
  ${available}
`,
  `
  usernameField.focus.in()
  usernameField.focus.out()
  ${shortName}
`,
)
example('forms/recipes/async-validation-debounce', 'const usernameField =')
for (const anchor of ['const usernameField =', 'username: reatomField(']) {
  example(
    set,
    anchor,
    fieldSet,
    "assert.deepEqual(fieldSet(), { username: '', age: 25 })",
  )
}
example(
  set,
  'initState: 25',
  "import { reatomForm } from '@reatom/core'",
  `
  assert.equal(form.fields.username(), '')
  assert.equal(form.fields.age(), 25)
`,
)

example('async', 'import { atom, computed, sleep,')
example('suspense', 'const userSettings = atom(')
example('suspense', 'const todos = atom<')
example(
  reference,
  '// routes.ts',
  'declare function html(strings: TemplateStringsArray, ...values: unknown[]): string',
)
example(
  'persist',
  "const configuredAtom = atom('default'",
  '',
  "assert.equal(configuredAtom(), 'default')",
)
example('persist', 'const gameChannel =')
example('persist', 'const userDataChannel =')
example(
  'persist',
  "const languageAtom = atom('en', 'language')",
  '',
  "assert.equal(themeAtom(), 'light')",
)
example('persist', 'const regionAtom =', '', "assert.equal(regionAtom(), 'US')")
example(
  'persist',
  'const formAtomWithMigration =',
  "import { atom, withLocalStorage } from '@reatom/core'",
  `
  assert.deepEqual(fromSnapshot({email:'a@example.org',preferences:{theme:'light'}}),
    {email:'a@example.org',preferences:{theme:'light'},isSubmitting:false,errors:[]})
  assert.deepEqual(fromSnapshot({}), initialState)
`,
)
example(
  'persist',
  'const notificationsAtom =',
  storage,
  "assert.equal(languageAtom(), 'en')",
)
example(
  'persist',
  'const liveStatusAtom =',
  storage,
  "assert.equal(layoutAtom(), 'grid')",
)
example(
  'routing',
  'urlAtom.catchLinks',
  location,
  'assert.equal(urlAtom.catchLinks(), false)',
)
example(
  'routing',
  'userId: z.codec',
  location,
  "assert.equal(urlAtom().pathname, '/users/123')",
  1,
)
const route = `
  import { reatomRoute, wrap } from '@reatom/core'
  import { z } from 'zod'
  ${location}
`
example('routing', 'searchRoute.go({ q:', route, '', 2)
example(
  'routing',
  'const params = await wrap(searchRoute.loader())',
  route + "\nurlAtom.go('/search?q=books&page=3')",
  'assert.equal(params.page, 3)',
)
example(
  'routing',
  "withSearchParams('page'",
  location,
  `
  const unsubscribe = page.subscribe()
  assert.equal(page(), 2)
  page.next()
  await Promise.resolve()
  assert.equal(page(), 3)
  assert.equal(urlAtom().searchParams.get('page'), '3')
  page.prev()
  assert.equal(page(), 2)
  await Promise.resolve()
  urlAtom.go('/?page=bad')
  assert.equal(page(), 1)
  unsubscribe()
`,
)
example(
  reference,
  'const date = atom(',
  '',
  'assert.ok(date() instanceof Date)',
)

writeFileSync(
  join(dir, 'tsconfig.json'),
  JSON.stringify({
    compilerOptions: {
      module: 'NodeNext',
      target: 'ES2022',
      strict: true,
      noImplicitReturns: true,
      noUncheckedIndexedAccess: true,
      verbatimModuleSyntax: true,
      skipLibCheck: true,
      types: ['node'],
    },
  }),
)
execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '-p', dir], {
  stdio: 'inherit',
})
for (const [name, source] of runs) {
  console.log(source)
  execFileSync(process.execPath, [join(dir, name + '.js')], {
    stdio: 'inherit',
    timeout: 10000,
  })
}
console.log(`Type-checked ${checked} examples and ran ${runs.length} of them.`)

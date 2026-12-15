import { test } from 'vitest'

import { runModelSearch } from './testing/modelSearch'

test('search with a fresh folder', async ({ bench }) => {
  await bench('search and toggle PNG twice', runModelSearch).run()
})

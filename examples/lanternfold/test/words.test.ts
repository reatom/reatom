import assert from 'node:assert/strict'
import { test } from 'node:test'

import { labels } from '../src/ui/words.ts'

test('labels for a screen reader are short and literal', () => {
  assert.deepEqual(Object.keys(labels.en), Object.keys(labels.ru))
  for (const [language, words] of Object.entries(labels)) {
    for (const text of Object.values(words)) {
      assert.match(text, /^[\p{L} ]+$/u, `${language}: "${text}"`)
      assert.ok(text.split(' ').length <= 4, `${language}: "${text}"`)
    }
  }
})

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { applyOverride, sourceOverrides } from './overrides'

test('every override still matches the vendored source exactly once', () => {
  for (const override of sourceOverrides) {
    const source = readFileSync(new URL(`../${override.file}`, import.meta.url), 'utf8')
    assert.ok(applyOverride(source, override).includes(override.anchor + override.insertAfter), override.file)
  }
})

test('a changed or repeated anchor is an error', () => {
  const override = { file: 'a.ts', anchor: 'x', insertAfter: 'y' }
  assert.throws(() => applyOverride('abc', override), /found 0/)
  assert.throws(() => applyOverride('xx', override), /found 2/)
})

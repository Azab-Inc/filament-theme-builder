import assert from 'node:assert/strict'
import test from 'node:test'
import { checkPaddingCatalogParity } from './check-padding-catalog-parity.mjs'

test('packaged padding catalog is a byte-identical regular file', () => {
  assert.equal(checkPaddingCatalogParity().ok, true)
})

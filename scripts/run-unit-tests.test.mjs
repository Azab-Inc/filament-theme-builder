import assert from 'node:assert/strict'
import test from 'node:test'
import { unitTestArgsForPaths } from './run-unit-tests.mjs'

test('focused Vitest selection accepts an existing explicit path', () => {
  const args = unitTestArgsForPaths(['builder/src/__tests__/coverage-manifest.spec.ts'], () => true)
  assert.deepEqual(args.slice(-1), ['src/__tests__/coverage-manifest.spec.ts'])
})

test('focused Vitest selection rejects a mixed existing and missing path before invocation', () => {
  assert.throws(
    () => unitTestArgsForPaths(['builder/src/__tests__/coverage-manifest.spec.ts', 'builder/src/__tests__/missing.spec.ts'], (path) => path.endsWith('coverage-manifest.spec.ts')),
    /missing paths.*missing\.spec\.ts/,
  )
})

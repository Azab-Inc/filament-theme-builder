import assert from 'node:assert/strict'
import test from 'node:test'
import { approvedInventoryCount, approvedInventoryIds, checkCoverageFiles, validateProductionReadiness, validateSynchronizedInventory } from './coverage-check.mjs'

function entries(status = 'supported', count = approvedInventoryCount) {
  return approvedInventoryIds.slice(0, count).map((id, index) => ({ id, status, registry: `registry.${index}`, evidence: 'verified fixture passed' }))
}

test('production readiness is pinned to the independent 132+2 inventory', () => {
  assert.equal(approvedInventoryCount, 134)
  assert.equal(approvedInventoryIds.length, approvedInventoryCount)
  assert.equal(validateProductionReadiness(entries()).ok, true)
  assert.equal(validateProductionReadiness(entries().slice(0, -1)).ok, false)
  assert.equal(validateProductionReadiness(entries().map((entry, index) => index === 3 ? { ...entry, id: 'item.2' } : entry)).ok, false)
  assert.equal(validateProductionReadiness(entries().map((entry, index) => index === 3 ? { ...entry, status: 'partial' } : entry)).ok, false)
  assert.equal(validateProductionReadiness(entries().map((entry, index) => index === 3 ? { ...entry, evidence: 'selector listed; unverified' } : entry)).ok, false)
})

test('synchronized partial and missing inventory is valid without being release-ready', () => {
  const result = checkCoverageFiles()
  assert.equal(result.ok, true)
  assert.equal(result.productionReady, false)
  assert.equal(result.count, approvedInventoryCount)
  assert.equal(validateSynchronizedInventory(entries('partial')).ok, true)
})

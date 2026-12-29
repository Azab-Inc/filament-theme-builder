import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { approvedInventoryCount, approvedInventoryIds, checkCoverageFiles, validateProductionReadiness, validateSynchronizedInventory } from './coverage-check.mjs'

const workspaceRoot = resolve(new URL('..', import.meta.url).pathname)

function checkCoverageSchema(schemaLine) {
  const root = mkdtempSync(join(tmpdir(), 'ftb-coverage-schema-'))
  try {
    const source = readFileSync(resolve(workspaceRoot, 'COVERAGE.md'), 'utf8')
    const modified = schemaLine === null
      ? source.replace(/^- Manifest schema: `[^`]+`\n/m, '')
      : source.replace(/^- Manifest schema: `[^`]+`$/m, schemaLine)
    const generated = resolve(root, 'builder/src/registry/coverage-manifest.md')
    mkdirSync(resolve(generated, '..'), { recursive: true })
    writeFileSync(resolve(root, 'COVERAGE.md'), modified)
    writeFileSync(generated, modified)
    return checkCoverageFiles({ root })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function entries(status = 'supported', count = approvedInventoryCount) {
  return approvedInventoryIds.slice(0, count).map((id, index) => ({ id, status, registry: `registry.${index}`, evidence: 'verified fixture passed' }))
}

test('malformed promotions fail integrity without demanding release readiness', () => {
  for (const change of [{registry:'none'}, {evidence:'unverified'}]) {
    const rows = entries('partial')
    rows[0] = {...rows[0], status:'supported', ...change}
    assert.equal(validateSynchronizedInventory(rows).ok, false)
  }
})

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

test('requires one unversioned manifest schema identifier', () => {
  assert.equal(checkCoverageSchema('- Manifest schema: `filament-visual-coverage`').ok, true)
  for (const schemaLine of [
    '- Manifest schema: `filament-visual-coverage@1`',
    '- Manifest schema: `filament-visual-coverage@2`',
    '- Manifest schema: `filament-visual-coverage@3`',
    null,
  ]) {
    const result = checkCoverageSchema(schemaLine)
    assert.equal(result.ok, false)
    assert.match(result.issues.join('\n'), /manifest schema/i)
  }
  const duplicate = checkCoverageSchema('- Manifest schema: `filament-visual-coverage`\n- Manifest schema: `filament-visual-coverage`')
  assert.equal(duplicate.ok, false)
  assert.match(duplicate.issues.join('\n'), /duplicate manifest schema/i)
})

test('accepts justified non-applicable dispositions and rejects missing justification', () => {
  const justified = entries().map((entry, index) => index === 0 ? { ...entry, status: 'not-applicable', registry: 'none', evidence: 'Not applicable: verified identical to action.button.' } : entry)
  assert.equal(validateProductionReadiness(justified).ok, true)
  const unjustified = justified.map((entry, index) => index === 0 ? { ...entry, evidence: 'Not applicable.' } : entry)
  assert.equal(validateProductionReadiness(unjustified).ok, false)
  assert.equal(validateSynchronizedInventory(unjustified).ok, false)
  assert.equal(validateSynchronizedInventory(justified).ok, true)
})

test('CLI coverage check rejects unjustified not-applicable rows', () => {
  const root = mkdtempSync(join(tmpdir(), 'ftb-coverage-not-applicable-'))
  try {
    const source = readFileSync(resolve(workspaceRoot, 'COVERAGE.md'), 'utf8')
    const row = source.match(/^\| `page\.nested-resource` \|.*$/m)?.[0]
    assert.ok(row)
    const modifiedRow = row.replace('| missing |', '| not-applicable |').replace(/\| [^|]+ \|$/, '| Not applicable. |')
    const modified = source.replace(row, modifiedRow)
    const generated = resolve(root, 'builder/src/registry/coverage-manifest.md')
    mkdirSync(resolve(generated, '..'), { recursive: true })
    writeFileSync(resolve(root, 'COVERAGE.md'), modified)
    writeFileSync(generated, modified)
    const result = checkCoverageFiles({ root })
    assert.equal(result.ok, false)
    assert.match(result.issues.join('\n'), /non-applicable justification/i)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

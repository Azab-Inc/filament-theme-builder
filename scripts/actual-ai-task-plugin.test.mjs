import assert from 'node:assert/strict'
import test from 'node:test'

const { parseActualAiToolResult, safeToolArgs } = await import('./actual-ai-task-plugin.mjs')

test('records semantic read values from the actual MCP result, not the prompt', () => {
  const target = { kind: 'semantic', targetId: 'button.primary', controlId: 'color', scope: 'variant', componentId: 'button', variantId: 'secondary' }
  const read = { target, mode: 'dark', effective: '#aabbcc', provenance: 'explicit' }
  const result = parseActualAiToolResult({ output: { result: { json: JSON.stringify({ read: { ...read, unrelatedSecret: 'not retained' } }) } } })
  assert.deepEqual(result.semanticRead, read)
})

test('parses escaped structured MCP output emitted by OpenCode tool hooks', () => {
  const result = parseActualAiToolResult('{"output":"{\\"pairing_id\\":\\"abc\\",\\"status\\":\\"pending\\"}"}')
  assert.deepEqual(result, { status: 'pending', operationId: undefined, pairingId: 'abc', mutationResult: undefined })
})

test('parses operation IDs from structured MCP output', () => {
  const result = parseActualAiToolResult('{"operation_id":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef","status":"approved"}')
  assert.equal(result.status, 'approved')
  assert.equal(result.operationId, '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef')
  assert.equal(result.mutationResult, undefined)
})

test('parses nested tool hook output objects', () => {
  const result = parseActualAiToolResult({ output: { structuredContent: { pairing_id: 'pairing-1', status: 'approved' } } })
  assert.deepEqual(result, { status: 'approved', operationId: undefined, pairingId: 'pairing-1', mutationResult: undefined })
})

test('captures bounded mutation identity, diff, and status evidence without retaining unrelated tool output', () => {
  const result = parseActualAiToolResult({ output: { structuredContent: { status: 'approved', mutation_result: { ok: true, persisted: true, previewStatus: 'applied', observed: false, applied: ['foundation.borderWidth:shared'], skipped: [], effectiveDiff: [{ identity: 'foundation.borderWidth:shared', before: 1, after: 2 }], unrelatedSecret: 'not retained' } } } })
  assert.deepEqual(result.mutationResult, { ok: true, persisted: true, previewStatus: 'applied', observed: false, applied: ['foundation.borderWidth:shared'], skipped: [], effectiveDiff: [{ identity: 'foundation.borderWidth:shared', before: 1, after: 2 }] })
})

test('summarizes approved coverage reads without retaining manifest entries or unrelated output', () => {
  const envelope = {
    schemaVersion: 10,
    read: {
      themeId: 'theme-1',
      revision: 4,
      mode: 'shared',
      effective: null,
      provenance: 'derived',
      target: { kind: 'coverage' },
      coverage: {
        manifest: {
          schema: 'filament-visual-coverage@1',
          minimumSupportedFilament: '5.9.0',
          latestTestedFilament: '5.9.0',
          entries: [
            { id: 'action.button', family: 'actions', status: 'partial', registryRefs: ['action.button'], showcaseRefs: ['showcase.actions'], evidence: 'secret evidence' },
            { id: 'page.nested-resource', family: 'panel', status: 'missing', registryRefs: [], showcaseRefs: ['nested-resource'], evidence: 'secret evidence' },
          ],
        },
        counts: { total: 2, supported: 0, partial: 1, missing: 1 },
        gate: { objectiveReady: false, blockingCount: 2, blockingIds: ['action.button', 'page.nested-resource'] },
      },
    },
  }
  const result = parseActualAiToolResult(JSON.stringify({ output: JSON.stringify(envelope) }))
  assert.deepEqual(result.coverageRead, {
    targetKind: 'coverage',
    mode: 'shared',
    provenance: 'derived',
    effectiveNull: true,
    schema: 'filament-visual-coverage@1',
    minimumSupportedFilament: '5.9.0',
    latestTestedFilament: '5.9.0',
    entryCount: 2,
    uniqueEntryCount: 2,
    counts: { total: 2, supported: 0, partial: 1, missing: 1 },
    gate: { objectiveReady: false, blockingCount: 2, blockingIdCount: 2 },
  })
  assert.equal(JSON.stringify(result).includes('secret evidence'), false)
})

test('captures a bounded rejection category for exact operation failure evidence', () => {
  const result = parseActualAiToolResult('{"status":"rejected","error_category":"invalid_theme","operation_id":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"}')
  assert.equal(result.status, 'rejected')
  assert.equal(result.errorCategory, 'invalid_theme')
})

test('target diagnostics use the target schema allowlist and redact credential-shaped values', () => {
  const result = safeToolArgs({ action: 'set', pairing_id: 'pairing-secret', target: { kind: 'raw', selector: '.fi-btn?token=secret', property: 'color', secret: 'must-not-appear' }, value: 'token=secret' })
  assert.deepEqual(result, { action: 'set', target: { kind: 'raw', selector: '.fi-btn?[redacted]', property: 'color' }, value: '[redacted]' })
})

test('typed target changes remain bounded and recursively structured in diagnostics', () => {
  const result = safeToolArgs({ target: { kind: 'values', changes: [{ identity: 'foundation.colors.primary:light', value: { before: '#111111', after: '#222222' } }] } })
  assert.deepEqual(result, { target: { kind: 'values', changes: [{ identity: 'foundation.colors.primary:light', value: { before: '#111111', after: '#222222' } }] } })
})

test('plugin diagnostics omit deep values and redact credential keys', () => {
  const result = safeToolArgs({ target: { kind: 'values', changes: [{ identity: 'deep', value: { level: { next: { next: { next: { next: { token: 'deep-secret' } } } } }, token: 'object-secret' } }] } })
  const serialized = JSON.stringify(result)
  assert.match(serialized, /\[omitted:depth\]/)
  assert.equal(serialized.includes('deep-secret'), false)
  assert.equal(serialized.includes('object-secret'), false)
})

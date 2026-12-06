import assert from 'node:assert/strict'
import test from 'node:test'

const { parseActualAiToolResult, safeToolArgs } = await import('./actual-ai-task-plugin.mjs')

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

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'

const { parseActualAiToolResult, safeToolArgs } = await import('./actual-ai-task-plugin.mjs')

test('records bounded CSS export receipts from actual MCP results and query options without source or secrets', () => {
  const css = '.fi-wi-chart { --chart-line-tension: 0.25 !important; }'
  const result = parseActualAiToolResult({ result: { json: JSON.stringify({ schemaVersion: 10, export: { themeId: 'theme-1', syntax: 'tailwind', strategy: 'fully-explicit', css, errors: [], warnings: ['Unsupported control'], unrelatedSecret: 'not-for-evidence' } }) } })
  assert.deepEqual(result.cssExportRead, { themeId: 'theme-1', syntax: 'tailwind', strategy: 'fully-explicit', cssBytes: Buffer.byteLength(css), cssSha256: createHash('sha256').update(css).digest('hex'), errorCount: 0, warningCount: 1 })
  assert.deepEqual(safeToolArgs({ theme_id: 'theme-1', format: 'tailwind', strategy: 'fully-explicit', token: 'not-for-evidence' }), { theme_id: 'theme-1', format: 'tailwind', strategy: 'fully-explicit' })
  assert.equal(JSON.stringify(result).includes('not-for-evidence'), false)
  assert.equal(JSON.stringify(result).includes(css), false)
})

test('records bounded handoff export receipts without source or secrets', () => {
  const php = '<?php\n// generated snippet'
  const snippet = parseActualAiToolResult({ result: { json: JSON.stringify({ schemaVersion: 11, export: { themeId: 'theme-1', output: 'snippet', filename: 'filament-panel-provider-snippet.php', php, unrelatedSecret: 'not-for-evidence' } }) } })
  assert.deepEqual(snippet.handoffExportRead, { themeId: 'theme-1', output: 'snippet', filename: 'filament-panel-provider-snippet.php', textBytes: Buffer.byteLength(php), textSha256: createHash('sha256').update(php).digest('hex') })
  const guidance = 'Generated guidance with secret-looking content must not be retained.'
  const read = parseActualAiToolResult({ result: { json: JSON.stringify({ schemaVersion: 11, export: { themeId: 'theme-1', output: 'guidance', filename: 'filament-theme-installation-guidance.txt', syntax: 'tailwind', strategy: 'fully-explicit', guidance } }) } })
  assert.deepEqual(read.handoffExportRead, { themeId: 'theme-1', output: 'guidance', filename: 'filament-theme-installation-guidance.txt', syntax: 'tailwind', strategy: 'fully-explicit', textBytes: Buffer.byteLength(guidance), textSha256: createHash('sha256').update(guidance).digest('hex') })
  assert.equal(JSON.stringify(read).includes(guidance), false)
  assert.equal(JSON.stringify(snippet).includes('not-for-evidence'), false)
  assert.deepEqual(safeToolArgs({ theme_id: 'theme-1', format: 'installation-guidance', syntax: 'tailwind', strategy: 'fully-explicit' }), { theme_id: 'theme-1', format: 'installation-guidance', syntax: 'tailwind', strategy: 'fully-explicit' })
})

test('records observed chart numeric and keyword reads without coercion or unbounded strings', () => {
  const target = { kind: 'semantic', targetId: 'dashboard.chart', controlId: 'line-tension', scope: 'global' }
  for (const effective of [0, 0.25, 0.75, 'none', 'start', false]) {
    const read = { target, mode: 'dark', effective, provenance: 'explicit' }
    assert.deepEqual(parseActualAiToolResult({ result: { json: JSON.stringify({ read }) } }).semanticRead, read)
  }
  for (const effective of [null, {}, [], 'x'.repeat(500), '<script>unsafe</script>']) {
    assert.equal(parseActualAiToolResult({ read: { target, mode: 'light', effective } }).semanticRead, undefined)
  }
  for (const effective of [NaN, Infinity, -Infinity]) {
    assert.equal(parseActualAiToolResult({ read: { target, mode: 'light', effective } }).semanticRead, undefined)
  }
})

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
          schema: 'filament-visual-coverage',
          minimumSupportedFilament: '5.9.0',
          latestTestedFilament: '5.9.0',
          entries: [
            { id: 'action.button', family: 'actions', status: 'partial', registryRefs: ['action.button'], showcaseRefs: ['showcase.actions'], evidence: 'secret evidence' },
            { id: 'page.nested-resource', family: 'panel', status: 'missing', registryRefs: [], showcaseRefs: ['nested-resource'], evidence: 'secret evidence' },
          ],
        },
        counts: { total: 2, supported: 0, partial: 1, missing: 1, notApplicable: 0 },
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
    schema: 'filament-visual-coverage',
    minimumSupportedFilament: '5.9.0',
    latestTestedFilament: '5.9.0',
    entryCount: 2,
    uniqueEntryCount: 2,
    counts: { total: 2, supported: 0, partial: 1, missing: 1, notApplicable: 0 },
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

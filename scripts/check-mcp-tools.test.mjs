import assert from 'node:assert/strict'
import test from 'node:test'

const { validateProjectMcpConfig } = await import('./check-mcp-tools.mjs')

const valid = {
  mcp: {
    'filament-theme-builder': {
      type: 'local',
      command: ['docker', 'compose', '-f', './compose.dev.yaml', 'exec', '-T', 'demo-php', 'php', 'artisan', 'ftb:mcp'],
      enabled: true,
    },
  },
}

test('accepts the expected local MCP configuration', () => {
  assert.deepEqual(validateProjectMcpConfig(valid), [])
})

test('rejects a missing server entry', () => {
  assert.deepEqual(validateProjectMcpConfig({ mcp: {} }), ['MCP server "filament-theme-builder" is not configured in opencode.json'])
})

test('rejects a disabled server', () => {
  const config = structuredClone(valid)
  config.mcp['filament-theme-builder'].enabled = false
  assert.match(validateProjectMcpConfig(config).join('\n'), /is disabled/)
})

test('rejects non-local servers and empty commands', () => {
  const config = structuredClone(valid)
  config.mcp['filament-theme-builder'].type = 'remote'
  config.mcp['filament-theme-builder'].command = []
  const issues = validateProjectMcpConfig(config)
  assert.match(issues.join('\n'), /must use type "local"/)
  assert.match(issues.join('\n'), /non-empty command array/)
})

test('rejects non-string command entries', () => {
  const config = structuredClone(valid)
  config.mcp['filament-theme-builder'].command = ['docker', 42]
  assert.match(validateProjectMcpConfig(config).join('\n'), /command entries must be non-empty strings/)
})

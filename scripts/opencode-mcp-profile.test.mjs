import assert from 'node:assert/strict'
import test from 'node:test'

const { actualAiConfigContent, actualAiGoal, actualAiNormalConfigContent, opencodeMcpEnv, opencodeMcpProfile, runOpenCodeMcpStartup } = await import('./opencode-mcp-profile.mjs')

test('free-only Build pins both model routes and excludes paid providers and ordinary tools', () => {
  const model = 'opencode/deepseek-v4.1-flash-free'
  const config = JSON.parse(actualAiNormalConfigContent({ mcp: { laravel: {} } }, { model }))
  assert.equal(config.model, model)
  assert.equal(config.small_model, model)
  assert.equal(config.agent.build.model, model)
  assert.deepEqual(config.enabled_providers, ['opencode'])
  assert.deepEqual(config.provider.opencode.whitelist, ['deepseek-v4.1-flash-free'])
  assert.equal(config.permission['*'], 'deny')
  assert.equal(config.permission.filament_theme_builder, undefined)
  assert.equal(config.permission['filament-theme-builder_local_theme_token_operation'], 'allow')
  assert.equal(config.mcp.laravel.enabled, false)
})

test('actual OpenCode MCP profile has bounded startup and required project tools', () => {
  assert.equal(opencodeMcpProfile.server, 'filament-theme-builder')
  assert.ok(opencodeMcpProfile.expectedTools.includes('filament-theme-builder_local_theme_pair'))
})

test('final config content disables every inherited server except FTB', () => {
  const content = JSON.parse(opencodeMcpEnv({ mcp: { playwright: {}, laravel: {} } }).OPENCODE_CONFIG_CONTENT)
  assert.equal(content.mcp.playwright.enabled, false)
  assert.equal(content.mcp.laravel.enabled, false)
  assert.equal(content.mcp['filament-theme-builder'].enabled, true)
})

test('actual AI profile is fresh, primary, delegated, and guarded without enabling inherited MCP servers', () => {
  const config = JSON.parse(actualAiConfigContent({ mcp: { playwright: {}, laravel: {} } }, { guardPath: '/repo/guard.mjs' }))
  assert.equal(config.agent['actual-ai-orchestrator'].mode, 'primary')
  assert.match(config.agent['actual-ai-orchestrator'].prompt, /Use the real filament-theme-builder MCP tools directly/)
  assert.equal(config.agent['actual-ai-orchestrator'].permission.task, 'deny')
  assert.equal(config.mcp.playwright.enabled, false)
  assert.equal(config.mcp.laravel.enabled, false)
  assert.ok(config.agent['actual-ai-orchestrator'].prompt.includes(actualAiGoal))
})

test('actual AI profile applies an explicit model to every agent', () => {
  const config = JSON.parse(actualAiConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs', model: 'opencode-go/qwen3.8-flash' }))
  assert.equal(config.agent['actual-ai-orchestrator'].model, 'opencode-go/qwen3.8-flash')
  assert.equal(config.agent.luna56.model, 'opencode-go/qwen3.8-flash')
})

test('actual AI profile defaults to DeepSeek and honors an explicit Luna override', () => {
  const previous = process.env.FTB_MCP_TEST_MODEL
  try {
    delete process.env.FTB_MCP_TEST_MODEL
    const defaultConfig = JSON.parse(actualAiConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs' }))
    assert.equal(defaultConfig.agent['actual-ai-orchestrator'].model, 'opencode-go/deepseek-v4.1-flash')
    process.env.FTB_MCP_TEST_MODEL = 'opencode-go/gpt-5.6-luna'
    const selected = JSON.parse(actualAiConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs' }))
    assert.equal(selected.agent['actual-ai-orchestrator'].model, 'opencode-go/gpt-5.6-luna')
    assert.equal(selected.agent.luna56.model, 'opencode-go/gpt-5.6-luna')
  } finally {
    if (previous === undefined) delete process.env.FTB_MCP_TEST_MODEL
    else process.env.FTB_MCP_TEST_MODEL = previous
  }
})

test('normal Build profile applies a selected model without forcing one by default', () => {
  const defaultConfig = JSON.parse(actualAiNormalConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs' }))
  assert.equal(defaultConfig.agent, undefined)
  const selected = JSON.parse(actualAiNormalConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs', model: 'opencode-go/glm-5.3-flash' }))
  assert.equal(selected.agent.build.model, 'opencode-go/glm-5.3-flash')
})

test('actual AI profile rejects a blank selected model before launch', () => {
  assert.throws(() => actualAiConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs', model: '   ' }), /actual_ai_model/)
})

test('actual AI agents explicitly expose the project MCP tools to primary and delegated sessions', () => {
  const config = JSON.parse(actualAiConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs' }))
  const expectedTools = [
    'filament-theme-builder_local_theme_pair',
    'filament-theme-builder_local_theme_token_operation',
    'filament-theme-builder_local_theme_import_preview',
    'filament-theme-builder_local_theme_import_status',
    'filament-theme-builder_local_theme_operation_status',
    'filament-theme-builder_local_theme_list',
    'filament-theme-builder_local_theme_disconnect',
    'filament-theme-builder_local_theme_export',
  ]
  for (const agentName of ['actual-ai-orchestrator', 'luna56']) {
    for (const toolName of expectedTools) assert.equal(config.agent[agentName].tools[toolName] ?? config.agent[agentName].tools['*'], true)
  }
})

test('actual primary operator cannot substitute shell or repository tools for native MCP', () => {
  const config = JSON.parse(actualAiConfigContent({ mcp: {} }, { guardPath: '/repo/guard.mjs' }))
  const permission = config.agent['actual-ai-orchestrator'].permission
  assert.equal(permission['*'], 'deny')
  assert.equal(permission.bash, 'deny')
  assert.equal(permission.read, 'deny')
  assert.equal(permission['filament-theme-builder_local_theme_pair'], 'allow')
  assert.equal(config.agent['actual-ai-orchestrator'].tools['*'], true)
})

test('startup profile parses effective config and validates a live connected server', () => {
  const calls = []
  const runner = (command, args, options) => {
    calls.push({ command, args, options })
    if (args[0] === 'debug') {
      if (calls.length === 1) return { status: 0, signal: null, stdout: JSON.stringify({ mcp: { inherited: { enabled: true } } }) }
      return { status: 0, signal: null, stdout: JSON.stringify({ mcp: { inherited: { enabled: false }, 'filament-theme-builder': { enabled: true } } }) }
    }
    return { status: 0, signal: null, stdout: 'filament-theme-builder connected' }
  }
  const result = runOpenCodeMcpStartup({ runner })
  assert.equal(result.ok, true)
  assert.equal(calls.length, 3)
  assert.match(result.env.OPENCODE_CONFIG_CONTENT, /filament-theme-builder/)
  assert.equal(Object.keys(result).includes('secret'), false)
})

test('startup profile returns safe reason codes for process errors', () => {
  assert.deepEqual(runOpenCodeMcpStartup({ runner: () => ({ status: null, signal: 'SIGTERM' }) }), { ok: false, reason: 'startup_timeout' })
  assert.deepEqual(runOpenCodeMcpStartup({ runner: () => ({ status: 1, signal: null, error: new Error('secret') }) }), { ok: false, reason: 'startup_error' })
  assert.deepEqual(runOpenCodeMcpStartup({ runner: () => ({ status: 0, signal: null, stdout: 'not json' }) }), { ok: false, reason: 'config_parse_error' })
})

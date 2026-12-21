import { spawnSync } from 'node:child_process'
import { actualAiModels } from './actual-ai-launch-policy.mjs'

export const opencodeMcpProfile = {
  server: 'filament-theme-builder',
  startupDeadlineMs: 15_000,
  requestDeadlineMs: 30_000,
  expectedTools: ['filament-theme-builder_local_theme_pair', 'filament-theme-builder_local_theme_token_operation'],
}

const defaultActualAiModel = actualAiModels.deepseek

function normalizeActualAiModel(value, fallback = defaultActualAiModel) {
  const selected = value ?? process.env.FTB_MCP_TEST_MODEL ?? fallback
  if (selected === undefined) return undefined
  if (typeof selected !== 'string' || !/^\S+\/\S+$/.test(selected.trim())) throw new Error('actual_ai_model_invalid')
  return selected.trim()
}

export const actualAiGoal = 'Create a new theme named Cyberpunk Neon through the native Filament Theme Builder MCP tools using the paired browser canonical document; set foundations.palettes.primary.base and top-level colors.primary to #22d3ee because the mirror is derived from the palette base, set foundations.surfaces.page.dark to #050510, preserve all other schema-10 fields and explicitPaths, add palettes.primary.base and surfaces.page.dark to explicitPaths, verify the raw_json contains those values, submit the complete document with local_theme_import_preview using proposed_name Cyberpunk Neon, wait for browser approval, and prove persistence and rendering.'
export const actualAiNormalGoal = 'Use the native Filament Theme Builder MCP tools to create one theme with cyan, dark page, radius, and border-width values; the user reviews each browser proposal before confirmation, then verify persistence and rendering.'
export const actualAiTools = [
  'filament-theme-builder_local_theme_pair',
  'filament-theme-builder_local_theme_token_operation',
  'filament-theme-builder_local_theme_import_preview',
  'filament-theme-builder_local_theme_import_status',
  'filament-theme-builder_local_theme_operation_status',
  'filament-theme-builder_local_theme_list',
  'filament-theme-builder_local_theme_disconnect',
  'filament-theme-builder_local_theme_export',
]

const actualAiToolExposure = Object.fromEntries(actualAiTools.map((tool) => [tool, true]))

export function actualAiNormalConfigContent(inheritedConfig, { guardPath = `${process.cwd()}/scripts/actual-ai-task-plugin.mjs`, model } = {}) {
  const mcp = Object.fromEntries(Object.keys(inheritedConfig?.mcp ?? {}).map((name) => [name, { enabled: false }]))
  mcp[opencodeMcpProfile.server] = projectServer
  const requestedModel = model ?? process.env.FTB_MCP_TEST_MODEL
  const selectedModel = requestedModel === undefined ? undefined : normalizeActualAiModel(requestedModel)
  return JSON.stringify({
    ...(selectedModel === actualAiModels.free ? {
      model: selectedModel, small_model: selectedModel, enabled_providers: ['opencode'],
      provider: { opencode: { whitelist: ['deepseek-v4.1-flash-free'] } },
      permission: { '*': 'deny', 'filament-theme-builder_local_theme_pair': 'allow', 'filament-theme-builder_local_theme_token_operation': 'allow', 'filament-theme-builder_local_theme_operation_status': 'allow' },
    } : {}),
    $schema: 'https://opencode.ai/config.json',
    plugin: [guardPath],
    mcp,
    agent: selectedModel === undefined ? undefined : { build: { model: selectedModel } },
    experimental: { mcp_timeout: opencodeMcpProfile.requestDeadlineMs },
  })
}

export function actualAiConfigContent(inheritedConfig, { guardPath = `${process.cwd()}/scripts/actual-ai-task-plugin.mjs`, model } = {}) {
  const mcp = Object.fromEntries(Object.keys(inheritedConfig?.mcp ?? {}).map((name) => [name, { enabled: false }]))
  mcp[opencodeMcpProfile.server] = projectServer
  const selectedModel = normalizeActualAiModel(model)
  return JSON.stringify({
    $schema: 'https://opencode.ai/config.json',
    plugin: [guardPath],
    agent: {
      luna56: {
        mode: 'all',
        model: selectedModel,
        permission: { '*': 'allow', task: 'deny', bash: 'deny', edit: 'deny', write: 'deny' },
        tools: { ...actualAiToolExposure },
        prompt: 'Use only the real filament-theme-builder MCP tools for the delegated request. Do not report them as unavailable without attempting the exact callable tools named in the request.',
      },
      'actual-ai-orchestrator': {
        mode: 'primary',
        description: 'Bounded FTB-055 actual MCP orchestrator.',
        model: selectedModel,
        prompt: `You are the primary MCP operator. Goal: ${actualAiGoal}\nUse the real filament-theme-builder MCP tools directly. The user prompt supplies the pairing_id; use it immediately and do not ask the user to repeat it. Reuse each returned operation_id and wait for pending operations to finish; never duplicate an async request or claim success from a pending response. Do not delegate, probe resources, simulate results, or edit files.`,
        permission: { '*': 'deny', task: 'deny', bash: 'deny', read: 'deny', glob: 'deny', grep: 'deny', edit: 'deny', write: 'deny', apply_patch: 'deny', ...Object.fromEntries(actualAiTools.map((tool) => [tool, 'allow'])) },
        tools: { '*': true },
      },
    },
    mcp,
    permission: { edit: 'deny', bash: 'deny' },
    experimental: { mcp_timeout: opencodeMcpProfile.requestDeadlineMs },
  })
}

const projectServer = {
  type: 'local',
  command: ['docker', 'compose', '-f', './compose.dev.yaml', 'exec', '-T', 'demo-php', 'php', 'artisan', 'ftb:mcp'],
  enabled: true,
  timeout: opencodeMcpProfile.startupDeadlineMs,
}

export function opencodeMcpEnv(inheritedConfig) {
  const names = Object.keys(inheritedConfig?.mcp ?? {})
  const mcp = Object.fromEntries(names.map((name) => [name, { enabled: false }]))
  mcp[opencodeMcpProfile.server] = projectServer
  return { OPENCODE_CONFIG_CONTENT: JSON.stringify({ $schema: 'https://opencode.ai/config.json', mcp }) }
}

export function runOpenCodeMcpStartup({ runner = spawnSync, deadlineMs = opencodeMcpProfile.startupDeadlineMs } = {}) {
  const base = runner('opencode', ['debug', 'config'], { timeout: deadlineMs, stdio: 'pipe', encoding: 'utf8', env: process.env })
  if (base.error?.code === 'ETIMEDOUT' || base.signal) return { ok: false, reason: 'startup_timeout' }
  if (base.error) return { ok: false, reason: 'startup_error' }
  if (base.status !== 0) return { ok: false, reason: 'config_error' }
  let inherited
  try { inherited = JSON.parse(`${base.stdout ?? ''}`) } catch { return { ok: false, reason: 'config_parse_error' } }
  const configEnv = opencodeMcpEnv(inherited)
  const env = { ...process.env, ...configEnv }
  const effective = runner('opencode', ['debug', 'config'], { timeout: deadlineMs, stdio: 'pipe', encoding: 'utf8', env })
  if (effective.error?.code === 'ETIMEDOUT' || effective.signal) return { ok: false, reason: 'startup_timeout' }
  if (effective.error || effective.status !== 0) return { ok: false, reason: 'config_error' }
  let config
  try { config = JSON.parse(`${effective.stdout ?? ''}`) } catch { return { ok: false, reason: 'config_parse_error' } }
  const enabled = Object.entries(config?.mcp ?? {}).filter(([, value]) => value?.enabled !== false).map(([name]) => name)
  if (enabled.length !== 1 || enabled[0] !== opencodeMcpProfile.server) return { ok: false, reason: 'inherited_mcp_enabled' }
  const live = runner('opencode', ['mcp', 'list'], { timeout: deadlineMs, stdio: 'pipe', encoding: 'utf8', env })
  if (live.error?.code === 'ETIMEDOUT' || live.signal) return { ok: false, reason: 'startup_timeout' }
  if (live.error || live.status !== 0) return { ok: false, reason: 'mcp_startup_error' }
  const output = `${live.stdout ?? ''}`
  if (!output.includes(`${opencodeMcpProfile.server}`) || !output.includes('connected')) return { ok: false, reason: 'mcp_not_connected' }
  return { ok: true, reason: 'ready', env: configEnv, expectedTools: opencodeMcpProfile.expectedTools }
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  const result = runOpenCodeMcpStartup()
  if (process.argv.includes('--print-env') && result.ok) {
    console.log(`OPENCODE_CONFIG_CONTENT=${JSON.stringify(result.env.OPENCODE_CONFIG_CONTENT)}`)
    process.exit(0)
  }
  console.log(JSON.stringify({ profile: opencodeMcpProfile, result: { ok: result.ok, reason: result.reason, expectedTools: result.expectedTools } }))
  process.exitCode = result.ok ? 0 : 1
}
